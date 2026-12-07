const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  parseBatteryTelemetry,
  parseBatteryDiagnostics,
  batteryEventSeverity,
} = require("../src/batteryMessages.ts");

test("temperature parsing distinguishes disconnected external sensors, invalid measurements and missing data", () => {
  const telemetry = parseBatteryTelemetry({
    status: "Discharging",
    soc: 50,
    pack_voltage: 33,
    pack_current: -10,
    bms_temp: Infinity,
    pack_temp1: NaN,
    pack_temp2: -5,
    time_remaining: 120,
  });
  assert.equal(telemetry.packTemp1, "disconnected");
  assert.equal(telemetry.packTemp2, -5);
  assert.equal(telemetry.bmsTemp, undefined);
  assert.deepEqual(telemetry.invalidFields, ["bms_temp"]);
  assert.equal(parseBatteryTelemetry({}).packTemp1, undefined);
  assert.equal(parseBatteryTelemetry(null), undefined);
});

test("diagnostics handles typed arrays, unused cells and validated balancing/count fields", () => {
  const diagnostics = parseBatteryDiagnostics({
    cell_voltages: new Float32Array([3.3, 0, -1, Infinity]),
    detected_cells: 10,
    balancing_decision: 1,
    balancing_status: 2,
    lifetime_counts: 100,
    max_voltage_diff: 0.015,
    last_event: "Under-Voltage Cutoff Occurred",
  });
  assert.equal(diagnostics.cells.length, 16);
  assert.ok(diagnostics.cells[0] > 3.29);
  assert.deepEqual(diagnostics.cells.slice(1, 4), [undefined, undefined, undefined]);
  assert.equal(diagnostics.balancingRequested, 1);
  assert.equal(diagnostics.balancingActive, 2);
  const invalid = parseBatteryDiagnostics({
    cell_voltages: [],
    detected_cells: 17,
    balancing_status: -1,
  });
  assert.deepEqual(invalid.invalidFields, ["detected_cells", "balancing_status"]);
  assert.equal(parseBatteryDiagnostics({ cell_voltages: "bad" }), undefined);
});

test("event classification preserves history and unknown messages rather than guessing from fault-like text", () => {
  assert.equal(batteryEventSeverity("Under-Voltage Cutoff Occurred"), "fault");
  assert.equal(batteryEventSeverity("Fully Discharged Cutoff Occurred"), "warning");
  assert.equal(batteryEventSeverity("Recovered From Under-Voltage Fault Condition"), "info");
  assert.equal(batteryEventSeverity("Unknown BMS event (0xFF)"), "unknown");
  assert.equal(batteryEventSeverity("Unexpected under-voltage-ish string"), "unknown");
  assert.equal(batteryEventSeverity("No event received during this run"), "none");
});
test("invalid status and numeric counter values are flagged rather than turned into zero or a known status", () => {
  assert.deepEqual(parseBatteryTelemetry({ status: 1, soc: "50" }).invalidFields, [
    "status",
    "soc",
  ]);
  const invalid = parseBatteryDiagnostics({
    cell_voltages: [],
    lifetime_counts: 1.5,
    balancing_decision: 65536,
  });
  assert.equal(invalid.lifetime, undefined);
  assert.equal(invalid.balancingRequested, undefined);
  assert.deepEqual(invalid.invalidFields, ["lifetime_counts", "balancing_decision"]);
});
