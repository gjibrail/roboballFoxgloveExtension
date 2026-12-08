const assert = require("node:assert/strict");
const { test } = require("node:test");
const { sampleMFDGauges } = require("../src/mfdSimulation.ts");

test("gauge simulation animates bounded values and integer gear, including above-range examples", () => {
  const start = sampleMFDGauges(0);
  const later = sampleMFDGauges(1000);
  assert.notEqual(start.cpuTemp, later.cpuTemp);
  assert.notEqual(start.speed, later.speed);
  let sawAboveRange = false;
  let sawNegativeAngleWarning = false;
  let sawPositiveAngleWarning = false;
  for (let time = 0; time <= 26000; time += 200) {
    const sample = sampleMFDGauges(time);
    assert.ok(sample.cpuTemp >= 20 && sample.cpuTemp <= 119);
    assert.ok(Number.isInteger(sample.gear) && sample.gear >= 0 && sample.gear <= 11);
    assert.ok(sample.temp >= -20 && sample.temp <= 57);
    assert.ok(sample.angle >= -100 && sample.angle <= 145);
    assert.ok(sample.speed >= 0 && sample.speed <= 33);
    assert.ok(sample.pressure >= 0 && sample.pressure <= 7.7);
    assert.ok(sample.voltage >= 0 && sample.voltage <= 79.2);
    assert.ok(sample.current >= 0 && sample.current <= 55);
    sawAboveRange ||= sample.cpuTemp > 110 || sample.speed > 30;
    sawNegativeAngleWarning ||= sample.angle <= -75;
    sawPositiveAngleWarning ||= sample.angle >= 75;
  }
  assert.ok(sawAboveRange);
  assert.ok(sawNegativeAngleWarning && sawPositiveAngleWarning);
});

test("simulated command leads the angle rather than remaining at the manual value", () => {
  for (const time of [0, 1000, 8000, 17000]) {
    const sample = sampleMFDGauges(time);
    assert.ok(Math.abs(sample.angleCommand - sampleMFDGauges(time + 1000).angle) < 1e-10);
    assert.notEqual(sample.angleCommand, sample.angle);
  }
});
