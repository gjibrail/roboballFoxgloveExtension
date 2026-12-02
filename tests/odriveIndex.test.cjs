const assert = require("node:assert/strict");
const { test } = require("node:test");
const { startIndexPolling } = require("../src/odriveIndex.ts");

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
