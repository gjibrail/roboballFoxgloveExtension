const assert = require("node:assert/strict");
const { test } = require("node:test");
const { savedMFDRanges, mfdRangeError, mfdRoundedRange } = require("../src/mfdRanges.ts");

test("missing and partial saved ranges retain independent defaults and custom values", () => {
  const ranges = savedMFDRanges({ cpuTemp: { min: -10, max: 50 }, gear: { max: 7 } });
  assert.deepEqual(ranges.cpuTemp, { min: -10, max: 50 });
  assert.deepEqual(ranges.gear, { min: 0, max: 7 });
  assert.deepEqual(ranges.speed, { min: 0, max: 30 });
  assert.deepEqual(ranges.temp, { min: -20, max: 50 });
  assert.equal(savedMFDRanges(undefined).gear.max, 9);
});

test("invalid or overflowing bounds remain identifiable for correction", () => {
  const ranges = savedMFDRanges({ speed: { min: 20, max: 10 } });
  assert.ok(mfdRangeError(ranges.speed));
  assert.ok(mfdRangeError({ min: -Number.MAX_VALUE, max: Number.MAX_VALUE }));
  assert.equal(mfdRangeError({ min: -10, max: 10 }), undefined);
});

test("alternative unit ranges round outward without collapsing small or invalid ranges", () => {
  assert.deepEqual(mfdRoundedRange({ min: -4, max: 122 }, 5), { min: -5, max: 125 });
  assert.deepEqual(mfdRoundedRange({ min: 0, max: 13.4112 }, 5), { min: 0, max: 15 });
  assert.deepEqual(mfdRoundedRange({ min: -Math.PI / 2, max: 3 * Math.PI / 4 }, 0.1), { min: -1.6, max: 2.4 });
  assert.deepEqual(mfdRoundedRange({ min: 0.011, max: 0.019 }, 5), { min: 0.01, max: 0.02 });
  assert.deepEqual(mfdRoundedRange({ min: -0.3, max: 0.3 }, 0.1), { min: -0.3, max: 0.3 });
  assert.deepEqual(mfdRoundedRange({ min: 10, max: 5 }, 5), { min: 10, max: 5 });
});
