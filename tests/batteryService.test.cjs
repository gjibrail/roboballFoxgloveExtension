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
  batterySettings,
  decodeBatterySetting,
  encodeBatterySetting,
  mergeBatterySetting,
} = require("../src/batteryRegisters.ts");
const {
  applyBatteryChanges,
  planBatteryChanges,
  batteryCommandRequest,
  batteryCommandResponse,
} = require("../src/batteryConfiguration.ts");
const {
  parseRegisterWord,
  registerServiceName,
  registerRequest,
  registerResponse,
  validateRegisterWrite,
  reviewRegisterWrite,
  callBatteryServiceWithRetry,
} = require("../src/batteryService.ts");
require.extensions[".ts"] = originalTs;

const register = {
  address: 300,
  name: "Test fixture",
  profile: "Developer",
  source: "Local fixture",
  simulated: true,
  writable: true,
  minimum: 10,
  maximum: 100,
};
const response = (value) => ({ success: true, value, message: "OK" });
const options = (overrides = {}) => ({
  service: "/tiny_bms/register_access",
  register,
  value: 42,
  manualMode: true,
  shouldContinue: () => true,
  confirm: () => true,
  onStage: () => {},
  ...overrides,
});

test("retries only transient safe reads once, after the first call settles", async () => {
  for (const fail of [
    () => {
      throw new Error("CAN timeout");
    },
    () => ({ success: false, value: 0, message: "CAN deadline expired" }),
  ]) {
    let calls = 0;
    let active = 0;
    const result = await callBatteryServiceWithRetry(
      "/bms",
      registerRequest(300),
      async () => {
        assert.equal(active++, 0);
        try {
          calls++;
          return calls === 1 ? fail() : response(42);
        } finally {
          active--;
        }
      },
      () => true,
    );
    assert.deepEqual(result, response(42));
    assert.equal(calls, 2);
  }
});

test("does not retry writes, commands, permanent failures, or invalidated reads", async () => {
  for (const [request, failure, shouldRetry] of [
    [registerRequest(300, "write", 42), "CAN timeout", true],
    [{ command: 1 }, "CAN timeout", true],
    [registerRequest(300), "permission denied", true],
    [registerRequest(300), "CAN timeout", false],
  ]) {
    let calls = 0;
    await assert.rejects(
      callBatteryServiceWithRetry("/bms", request, async () => {
        calls++;
        throw new Error(failure);
      }, () => shouldRetry),
      new RegExp(failure),
    );
    assert.equal(calls, 1);
  }
  let calls = 0;
  const rejected = await callBatteryServiceWithRetry(
    "/bms",
    registerRequest(300),
    async () => {
      calls++;
      return { success: false, value: 0, message: "Write protected" };
    },
    () => true,
  );
  assert.equal(rejected.success, false);
  assert.equal(calls, 1);
});

test("accepts decimal/hex uint16 input and rejects malformed and out-of-range words", () => {
  for (const [input, expected] of [
    ["0", 0],
    ["65535", 65535],
    [" 0xFFFF ", 65535],
    ["0X0033", 51],
  ]) {
    assert.equal(parseRegisterWord(input), expected);
  }
  for (const input of [
    "",
    " ",
    "-1",
    "65536",
    "0x10000",
    "1.5",
    "1e2",
    "Infinity",
    "NaN",
    "+1",
    "0b10",
    "0x",
    "12 words",
  ]) {
    assert.throws(() => parseRegisterWord(input));
  }
  assert.equal(registerServiceName("/register_access"), "/register_access");
  for (const service of ["", "relative", "/bad-name", "/a//b", "/a/", "/1bad", " /a"]) {
    assert.throws(() => registerServiceName(service));
  }
});

test("constructs exact one-word service payloads and enforces driver write range", () => {
  assert.deepEqual(registerRequest(51), { register_address: 51, write: false, value: 0 });
  assert.deepEqual(registerRequest(300, "write", 42), {
    register_address: 300,
    write: true,
    value: 42,
  });
  assert.doesNotThrow(() => registerRequest(399, "write", 65535));
  for (const args of [
    [299, "write", 0],
    [400, "write", 0],
    [65536],
    [-1],
    [1.5],
    [300, "write", -1],
  ]) {
    assert.throws(() => registerRequest(...args));
  }
});

