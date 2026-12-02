const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  describeODriveErrors,
  latchableFaultRows,
  mergeLatchedFaultRows,
  orderFaultRowsBySeverity,
  odriveBannerState,
  describeDetailedDisarm,
  detailedDisarmOptions,
  hasMissingEstimate,
  newFaultHistory,
  observeFaultStatus,
  clearFaultHistory,
  updateHistoricalDetail,
} = require("../src/odriveErrors.ts");

test("captures transient active errors and historical disarms across a message batch", () => {
  const history = [
    { active: 8, disarm: 8 },
    { active: 0, disarm: 8 },
  ].reduce((state, sample) => observeFaultStatus(state, sample.active, sample.disarm), newFaultHistory("drive"));
  assert.deepEqual(history.rows.map((row) => row.value), [
    "MISSING ESTIMATE",
    "LAST DISARM: MISSING ESTIMATE",
    "LAST DISARM DETAIL: WAITING",
  ]);
  const result = updateHistoricalDetail(history, history.detailRequest.id, { message: "NO VEL EST / CTRL", description: "detail", complete: true });
  assert.equal(result.rows[2].value, "LAST DISARM DETAIL: NO VEL EST / CTRL");
  assert.equal(result.detailRequest.complete, true);
});

test("acknowledges historical disarms without hiding active or new faults", () => {
  let history = observeFaultStatus(newFaultHistory("drive"), 8, 8);
  const oldId = history.detailRequest.id;
  history = clearFaultHistory(history, history.rows.filter((row) => row.faultKey === "odrive:MISSING ESTIMATE"));
  history = observeFaultStatus(history, 0, 8);
  assert.deepEqual(history.rows.map((row) => row.value), ["MISSING ESTIMATE"]);
  assert.equal(updateHistoricalDetail(history, oldId, { message: "OLD", description: "old", complete: true }), history);
  history = clearFaultHistory(history, []);
  history = observeFaultStatus(history, 0, 0);
  history = observeFaultStatus(history, 0, 8);
  assert.equal(history.rows[0].value, "LAST DISARM: MISSING ESTIMATE");
  assert.notEqual(history.detailRequest.id, oldId);
  assert.equal(updateHistoricalDetail(history, oldId, { message: "OLD", description: "old", complete: true }), history);
});

test("does not attribute a delayed detail to a superseded disarm", () => {
  let history = observeFaultStatus(newFaultHistory("drive"), 0, 8);
  const id = history.detailRequest.id;
  history = observeFaultStatus(history, 0, 4);
  assert.equal(history.rows.find((row) => row.faultKey === "disarm-detail:MISSING ESTIMATE").value, "LAST DISARM DETAIL UNAVAILABLE");
  assert.equal(updateHistoricalDetail(history, id, { message: "OLD", description: "old", complete: true }), history);
  assert.ok(history.rows.some((row) => row.value === "LAST DISARM: TIMING ERROR"));
  assert.equal(observeFaultStatus(history, undefined, "invalid"), history);
});

test("latched fault rows retain cleared errors and reset to currently active rows", () => {
  const first = [
    { faultKey: "error:a", value: "A" },
    { faultKey: "error:b", value: "B" },
  ];
  assert.deepEqual(mergeLatchedFaultRows([], first), first);

  const active = [
    { faultKey: "error:a", value: "A UPDATED" },
    { faultKey: "error:c", value: "C" },
  ];
  assert.deepEqual(mergeLatchedFaultRows(first, active), [
    { faultKey: "error:a", value: "A UPDATED" },
    { faultKey: "error:b", value: "B" },
    { faultKey: "error:c", value: "C" },
  ]);
  assert.deepEqual(mergeLatchedFaultRows([], active), active);
});

test("live index and no-data rows are excluded from fault history", () => {
  const rows = [
    { faultKey: "odrive:active", value: "ACTIVE" },
    { faultKey: "index:missing", value: "MISSING INDEX", latchable: false },
    { faultKey: "odrive-status:waiting", value: "NO DATA", latchable: false },
  ];

  assert.deepEqual(latchableFaultRows(rows), [rows[0]]);
});

test("fault rows keep warnings above neutral rows and cautions", () => {
  const rows = [
    { faultKey: "caution:first", caution: true },
    { faultKey: "neutral" },
    { faultKey: "warning:first", alert: true },
    { faultKey: "warning:second", alert: true },
    { faultKey: "caution:second", suberror: true },
  ];

  assert.deepEqual(
    orderFaultRowsBySeverity(rows).map(({ faultKey }) => faultKey),
    ["warning:first", "warning:second", "neutral", "caution:first", "caution:second"],
  );
});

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
  for (const [firmware, id] of [
    ["0.6.11", 219],
    ["0.6.11-1", 219],
    ["0.6.12", 242],
    ["0.6.12-1", 242],
  ]) {
    const catalog = require(`../src/firmware/${firmware}-4.4.58.json`);
    assert.deepEqual(catalog.endpoints["axis0.detailed_disarm_reason"], {
      id,
      type: "uint32",
      access: "r",
    });
  }
});
