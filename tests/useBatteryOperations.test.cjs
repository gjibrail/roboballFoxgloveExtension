const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const Module = require("node:module");
const typescript = require("typescript");

function hookHarness() {
  const slots = [];
  let index = 0;
  let scheduled = false;
  let effects = [];
  let output;
  let props;
  const schedule = () => {
    if (!scheduled) {
      scheduled = true;
      setImmediate(render);
    }
  };
  const same = (left, right) =>
    left && right && left.length === right.length && left.every((value, i) => value === right[i]);
  const react = {
    useState(initial) {
      const slot = index++;
      if (!(slot in slots)) slots[slot] = typeof initial === "function" ? initial() : initial;
      return [
        slots[slot],
        (value) => {
          slots[slot] = typeof value === "function" ? value(slots[slot]) : value;
          schedule();
        },
      ];
    },
    useRef(initial) {
      const slot = index++;
      if (!(slot in slots)) slots[slot] = { current: initial };
      return slots[slot];
    },
    useCallback(callback, deps) {
      const slot = index++;
      if (!slots[slot] || !same(slots[slot].deps, deps)) slots[slot] = { callback, deps };
      return slots[slot].callback;
    },
    useEffect(effect, deps) {
      const slot = index++;
      if (!slots[slot] || !same(slots[slot].deps, deps)) {
        effects.push(() => {
          slots[slot]?.cleanup?.();
          slots[slot] = { deps, cleanup: effect() };
        });
      }
    },
  };
  const originalLoad = Module._load;
  const originalTs = require.extensions[".ts"];
  Module._load = function (request, ...args) {
    return request === "react" ? react : originalLoad.call(this, request, ...args);
  };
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
  delete require.cache[require.resolve("../src/useBatteryOperations.ts")];
  const { useBatteryOperations } = require("../src/useBatteryOperations.ts");
  Module._load = originalLoad;
  require.extensions[".ts"] = originalTs;
  function render() {
    scheduled = false;
    index = 0;
    effects = [];
    output = useBatteryOperations(props);
    effects.forEach((effect) => effect());
  }
  return {
    render(next) {
      props = next;
      render();
    },
    get current() {
      return output;
    },
  };
}