test("validates actual response shape and reports server failure without treating echo as readback", () => {
  assert.equal(registerResponse(response(0)), 0);
  for (const result of [
    null,
    {},
    { success: true, value: 1 },
    { success: "true", value: 1, message: "" },
    response(-1),
    response(65536),
    response(0.5),
    response("42"),
  ]) {
    assert.throws(() => registerResponse(result));
  }
  assert.throws(
    () => registerResponse({ success: false, value: 0, message: "CAN deadline expired" }),
    /CAN deadline expired/,
  );
});

test("requires writable sourced profile metadata and isolates simulation from live writes", () => {
  assert.equal(validateRegisterWrite(register, 42, "simulation"), register);
  for (const metadata of [
    undefined,
    { ...register, writable: false },
    { ...register, source: "" },
    { ...register, profile: "" },
  ]) {
    assert.throws(() => validateRegisterWrite(metadata, 42, "simulation"));
  }
  assert.throws(() => validateRegisterWrite(register, 42, "live"), /Simulation/);
  assert.throws(() => validateRegisterWrite(register, 101, "simulation"));
});

test("performs old-value read, confirmation, write, and independent readback in order", async () => {
  const calls = [];
  const values = [20, 42, 42];
  const stages = [];
  const result = await reviewRegisterWrite(
    options({
      call: async (service, request) => {
        calls.push(request);
        return response(values[calls.length - 1]);
      },
      confirm: (old, next) => {
        assert.equal(old, 20);
        assert.equal(next, 42);
        assert.equal(calls.length, 1);
        return true;
      },
      onStage: (stage) => stages.push(stage),
    }),
  );
  assert.equal(result.state, "verified");
  assert.deepEqual(calls, [
    registerRequest(300),
    registerRequest(300, "write", 42),
    registerRequest(300),
  ]);
  assert.equal(result.oldValue, 20);
  assert.equal(result.readback, 42);
  assert.equal(stages.length, 3);
});

test("reports mismatched readback rather than trusting an acknowledged echoed value", async () => {
  const values = [20, 42, 21];
  const result = await reviewRegisterWrite(options({ call: async () => response(values.shift()) }));
  assert.equal(result.state, "mismatch");
  assert.equal(result.readback, 21);
});

test("never retries a write or claims failure after a lost acknowledgement", async () => {
  const calls = [];
  const result = await reviewRegisterWrite(
    options({
      call: async (service, request) => {
        calls.push(request);
        if (request.write) throw new Error("Lost acknowledgement");
        return response(20);
      },
    }),
  );
  assert.equal(result.state, "unknown");
  assert.match(result.detail, /may have executed/);
  assert.equal(calls.length, 2);
  assert.equal(calls.filter((request) => request.write).length, 1);
});

test("does not send after cancellation, metadata failure, or context invalidation during review", async () => {
  for (const overrides of [
    { shouldContinue: () => false },
    { register: undefined },
    { manualMode: false },
  ]) {
    let calls = 0;
    const result = await reviewRegisterWrite(
      options({
        call: async () => {
          calls++;
          return response(20);
        },
        ...overrides,
      }),
    );
    assert.equal(calls, 0);
    assert.equal(result.state, "error");
  }
  let calls = 0;
  const cancelled = await reviewRegisterWrite(
    options({
      call: async () => {
        calls++;
        return response(20);
      },
      confirm: () => false,
    }),
  );
  assert.equal(cancelled.state, "cancelled");
  assert.equal(calls, 1);
  let current = true;
  const changed = await reviewRegisterWrite(
    options({
      call: async () => response(20),
      shouldContinue: () => current,
      confirm: () => {
        current = false;
        return true;
      },
    }),
  );
  assert.equal(changed.state, "error");
  assert.match(changed.detail, /No write sent/);
});

test("readback rejection or invalidated context after writing produces an unknown outcome", async () => {
  let calls = 0;
  const result = await reviewRegisterWrite(
    options({
      call: async () => {
        calls++;
        return calls === 3
          ? { success: false, value: 0, message: "Readback unavailable" }
          : response(42);
      },
    }),
  );
  assert.equal(result.state, "unknown");
  assert.match(result.detail, /Readback unavailable/);
  let current = true;
  const changed = await reviewRegisterWrite(
    options({
      shouldContinue: () => current,
      call: async (service, request) => {
        if (request.write) current = false;
        return response(42);
      },
    }),
  );
  assert.equal(changed.state, "unknown");
});

