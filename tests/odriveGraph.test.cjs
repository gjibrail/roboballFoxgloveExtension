const assert = require("node:assert/strict");
const { test } = require("node:test");
const { appendGraphSample, graphGeometry } = require("../src/odriveGraph.ts");

test("retains a bounded, timestamped ten-second history", () => {
  let samples = [];
  for (let time = 0; time <= 20000; time += 5) {
    samples = appendGraphSample(samples, { time, values: { x: time } });
  }
  assert.ok(samples.length <= 401);
  assert.ok(samples.every((sample) => sample.time >= 10000));
  assert.equal(samples.at(-1).time, 20000);
  assert.equal(appendGraphSample(samples, { time: 1, values: {} }), samples);
});

test("graphs raw data, auto-ranges constant and negative values and breaks on missing data", () => {
  const samples = [
    { time: 1000, values: { x: -3 } },
    { time: 2000, values: { x: -3 } },
    { time: 3000, values: {} },
    { time: 4000, values: { x: -2 } },
    { time: 8000, values: { x: -1 } },
  ];
  const graph = graphGeometry(samples, "x", 10000);
  assert.ok(graph.min < -3 && graph.max > -1);
  assert.equal(graph.paths.length, 3);
  assert.equal(graph.lastValue, -1);
  const constant = graphGeometry(samples.slice(0, 2), "x", 2000);
  assert.ok(constant.min < -3 && constant.max > -3);
  assert.equal(graphGeometry(samples, "missing", 10000), undefined);
  assert.equal(graphGeometry(samples, "x", 19001), undefined);
});

test("plots a single sample and filters samples to the exact visible window", () => {
  const graph = graphGeometry(
    [
      { time: 999, values: { x: 100 } },
      { time: 1000, values: { x: 2 } },
      { time: 11001, values: { x: 200 } },
    ],
    "x",
    11000,
  );
  assert.ok(graph.min < 2 && graph.max > 2);
  assert.match(graph.paths[0], /^M([\d.]+,[\d.]+) L\1$/);
});

test("handles zero timestamps, invalid samples, and extreme finite values", () => {
  let samples = appendGraphSample([], { time: 0, values: { x: Number.MAX_VALUE } });
  samples = appendGraphSample(samples, { time: 100, values: { x: NaN } });
  samples = appendGraphSample(samples, { time: 200, values: { x: -Number.MAX_VALUE } });
  const graph = graphGeometry(samples, "x", 200);
  assert.equal(graph.paths.length, 2);
  assert.ok(Number.isFinite(graph.min) && Number.isFinite(graph.max));
  assert.ok(graph.paths.every((path) => !path.includes("NaN")));
  assert.equal(graphGeometry([{ time: 0, values: { x: Infinity } }], "x", 0), undefined);
});

test("keeps zero visible and avoids excessive headroom for positive values", () => {
  const graph = graphGeometry(
    [
      { time: 0, values: { x: 100 } },
      { time: 1000, values: { x: 101 } },
    ],
    "x",
    1000,
  );
  assert.equal(graph.min, 0);
  assert.ok(graph.max > 101 && graph.max < 130);
  assert.equal(graph.zeroY, 100);
});

test("positions zero and measurements on the same linear y scale", () => {
  const graph = graphGeometry(
    [
      { time: 0, values: { x: -2 } },
      { time: 1000, values: { x: 0 } },
      { time: 2000, values: { x: 8 } },
    ],
    "x",
    2000,
  );
  assert.ok(graph.min < 0 && graph.max > 0);
  assert.ok(Math.abs(graph.zeroY - (graph.max / (graph.max - graph.min)) * 100) < 1e-10);
  assert.notEqual(graph.zeroY, 50);
  const ys = [...graph.paths[0].matchAll(/[ML][\d.]+,([\d.]+)/g)].map((match) => Number(match[1]));
  assert.ok(Math.abs(ys[1] - graph.zeroY) < 0.01);
  assert.ok(Math.abs((ys[0] - ys[1]) * 4 - (ys[1] - ys[2])) < 0.05);
});

test("resuming breaks all measurement lines without connecting across a pause", () => {
  let samples = appendGraphSample([], { time: 0, values: { x: 1, y: 1 } });
  samples = appendGraphSample(samples, {
    time: 100,
    values: { x: 3, y: 3 },
    breakBefore: true,
  });
  samples = appendGraphSample(samples, { time: 101, values: { x: 4, y: 4 } });
  assert.equal(graphGeometry(samples, "x", 101).paths.length, 2);
  assert.equal(graphGeometry(samples, "y", 101).paths.length, 2);
});

