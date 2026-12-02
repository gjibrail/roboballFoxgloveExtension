const assert = require("node:assert/strict");
const { test } = require("node:test");
const { sampleStatus, sampleODriveStatus } = require("../src/odriveSimulation.ts");

test("telemetry animation preserves manually selected states and fault codes", () => {
  for (const elapsed of [0, 4000, 8000, 12000]) {
    const running = sampleStatus("running", 0, elapsed, 0, "animated");
    assert.equal(running.axis_state, 8);
    assert.equal(running.active_errors, 0);
    assert.equal(sampleODriveStatus(running, elapsed, 0, "animated").active_errors, 0);
    const fault = sampleStatus("error", 4, elapsed, 0, "animated");
    assert.equal(fault.axis_state, 1);
    assert.equal(fault.active_errors, 4);
    assert.equal(sampleODriveStatus(fault, elapsed, 0, "animated").active_errors, 4);
    assert.equal(sampleStatus("idle", 0, elapsed, 0, "animated").axis_state, 1);
    assert.equal(sampleStatus("noData", 0, elapsed, 0, "animated"), "waiting");
  }
});

test("animated directional telemetry crosses zero while voltage and temperatures stay positive", () => {
  const signedFields = [
    "pos_estimate",
    "vel_estimate",
    "torque_target",
    "torque_estimate",
    "iq_setpoint",
    "iq_measured",
    "bus_current",
    "electrical_power",
    "mechanical_power",
  ];
  const values = Object.fromEntries(signedFields.map((field) => [field, []]));
  for (let elapsed = 0; elapsed <= 30000; elapsed += 200) {
    const controller = sampleStatus("running", 0, elapsed, 0, "animated");
    const odrive = sampleODriveStatus(controller, elapsed, 0, "animated");
    const sample = { ...controller, ...odrive };
    for (const field of signedFields) {
      values[field].push(sample[field]);
    }
    assert.ok(sample.bus_voltage > 0 && sample.fet_temperature > 0 && sample.motor_temperature > 0);
  }
  for (const field of signedFields) {
    assert.ok(
      values[field].some((value) => value < 0),
      `${field} never goes negative`,
    );
    assert.ok(
      values[field].some((value) => value > 0),
      `${field} never goes positive`,
    );
  }
});

test("static manual values and the no-data scenario remain available", () => {
  const controller = sampleStatus("running", 0, 0, 0, "static");
  assert.equal(controller.vel_estimate, 2);
  assert.equal(controller.torque_target, 0.5);
  assert.equal(controller.iq_measured, 2.4);
  const odrive = sampleODriveStatus(controller, 0, 0, "static");
  assert.equal(odrive.bus_voltage, 48);
  assert.equal(odrive.bus_current, 4);
  assert.equal(odrive.electrical_power, 190);
  assert.equal(sampleODriveStatus("waiting", 0, 0, "animated"), "waiting");
});