async function until(condition) {
  for (let i = 0; i < 200; i++) {
    if (condition()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.fail("Timed out waiting for hook state");
}

test("initial load survives navigation and targeted refreshes isolate sections", async () => {
  const hook = hookHarness();
  const calls = [];
  let release;
  const blocked = new Promise((resolve) => {
    release = resolve;
  });
  const props = {
    context: {
      callService: async (service, request) => {
        calls.push(request.register_address);
        if (calls.length === 1) await blocked;
        return {
          success: true,
          value: request.register_address === 501 ? 0x5a12 : request.register_address === 502 ? 123 : 0,
          message: "OK",
        };
      },
    },
    registerService: "/bms/register",
    commandService: "/bms/command",
    manualMode: false,
    page: "live",
    connected: false,
  };
  hook.render(props);
  await until(() => calls.length === 1 && hook.current.pending);
  assert.equal(hook.current.reading, true);
  hook.render({ ...props, page: "events", connected: true });
  release();
  await until(() => !hook.current.pending && hook.current.statistics && hook.current.events);
  assert.equal(hook.current.reading, false);
  assert.deepEqual(hook.current.firmware, { publicRelease: 18, internal: 123 });
  assert.deepEqual(calls.slice(0, 2), [317, 318]);
  assert.equal(new Set(calls.filter((address) => address >= 300 && address <= 399)).size, 15);
  assert.equal(calls.filter((address) => address >= 200 && address <= 297).length, 196);
  assert.equal(calls.filter((address) => address < 200).length, 20);
  assert.equal(calls.length, 233);
  const initialSnapshot = hook.current.snapshot;
  const initialEvents = hook.current.events;
  const initialStatistics = hook.current.statistics;
  for (const [target, permitted] of [
    ["Cell", (address) => [300, 301, 303, 304, 306, 307, 308, 328].includes(address)],
    ["System", (address) => [315, 316, 317, 318, 319, 320, 332].includes(address)],
    ["events", (address) => address >= 200 && address <= 297],
    ["statistics", (address) => address >= 100 && address < 200],
  ]) {
    const start = calls.length;
    hook.current.refresh(target);
    await until(() => calls.length > start && !hook.current.pending);
    assert.ok(calls.slice(start).every(permitted), target);
  }
  assert.deepEqual(hook.current.snapshot, initialSnapshot);
  assert.deepEqual(hook.current.events, initialEvents);
  assert.deepEqual(hook.current.statistics, initialStatistics);
});

test("first connection reloads after an initially unavailable bridge", async () => {
  const hook = hookHarness();
  let online = false;
  const calls = [];
  const props = {
    context: {
      callService: async (service, request) => {
        calls.push(request.register_address);
        if (!online) throw new Error("Bridge disconnected");
        return { success: true, value: 0, message: "OK" };
      },
    },
    registerService: "/bms/register",
    commandService: "/bms/command",
    manualMode: false,
    page: "live",
    connected: false,
  };
  hook.render(props);
  await until(() => !hook.current.pending && hook.current.message?.label === "READ FAILED");
  assert.equal(hook.current.events, undefined);
  online = true;
  hook.render({ ...props, connected: true });
  await until(() => !hook.current.pending && hook.current.statistics && hook.current.events);
  assert.equal(Object.keys(hook.current.snapshot).length, 15);
});

test("connection during a failing initial read schedules one reload after it settles", async () => {
  const hook = hookHarness();
  const calls = [];
  let release;
  const blocked = new Promise((resolve) => {
    release = resolve;
  });
  const props = {
    context: {
      callService: async (service, request) => {
        calls.push(request.register_address);
        if (calls.length === 1) {
          await blocked;
          throw new Error("Bridge disconnected");
        }
        return { success: true, value: 0, message: "OK" };
      },
    },
    registerService: "/bms/register",
    commandService: "/bms/command",
    manualMode: false,
    page: "live",
    connected: false,
  };
  hook.render(props);
  await until(() => calls.length === 1);
  hook.render({ ...props, connected: true });
  release();
  await until(
    () =>
      calls.length === 466 &&
      !hook.current.pending &&
      Object.keys(hook.current.errors).length === 0,
  );
  assert.equal(Object.keys(hook.current.snapshot).length, 15);
});

test("target changes wait for the uncancellable in-flight read before loading the new target", async () => {
  const hook = hookHarness();
  const calls = [];
  let active = 0;
  let maxActive = 0;
  let release;
  const blocked = new Promise((resolve) => {
    release = resolve;
  });
  const props = {
    context: {
      callService: async (service, request) => {
        active++;
        maxActive = Math.max(maxActive, active);
        calls.push([service, request.register_address]);
        if (calls.length === 1) await blocked;
        active--;
        return { success: true, value: service === "/old" ? 1 : 2, message: "OK" };
      },
    },
    registerService: "/old",
    commandService: "/command",
    manualMode: false,
    page: "live",
  };
  hook.render(props);
  await until(() => calls.length === 1);
  hook.render({ ...props, registerService: "/new" });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.length, 1);
  release();
  await until(() => !hook.current.pending && hook.current.statistics && hook.current.events);
  assert.equal(maxActive, 1);
  assert.ok(calls.slice(1).every(([service]) => service === "/new"));
  assert.equal(hook.current.snapshot[317].raw, 2);
  assert.deepEqual(hook.current.firmware, { publicRelease: 2, internal: 2 });
});

test("firmware requires both version words, reports failures and clears old target data", async () => {
  const hook = hookHarness();
  let denyVersion = true;
  const props = {
    context: {
      callService: async (_service, request) => ({
        success: !(denyVersion && request.register_address === 502),
        value: request.register_address === 501 ? 0x5a12 : 123,
        message: "Version denied",
      }),
    },
    registerService: "/bms/register",
    commandService: "/bms/command",
    manualMode: false,
    page: "live",
  };
  hook.render(props);
  await until(() => !hook.current.pending && hook.current.message?.label === "READ FAILED");
  assert.equal(hook.current.firmware, undefined);
  assert.match(hook.current.firmwareError, /Version denied/);
  assert.equal(Object.keys(hook.current.snapshot).length, 15);
  denyVersion = false;
  hook.current.refresh();
  await until(() => !hook.current.pending && hook.current.firmware !== undefined);
  assert.deepEqual(hook.current.firmware, { publicRelease: 18, internal: 123 });
  assert.equal(hook.current.firmwareError, undefined);
  denyVersion = true;
  hook.render({ ...props, registerService: "/other/register" });
  await until(() => !hook.current.pending && hook.current.firmwareError !== undefined);
  assert.equal(hook.current.firmware, undefined);
});

test("developer initial load includes simulated firmware without ROS calls or read failures", async () => {
  const hook = hookHarness();
  let calls = 0;
  hook.render({
    context: { callService: async () => { calls++; throw new Error("Unexpected ROS call"); } },
    registerService: "/bms/register",
    commandService: "/bms/command",
    manualMode: true,
    page: "live",
  });
  await until(() => !hook.current.pending && hook.current.statistics && hook.current.events);
  assert.ok(hook.current.firmware);
  assert.equal(hook.current.firmwareError, undefined);
  assert.equal(hook.current.message, undefined);
  assert.equal(calls, 0);
});
