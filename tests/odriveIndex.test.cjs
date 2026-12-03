const assert = require("node:assert/strict");
const { test } = require("node:test");
const { startIndexPolling, readConfiguredIndexCounters } = require("../src/odriveIndex.ts");

test("clears a missing index on the next successful positive poll", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const statuses = [];
  const values = [0n, 1n];
  const stop = startIndexPolling({
    service: "drive",
    readCount: async () => values.shift(),
    controlLocks: new Set(),
    onStatus: (state) => statuses.push(state),
  });
  await Promise.resolve();
  assert.equal(statuses.at(-1), "missing");
  t.mock.timers.tick(1000);
  await Promise.resolve();
  assert.deepEqual(statuses, ["waiting", "missing", "found"]);
  stop();
});

test("holds the last result during a poll, reports stale, and recovers", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const requests = [];
  const statuses = [];
  const locks = new Set();
  const stop = startIndexPolling({
    service: "drive",
    readCount: () => new Promise((resolve, reject) => requests.push({ resolve, reject })),
    controlLocks: locks,
    onStatus: (state, detail) => statuses.push({ state, detail }),
  });
  assert.equal(requests.length, 1);
  requests[0].resolve(0n);
  await Promise.resolve();
  assert.equal(statuses.at(-1).state, "missing");
  t.mock.timers.tick(999);
  assert.equal(requests.length, 1);
  t.mock.timers.tick(1);
  assert.equal(requests.length, 2);
  assert.equal(statuses.at(-1).state, "missing");
  t.mock.timers.tick(9000);
  assert.equal(statuses.at(-1).state, "error");
  assert.match(statuses.at(-1).detail, /no recent successful response/);
  assert.equal(requests.length, 2);
  requests[1].resolve(1n);
  await Promise.resolve();
  assert.equal(statuses.at(-1).state, "found");
  assert.equal(locks.size, 0);
  stop();
});

test("reports failures and does not overlap or revive canceled polls", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const requests = [];
  const statuses = [];
  const locks = new Set(["drive"]);
  const stop = startIndexPolling({
    service: "drive",
    readCount: () => new Promise((resolve, reject) => requests.push({ resolve, reject })),
    controlLocks: locks,
    onStatus: (state, detail) => statuses.push({ state, detail }),
  });
  t.mock.timers.tick(10000);
  assert.equal(statuses.at(-1).state, "error");
  assert.equal(requests.length, 0);
  locks.delete("drive");
  t.mock.timers.tick(1000);
  assert.equal(requests.length, 1);
  requests[0].reject(new Error("network failure"));
  await Promise.resolve();
  assert.match(statuses.at(-1).detail, /network failure/);
  t.mock.timers.tick(1000);
  assert.equal(requests.length, 2);
  stop();
  requests[1].resolve(1n);
  await Promise.resolve();
  t.mock.timers.tick(11000);
  assert.equal(requests.length, 2);
  assert.match(statuses.at(-1).detail, /network failure/);
  assert.equal(locks.size, 0);
});

test("commutation-only index search clears missing without reading the load mapper", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let count = 0n;
  const reads = [];
  const statuses = [];
  const stop = startIndexPolling({
    service: "drive",
    readCount: () => readConfiguredIndexCounters(async (name, type) => {
      reads.push([name, type]);
      switch (name) {
        case "axis0.commutation_mapper.config.use_index_gpio": return true;
        case "axis0.pos_vel_mapper.config.use_index_gpio": return false;
        case "axis0.commutation_mapper.n_index_events": return count;
        default: throw new Error(`Unexpected read: ${name}`);
      }
    }),
    controlLocks: new Set(),
    onStatus: (state, detail) => statuses.push({ state, detail }),
  });
  await new Promise(setImmediate);
  assert.equal(statuses.at(-1).state, "missing");
  count = 1n;
  t.mock.timers.tick(1000);
  await new Promise(setImmediate);
  assert.equal(statuses.at(-1).state, "found");
  assert.deepEqual(reads, Array(2).fill([
    ["axis0.commutation_mapper.config.use_index_gpio", "bool"],
    ["axis0.pos_vel_mapper.config.use_index_gpio", "bool"],
    ["axis0.commutation_mapper.n_index_events", "uint32"],
  ]).flat());
  stop();
});

