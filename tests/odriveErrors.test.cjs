const assert = require("node:assert/strict");
const { test } = require("node:test");

const { describeODriveErrors, odriveBannerState, describeDetailedDisarm, detailedDisarmOptions, hasMissingEstimate } = require("../src/odriveErrors.ts");

test("decodes no error and individual documented flags", () => {
  assert.deepEqual(describeODriveErrors(0), ["NONE"]);
  assert.deepEqual(describeODriveErrors(8), ["MISSING ESTIMATE"]);
  assert.deepEqual(describeODriveErrors(1073741824), ["CALIBRATION ERROR"]);
});

test("decodes combined flags and preserves unknown high bits", () => {
  assert.deepEqual(describeODriveErrors(2147483786), [
    "SYSTEM LEVEL",
    "MISSING ESTIMATE",
    "UNKNOWN: 0x80000080",
  ]);
});

test("distinguishes missing and invalid error values", () => {
  assert.deepEqual(describeODriveErrors(undefined), ["--"]);
  for (const value of [-1, 1.5, 4294967296, NaN, "8"]) {
    assert.deepEqual(describeODriveErrors(value), ["INVALID"]);
  }
});

test("selects the axis state only when errors are known to be zero", () => {
  assert.equal(odriveBannerState(1, 0), "idle");
  assert.equal(odriveBannerState(8, 0), "closedLoop");
  assert.equal(odriveBannerState(1, 8), "error");
  assert.equal(odriveBannerState(8, 2147483648), "error");
  assert.equal(odriveBannerState(undefined, 8), "error");
  assert.equal(odriveBannerState(1, undefined), "unknown");
  assert.equal(odriveBannerState(8, -1), "unknown");
  assert.equal(odriveBannerState(3, 0), "unknown");
});

test("decodes the detailed disarm enumeration independently of the error mask", () => {
  assert.equal(hasMissingEstimate(8 | 2), true);
  assert.equal(hasMissingEstimate(2), false);
  assert.equal(hasMissingEstimate("8"), false);
  assert.equal(describeDetailedDisarm(0), "NO DETAIL");
  assert.equal(describeDetailedDisarm(3), "MISSING PHASE FOR CURRENT CONTROL");
  assert.equal(describeDetailedDisarm(9), "MISSING VELOCITY ESTIMATE FOR CONTROLLER");
  assert.equal(describeDetailedDisarm(19), "LOCKIN SPIN VELOCITY TOO HIGH");
  assert.equal(describeDetailedDisarm(20), "UNKNOWN (20)");
  assert.equal(describeDetailedDisarm(-1), "INVALID");
});

test("provides compact detail labels while retaining full descriptions", () => {
  assert.equal(describeDetailedDisarm(9, "short"), "NO VEL EST / CTRL");
  assert.equal(describeDetailedDisarm(11, "short"), "NO POS EST / POS CTRL");
  assert.equal(describeDetailedDisarm(10, "short"), "VEL EST/SOFT LIM UNUSED");
  assert.equal(describeDetailedDisarm(12), "MISSING POSITION ESTIMATE FOR ANTICOGGING TORQUE");
  assert.equal(describeDetailedDisarm(20, "short"), "UNKNOWN (20)");
  assert.equal(describeDetailedDisarm(-1, "short"), "INVALID");
  const labels = detailedDisarmOptions.map(({ value }) => describeDetailedDisarm(value, "short"));
  assert.equal(new Set(labels).size, labels.length);
  assert.ok(labels.every((label) => label.length <= 25));
});

test("each bundled Pro firmware exposes a readable detailed-disarm endpoint", () => {
  for (const [firmware, id] of [["0.6.11", 219], ["0.6.11-1", 219], ["0.6.12", 242], ["0.6.12-1", 242]]) {
    const catalog = require(`../src/firmware/${firmware}-4.4.58.json`);
    assert.deepEqual(catalog.endpoints["axis0.detailed_disarm_reason"], { id, type: "uint32", access: "r" });
  }
});
