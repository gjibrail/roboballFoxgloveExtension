const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(
  fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText, filename);
const { readMFDNumber, readMFDGaugeNumber, mfdTemperature, mfdTruePressure, mfdSpeed, mfdLinearSpeedMph, mfdStableReadout, mfdStableLiveReadout } = require("../src/mfdMessages.ts");

test("reads indexed joint-state arrays including typed arrays", () => {
  assert.equal(readMFDNumber({ position: [1, 2, 3, 4, 5] }, ["position[4]"]), 5);
  assert.equal(readMFDNumber({ position: new Float64Array([1, 2, 3, 4, 5]) }, ["position[3]"]), 4);
  assert.equal(readMFDNumber({ position: [1, 2] }, ["position[4]"]), undefined);
  assert.equal(readMFDNumber({ position: [1, NaN] }, ["position[1]"]), undefined);
  assert.equal(readMFDNumber({ position: [1] }, ["position[-1]"]), undefined);
});

test("readout hysteresis suppresses rounding-boundary chatter but follows large changes", () => {
  let reading = mfdStableReadout(10.04, undefined, 1);
  assert.equal(reading, 10);
  for (const value of [10.051, 10.049, 10.07, 10.03]) {
    reading = mfdStableReadout(value, reading, 1);
    assert.equal(reading, 10);
  }
  reading = mfdStableReadout(10.08, reading, 1);
  assert.equal(reading, 10.1);
  assert.equal(mfdStableReadout(12.34, reading, 1), 12.3);
  assert.equal(mfdStableReadout(1.007, 1, 2), 1);
  assert.equal(mfdStableReadout(1.008, 1, 2), 1.01);
  assert.equal(mfdStableReadout(-2.08, -2, 1), -2.1);
});

test("gauge hysteresis follows rolling precision and never rounds away UND or OVR", () => {
  for (const sign of [-1, 1]) {
    let reading = mfdStableLiveReadout(sign * 9.994, undefined);
    assert.equal(reading, sign * 9.99);
    reading = mfdStableLiveReadout(sign * 9.999, reading);
    assert.equal(reading, sign * 10);
    assert.equal(mfdStableLiveReadout(sign * 9.994, reading), sign * 9.99);
    reading = mfdStableLiveReadout(sign * 99.94, undefined);
    assert.equal(reading, sign * 99.9);
    reading = mfdStableLiveReadout(sign * 99.96, reading);
    assert.equal(reading, sign * 100);
    assert.equal(mfdStableLiveReadout(sign * 99.92, reading), sign * 99.9);
    assert.equal(mfdStableLiveReadout(sign * 100.7, reading), sign * 100);
    assert.equal(mfdStableLiveReadout(sign * 100.8, reading), sign * 101);
    assert.equal(mfdStableLiveReadout(sign * 0.0099, sign * 0.01), sign * 0.0099);
    assert.equal(mfdStableLiveReadout(sign * 0.01, sign * 0.0099), sign * 0.01);
    assert.equal(mfdStableLiveReadout(sign * 999.5, sign * 999), sign * 999.5);
    assert.equal(mfdStableLiveReadout(sign * 999.49, sign * 999.5), sign * 999);
  }
});

test("normalizes gauge pressure using absolute psi and Kelvin", () => {
  const atmosphere = 14.6959487755134;
  assert.ok(Math.abs(mfdTruePressure(5, 20) - 5) < 1e-12);
  assert.ok(Math.abs(mfdTruePressure(5, 40) - ((5 + atmosphere) * 293.15 / 313.15 - atmosphere)) < 1e-12);
  assert.equal(mfdTruePressure(1, -273.15), undefined);
  assert.equal(mfdTruePressure(1, -300), undefined);
  assert.equal(mfdTruePressure(-15, 20), undefined);
  assert.equal(mfdTruePressure(1, NaN), undefined);
  assert.equal(mfdTruePressure(Infinity, 20), undefined);
});

test("converts mph to m/s without changing the source", () => {
  assert.equal(mfdSpeed(10, "mph"), 10);
  assert.equal(mfdSpeed(10, "m/s"), 4.4704);
  assert.equal(mfdLinearSpeedMph(-4.4704), 10);
  assert.equal(mfdSpeed(mfdLinearSpeedMph(4.4704), "m/s"), 4.4704);
});

test("reads numeric message fields and standard data messages", () => {
  assert.equal(readMFDNumber({ pose: { velocity: -3.2 } }, ["pose", "velocity"]), -3.2);
  assert.equal(readMFDNumber({ data: 0 }, []), 0);
  assert.equal(readMFDNumber(12, []), 12);
});

test("gear accepts only finite integers while other gauges accept finite decimals", () => {
  assert.equal(readMFDGaugeNumber({ data: 2 }, ["data"], "integer"), 2);
  assert.equal(readMFDGaugeNumber({ data: 2.5 }, ["data"], "integer"), undefined);
  assert.equal(readMFDGaugeNumber({ data: 2.5 }, ["data"], "numeric"), 2.5);
  assert.equal(readMFDGaugeNumber({ data: "2" }, ["data"], "integer"), undefined);
  assert.equal(readMFDGaugeNumber({ data: 2n }, ["data"], "integer"), 2);
  assert.equal(readMFDGaugeNumber({ data: 9007199254740992n }, ["data"], "integer"), undefined);
});

test("temperature conversion preserves physical values and scale endpoints", () => {
  assert.equal(mfdTemperature(20, "C"), 20);
  assert.equal(mfdTemperature(20, "F"), 68);
  assert.equal(mfdTemperature(110, "F"), 230);
});

test("rejects missing, nonnumeric and nonfinite graph values", () => {
  for (const value of [undefined, null, "4", NaN, Infinity, -Infinity]) {
    assert.equal(readMFDNumber({ data: value }, []), undefined);
  }
  assert.equal(readMFDNumber({ pose: null }, ["pose", "velocity"]), undefined);
});