const setting = (address) => batterySettings.find((entry) => entry.address === address);
const change = (address, oldRaw, raw) => ({ setting: setting(address), oldRaw, raw });
const words = () =>
  new Map([
    [316, 2500],
    [301, 3000],
    [300, 3600],
    [315, 3650],
    [306, 1000],
    [320, 0],
  ]);
const batchOptions = (changes, overrides = {}) => ({
  service: "/tiny_bms/register_access",
  changes,
  shouldContinue: () => true,
  stopRequested: () => false,
  onStage: () => {},
  ...overrides,
});

test("named values use documented units and signed temperatures without silent quantization", () => {
  assert.equal(decodeBatterySetting(setting(306), 1000), 10);
  assert.equal(decodeBatterySetting(setting(308), 15), 15);
  assert.equal(decodeBatterySetting(setting(320), 0xffd8), -40);
  assert.equal(encodeBatterySetting(setting(320), "-40"), 0xffd8);
  assert.equal(encodeBatterySetting(setting(300), "3.300"), 3300);
  assert.throws(() => encodeBatterySetting(setting(300), "3.3001"), /increments/);
  assert.throws(() => encodeBatterySetting(setting(320), "-41"), /Allowed range/);
  assert.throws(() => encodeBatterySetting(setting(319), "20.5"), /increments/);
  assert.equal(encodeBatterySetting(setting(317), "50"), 50);
  assert.throws(() => encodeBatterySetting(setting(317), "751"), /Allowed range/);
  assert.throws(
    () => encodeBatterySetting({ ...setting(317), writable: false }, "50"),
    /read-only/,
  );
});

test("uploads requested voltage values without additional panel ordering protection", () => {
  const changes = [change(300, 3600, 3800), change(315, 3650, 3900)];
  assert.deepEqual(
    planBatteryChanges(changes, words()).map((item) => item.setting.address),
    [300, 315],
  );
  assert.doesNotThrow(() => planBatteryChanges([change(300, 3600, 4000)], words()));
  assert.throws(
    () => planBatteryChanges([change(300, 3600, 3800), change(300, 3600, 3800)], words()),
    /Duplicate/,
  );
  assert.throws(
    () =>
      planBatteryChanges(
        [{ ...change(300, 3600, 3800), setting: { ...setting(300), address: 399 } }],
        words(),
      ),
    /Unsupported/,
  );
});

test("changed-only batch preflights, writes in planned order, and verifies every setting", async () => {
  const device = words();
  const calls = [];
  const changes = [change(300, 3600, 3800), change(315, 3650, 3900)];
  const result = await applyBatteryChanges(
    batchOptions(changes, {
      expectedBaseline: new Map(device),
      call: async (service, request) => {
        calls.push(request);
        if (request.write) device.set(request.register_address, request.value);
        return response(device.get(request.register_address));
      },
    }),
  );
  assert.ok(result.results.every((item) => item.state === "verified"));
  assert.deepEqual(
    calls.filter((request) => request.write).map((request) => request.register_address),
    [300, 315],
  );
  assert.ok(calls.every((request) => [300, 315].includes(request.register_address)));
});

test("a changed baseline avoids blindly overwriting another client's edit", async () => {
  const device = words();
  const expected = new Map(device);
  device.set(300, 3700);
  const writes = [];
  const result = await applyBatteryChanges(
    batchOptions([change(300, 3600, 3550)], {
      expectedBaseline: expected,
      call: async (service, request) => {
        if (request.write) writes.push(request);
        return response(device.get(request.register_address));
      },
    }),
  );
  assert.equal(writes.length, 0);
  assert.match(result.detail, /changed/);
  assert.equal(result.results[0].state, "not-sent");
});

test("Manual SOC quantization and Automatic Recovery preserve the reserved byte from a fresh read", async () => {
  assert.equal(encodeBatterySetting(setting(328), "62.5"), 31250);
  assert.equal(decodeBatterySetting(setting(328), 31250), 62.5);
  assert.throws(() => encodeBatterySetting(setting(328), "62.501"), /increments/);
  assert.equal(decodeBatterySetting(setting(332), 0xab05), 5);
  assert.equal(mergeBatterySetting(setting(332), 0xab05, 10), 0xab0a);
  let deviceWord = 0xcd05;
  const calls = [];
  const result = await applyBatteryChanges(
    batchOptions([change(332, 0xab05, 0xab0a)], {
      expectedBaseline: new Map([[332, 0xab05]]),
      call: async (service, request) => {
        calls.push(request);
        if (request.write) deviceWord = request.value;
        return response(deviceWord);
      },
    }),
  );
  assert.equal(result.results[0].state, "verified");
  assert.equal(calls.find((request) => request.write).value, 0xcd0a);
});

