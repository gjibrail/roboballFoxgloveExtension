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
