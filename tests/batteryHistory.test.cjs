const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const typescript = require("typescript");
const originalTs = require.extensions[".ts"];
require.extensions[".ts"] = (module, filename) =>
  module._compile(
    typescript.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: typescript.ModuleKind.CommonJS,
        target: typescript.ScriptTarget.ES2022,
      },
    }).outputText,
    filename,
  );
const {
  decodeStoredBatteryEvents,
  readStoredBatteryEvents,
  readStoredBatteryStatistics,
  decodeBatteryStatistics,
  formatBmsTime,
  storedBatteryEventName,
} = require("../src/batteryHistory.ts");
require.extensions[".ts"] = originalTs;
const words = () => new Map(Array.from({ length: 98 }, (_, index) => [200 + index, 0]));

test("decodes packed 24-bit BMS timestamps, empty slots, time-zero events and unknown IDs", () => {
  const data = words();
  data.set(200, 0x2345);
  data.set(201, 0x6201);
  data.set(202, 0);
  data.set(203, 0x6100);
  data.set(296, 0xffff);
  data.set(297, 0xfeff);
  const events = decodeStoredBatteryEvents(data);
  assert.deepEqual(
    events.map((event) => [event.slot, event.timestamp, event.id]),
    [
      [48, 0xffffff, 0xfe],
      [0, 0x12345, 0x62],
      [1, 0, 0x61],
    ],
  );
  assert.equal(formatBmsTime(90061), "1d 01:01:01");
  assert.equal(formatBmsTime(0), "00:00:00");
  assert.match(storedBatteryEventName(0xfe), /0xFE/);
  data.delete(297);
  assert.throws(() => decodeStoredBatteryEvents(data), /incomplete/);
});

test("event snapshots read all slots twice and reject changing data without retrying", async () => {
  const data = words();
  const calls = [];
  const result = await readStoredBatteryEvents(
    "/tiny_bms/register_access",
    async (service, request) => {
      calls.push(request);
      return { success: true, value: data.get(request.register_address), message: "OK" };
    },
    () => true,
  );
  assert.deepEqual(result, []);
  assert.equal(calls.length, 196);
  assert.ok(
    calls.every(
      (request) =>
        !request.write &&
        request.value === 0 &&
        request.register_address >= 200 &&
        request.register_address <= 297,
    ),
  );
  let count = 0;
  await assert.rejects(
    readStoredBatteryEvents(
      "/tiny_bms/register_access",
      async (service, request) => {
        count++;
        return {
          success: true,
          value: count > 98 && request.register_address === 200 ? 1 : 0,
          message: "OK",
        };
      },
      () => true,
    ),
    /changed during/,
  );
  assert.equal(count, 196);
});

test("event reads stop on invalidation or malformed responses without publishing a partial log", async () => {
  let count = 0;
  await assert.rejects(
    readStoredBatteryEvents(
      "/tiny_bms/register_access",
      async () => {
        count++;
        return { success: true, value: 0, message: "OK" };
      },
      () => count < 3,
    ),
    /stopped/,
  );
  assert.equal(count, 3);
  await assert.rejects(
    readStoredBatteryEvents(
      "/tiny_bms/register_access",
      async () => ({
        success: true,
        value: "0",
        message: "OK",
      }),
      () => true,
    ),
    /uint16/,
  );
});

test("stored statistics decode word pairs, signed temperature bytes, current/spread resolutions and unknown reset causes", async () => {
  const data = new Map(
    [100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 111, 112, 113, 114, 116, 117].map(
      (address) => [address, 0],
    ),
  );
  data.set(100, 12345);
  data.set(101, 1);
  data.set(102, 125);
  data.set(104, 150);
  data.set(113, 0x23fb);
  data.set(114, 0x0104);
  data.set(116, 9000);
  const result = decodeBatteryStatistics(data);
  const value = (name) => result.find((statistic) => statistic.name === name).value;
  assert.ok(Math.abs(value("Total Distance") - 778.81) < 1e-9);
  assert.equal(value("Max Discharge Current"), 12.5);
  assert.equal(value("Max Cell Disbalance"), 15);
  assert.equal(value("Min Pack Temp"), -5);
  assert.equal(value("Max Pack Temp"), 35);
  assert.equal(value("Last Reset"), "Software");
  assert.equal(value("Last Wakeup"), "Ignition");
  assert.equal(value("Last Cleared / BMS Time"), "02:30:00");
  data.set(114, 0xffff);
  assert.match(
    decodeBatteryStatistics(data).find((statistic) => statistic.name === "Last Reset").value,
    /Unknown/,
  );
  let count = 0;
  await assert.rejects(
    readStoredBatteryStatistics(
      "/tiny_bms/register_access",
      async (service, request) => {
        count++;
        return {
          success: true,
          value:
            count > 16 && request.register_address === 100 ? 0 : data.get(request.register_address),
          message: "OK",
        };
      },
      () => true,
    ),
    /changed during/,
  );
});