test("uses readable rounded bounds across positive, negative, and small values", () => {
  const bounds = (min, max) =>
    graphGeometry(
      [
        { time: 0, values: { x: min } },
        { time: 100, values: { x: max } },
      ],
      "x",
      100,
    );
  const positive = bounds(12.3, 17.8);
  assert.equal(positive.min, 0);
  assert.equal(positive.max, 20);
  const negative = bounds(-3.1, -1.2);
  assert.equal(negative.min, -3.5);
  assert.equal(negative.max, 0);
  assert.equal(negative.zeroY, 0);
  const small = bounds(0.012, 0.019);
  assert.equal(small.min, 0);
  assert.ok(Math.abs(small.max - 0.025) < 1e-12);
  const zero = bounds(0, 0);
  assert.ok(zero.min < 0 && zero.max > 0);
  const constant = bounds(10, 10);
  assert.equal(constant.min, 0);
  assert.ok(Math.abs(constant.max - 12) < 1e-12);
});

test("converts velocity history for display without modifying the recorded samples", () => {
  const samples = [
    { time: 0, values: { vel_estimate: -0.5 } },
    { time: 100, values: {} },
    { time: 200, values: { vel_estimate: 1 } },
  ];
  const original = structuredClone(samples);
  const rps = graphGeometry(samples, "vel_estimate", 200);
  const rpm = graphGeometry(samples, "vel_estimate", 200, 60);
  assert.equal(rpm.lastValue, 60);
  assert.ok(rpm.min <= -30 && rpm.max >= 60);
  assert.equal(rpm.paths.length, 2);
  const lastY = Number([...rpm.paths[1].matchAll(/[ML][\d.]+,([\d.]+)/g)].at(-1)[1]);
  assert.ok(Math.abs(lastY - (100 - ((60 - rpm.min) / (rpm.max - rpm.min)) * 100)) < 0.01);
  assert.deepEqual(samples, original);
  assert.deepEqual(graphGeometry(samples, "vel_estimate", 200, 1), rps);
});

test("does not plot invalid or overflowing converted velocity values", () => {
  const samples = [
    { time: 0, values: { vel_estimate: 1 } },
    { time: 100, values: { vel_estimate: Number.MAX_VALUE } },
    { time: 200, values: { vel_estimate: "2" } },
    { time: 300, values: { vel_estimate: 0 } },
  ];
  const graph = graphGeometry(samples, "vel_estimate", 300, 60);
  assert.equal(graph.lastValue, 0);
  assert.equal(graph.paths.length, 2);
  assert.ok(graph.paths.every((path) => !path.includes("NaN") && !path.includes("Infinity")));
  assert.equal(graphGeometry(samples.slice(1, 3), "vel_estimate", 200, 60), undefined);
});

test("converts both temperature scale and offset without turning missing samples into 32 F", () => {
  const samples = [
    { time: 0, values: { fet_temperature: -40 } },
    { time: 100, values: { fet_temperature: 0 } },
    { time: 200, values: {} },
    { time: 300, values: { fet_temperature: 100 } },
  ];
  const original = structuredClone(samples);
  const fahrenheit = graphGeometry(samples, "fet_temperature", 300, 1.8, 32);
  assert.equal(fahrenheit.lastValue, 212);
  assert.equal(fahrenheit.paths.length, 2);
  assert.ok(fahrenheit.min <= -40 && fahrenheit.max >= 212);
  const firstPathYs = [...fahrenheit.paths[0].matchAll(/[ML][\d.]+,([\d.]+)/g)]
    .map((match) => Number(match[1]));
  const yAt32 = 100 - ((32 - fahrenheit.min) / (fahrenheit.max - fahrenheit.min)) * 100;
  assert.ok(Math.abs(firstPathYs[1] - yAt32) < 0.01);
  assert.deepEqual(samples, original);
  assert.equal(graphGeometry(samples, "fet_temperature", 300).lastValue, 100);
});

test("graphs converted angular position without wrapping accumulated revolutions", () => {
  const samples = [
    { time: 0, values: { pos_estimate: -1 } },
    { time: 100, values: { pos_estimate: 2 } },
  ];
  const radians = graphGeometry(samples, "pos_estimate", 100, 2 * Math.PI);
  const degrees = graphGeometry(samples, "pos_estimate", 100, 360);
  assert.equal(radians.lastValue, 4 * Math.PI);
  assert.equal(degrees.lastValue, 720);
  assert.ok(radians.min <= -2 * Math.PI && radians.max >= 4 * Math.PI);
  assert.ok(degrees.min <= -360 && degrees.max >= 720);
  assert.equal(samples[1].values.pos_estimate, 2);
});
