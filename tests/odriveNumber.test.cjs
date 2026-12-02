const assert = require("node:assert/strict");
const { test } = require("node:test");
const { formatStatusNumber } = require("../src/odriveNumber.ts");

test("rounds fixed-point status values to a maximum of four digits", () => {
  assert.equal(formatStatusNumber(123.456), "123.5");
  assert.equal(formatStatusNumber(1234.56), "1235");
  assert.equal(formatStatusNumber(1.23456), "1.235");
  assert.equal(formatStatusNumber(0.12345), "0.123");
  assert.equal(formatStatusNumber(-12.345), "-12.35");
});

test("uses compact scientific notation when fixed-point would exceed four digits", () => {
  for (const [value, expected] of [
    [9999.5, "1e+4"],
    [0.0009999, "1e-3"],
    [12345, "1.23e+4"],
    [0.0004, "4e-4"],
    [1e-308, "1e-308"],
  ]) {
    const formatted = formatStatusNumber(value);
    assert.equal(formatted, expected);
    assert.ok(formatted.replace(/\D/g, "").length <= 4);
  }
});

test("preserves missing and invalid status indicators", () => {
  assert.equal(formatStatusNumber(undefined), "--");
  assert.equal(formatStatusNumber(null), "--");
  assert.equal(formatStatusNumber("12"), "INVALID");
  assert.equal(formatStatusNumber(Number.NaN), "INVALID");
  assert.equal(formatStatusNumber(Number.POSITIVE_INFINITY), "INVALID");
});