test("both configured mappers must report a positive index count", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let commutationCount = 1n;
  let loadCount = 0n;
  const statuses = [];
  const stop = startIndexPolling({
    service: "drive",
    readCount: () => readConfiguredIndexCounters(async (name) => {
      if (name.endsWith(".config.use_index_gpio")) return true;
      if (name === "axis0.commutation_mapper.n_index_events") return commutationCount;
      if (name === "axis0.pos_vel_mapper.n_index_events") return loadCount;
      throw new Error(`Unexpected read: ${name}`);
    }),
    controlLocks: new Set(),
    onStatus: (state) => statuses.push(state),
  });
  await new Promise(setImmediate);
  assert.equal(statuses.at(-1), "missing");
  loadCount = 1n;
  commutationCount = 0n;
  t.mock.timers.tick(1000);
  await new Promise(setImmediate);
  assert.equal(statuses.at(-1), "missing");
  commutationCount = 1n;
  t.mock.timers.tick(1000);
  await new Promise(setImmediate);
  assert.equal(statuses.at(-1), "found");
  stop();
});

test("no configured index mappers reports not required without reading counters", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const reads = [];
  const statuses = [];
  const stop = startIndexPolling({
    service: "drive",
    readCount: () => readConfiguredIndexCounters(async (name, type) => {
      reads.push([name, type]);
      if (type !== "bool") throw new Error("Unexpected counter read");
      return false;
    }),
    controlLocks: new Set(),
    onStatus: (state, detail) => statuses.push({ state, detail }),
  });
  await new Promise(setImmediate);
  assert.equal(statuses.at(-1).state, "found");
  assert.equal(
    statuses.at(-1).detail,
    "No index GPIO configured on either mapper. Configuration changes take effect after reboot; this may not reflect the applied configuration.",
  );
  assert.deepEqual(reads, [
    ["axis0.commutation_mapper.config.use_index_gpio", "bool"],
    ["axis0.pos_vel_mapper.config.use_index_gpio", "bool"],
  ]);
  stop();
});

test("mapper read failures propagate and report index status unavailable", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const readEndpoint = async (name) => {
    if (name === "axis0.commutation_mapper.config.use_index_gpio") return true;
    if (name === "axis0.pos_vel_mapper.config.use_index_gpio") return false;
    throw new Error("counter read failed");
  };
  await assert.rejects(readConfiguredIndexCounters(readEndpoint), /counter read failed/);
  const statuses = [];
  const stop = startIndexPolling({
    service: "drive",
    readCount: () => readConfiguredIndexCounters(readEndpoint),
    controlLocks: new Set(),
    onStatus: (state, detail) => statuses.push({ state, detail }),
  });
  await new Promise(setImmediate);
  assert.equal(statuses.at(-1).state, "error");
  assert.match(statuses.at(-1).detail, /counter read failed/);
  stop();
});

test("pos-vel-only configuration reads only its own counter", async () => {
  const reads = [];
  const result = await readConfiguredIndexCounters(async (name, type) => {
    reads.push([name, type]);
    if (name === "axis0.commutation_mapper.config.use_index_gpio") return false;
    if (name === "axis0.pos_vel_mapper.config.use_index_gpio") return true;
    if (name === "axis0.pos_vel_mapper.n_index_events") return 2n;
    throw new Error(`Unexpected read: ${name}`);
  });
  assert.deepEqual(result, {
    required: true,
    counts: [{ mapper: "pos_vel_mapper", count: 2n }],
  });
  assert.deepEqual(reads, [
    ["axis0.commutation_mapper.config.use_index_gpio", "bool"],
    ["axis0.pos_vel_mapper.config.use_index_gpio", "bool"],
    ["axis0.pos_vel_mapper.n_index_events", "uint32"],
  ]);
});

test("invalid mapper configuration and counter values are rejected", async () => {
  for (const [invalidName, invalidValue] of [
    ["axis0.commutation_mapper.config.use_index_gpio", 1n],
    ["axis0.commutation_mapper.n_index_events", true],
    ["axis0.commutation_mapper.n_index_events", -1n],
    ["axis0.commutation_mapper.n_index_events", 4294967296n],
  ]) {
    await assert.rejects(readConfiguredIndexCounters(async (name) => {
      if (name === invalidName) return invalidValue;
      if (name === "axis0.commutation_mapper.config.use_index_gpio") return true;
      if (name === "axis0.pos_vel_mapper.config.use_index_gpio") return false;
      return 1n;
    }));
  }
});