test("batch unknown acknowledgement reports partial results and never retries or rolls back", async () => {
  const device = words();
  const writes = [];
  const result = await applyBatteryChanges(
    batchOptions([change(306, 1000, 2000), change(320, 0, 0xfffb)], {
      call: async (service, request) => {
        if (request.write) {
          writes.push(request);
          device.set(request.register_address, request.value);
          throw new Error("Acknowledgement lost");
        }
        return response(device.get(request.register_address));
      },
    }),
  );
  assert.equal(writes.length, 1);
  assert.deepEqual(
    result.results.map((item) => item.state),
    ["unknown", "not-sent"],
  );
  assert.equal(device.get(306), 2000);
});
test("explicit write rejection is distinct from uncertain verification failure", async () => {
  for (const rejectWrite of [true, false]) {
    const device = words();
    let wrote = false;
    const result = await applyBatteryChanges(
      batchOptions([change(306, 1000, 2000)], {
        call: async (service, request) => {
          if (request.write) {
            wrote = true;
            device.set(request.register_address, request.value);
          }
          if ((request.write && rejectWrite) || (!request.write && wrote)) {
            return { success: false, value: 0, message: "BMS reported failure" };
          }
          return response(device.get(request.register_address));
        },
      }),
    );
    assert.equal(result.results[0].state, rejectWrite ? "rejected" : "unknown");
    assert.match(result.results[0].detail, /read the device|re-read|read before retrying/);
  }
});

test("stop remaining waits for current write readback, then leaves remaining changes unsent", async () => {
  const device = words();
  let stop = false;
  const calls = [];
  const result = await applyBatteryChanges(
    batchOptions([change(306, 1000, 2000), change(320, 0, 0xfffb)], {
      stopRequested: () => stop,
      call: async (service, request) => {
        calls.push(request);
        if (request.write) {
          device.set(request.register_address, request.value);
          stop = true;
        }
        return response(device.get(request.register_address));
      },
    }),
  );
  assert.deepEqual(
    result.results.map((item) => item.state),
    ["verified", "not-sent"],
  );
  assert.equal(calls.filter((request) => request.write).length, 1);
  assert.equal(calls.at(-1).write, false);
});

test("batch readback mismatch stops further settings and context invalidation blocks unsent writes", async () => {
  const device = words();
  let wrote = false;
  const mismatch = await applyBatteryChanges(
    batchOptions([change(306, 1000, 2000), change(320, 0, 0xfffb)], {
      call: async (service, request) => {
        if (request.write) {
          wrote = true;
          device.set(request.register_address, request.value);
        }
        return response(device.get(request.register_address) + (wrote && !request.write ? 1 : 0));
      },
    }),
  );
  assert.deepEqual(
    mismatch.results.map((item) => item.state),
    ["mismatch", "not-sent"],
  );
  let calls = 0;
  const invalidated = await applyBatteryChanges(
    batchOptions([change(306, 1000, 2000)], {
      shouldContinue: () => false,
      call: async () => {
        calls++;
        return response(1000);
      },
    }),
  );
  assert.equal(calls, 0);
  assert.equal(invalidated.results[0].state, "not-sent");
});

test("maintenance uses exact existing selectors and validates acknowledgements without treating failures as success", () => {
  assert.deepEqual(batteryCommandRequest("clear-events"), { command: 1 });
  assert.deepEqual(batteryCommandRequest("clear-statistics"), { command: 2 });
  assert.deepEqual(batteryCommandRequest("reset"), { command: 5 });
  assert.equal(batteryCommandResponse({ success: true, message: "Acknowledged" }), "Acknowledged");
  assert.throws(
    () => batteryCommandResponse({ success: false, message: "CAN timeout" }),
    /CAN timeout/,
  );
  assert.throws(() => batteryCommandResponse({ success: true, message: 1 }), /Malformed/);
});
