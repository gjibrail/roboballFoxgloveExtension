const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  formatStatusNumber,
  formatVelocityNumber,
  formatMeasurementNumber,
  measurementUnitConversion,
} = require("../src/odriveNumber.ts");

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

test("keeps fixed precision and trailing zeros for measurement readouts", () => {
  for (const [value, expected] of [
    [0, "0.00"],
    [2, "2.00"],
    [2.1, "2.10"],
    [2.125, "2.13"],
    [-2.1, "-2.10"],
  ]) {
    assert.equal(formatStatusNumber(value, 2), expected);
  }
  assert.equal(formatStatusNumber(25, 1), "25.0");
  assert.equal(formatStatusNumber(25.16, 1), "25.2");
  assert.equal(formatStatusNumber(undefined, 2), "--");
  assert.equal(formatStatusNumber(NaN, 1), "INVALID");
});

test("retains compact scientific fallback without exceeding the digit budget", () => {
  for (const [value, expected] of [
    [100, "1.00e+2"],
    [0.0004, "4.00e-4"],
    [-0.001, "-1.00e-3"],
    [9.99e99, "1e+100"],
  ]) {
    const formatted = formatStatusNumber(value, 2);
    assert.equal(formatted, expected);
    assert.ok(formatted.replace(/\D/g, "").length <= 4);
  }
});

test("rounds small rps values to zero at two decimals without negative zero", () => {
  for (const [value, expected] of [
    [0.0004, "0.00"],
    [-0.0049, "0.00"],
    [-0, "0.00"],
    [0.005, "0.01"],
    [-0.005, "-0.01"],
    [1.2, "1.20"],
  ]) {
    assert.equal(formatVelocityNumber(value, "rps"), expected);
  }
  assert.equal(formatStatusNumber(0.0004, 2), "4.00e-4");
});

test("uses integer rpm up to four digits and scientific notation only for overflow", () => {
  for (const [value, expected] of [
    [0.49, "0"],
    [-0.49, "0"],
    [0.5, "1"],
    [-0.5, "-1"],
    [59.6, "60"],
    [9999.49, "9999"],
    [-9999.49, "-9999"],
    [9999.5, "1e+4"],
    [-9999.5, "-1e+4"],
    [12345, "1.23e+4"],
  ]) {
    const formatted = formatVelocityNumber(value, "rpm");
    assert.equal(formatted, expected);
    assert.ok(formatted.replace(/\D/g, "").length <= 4);
    if (!formatted.includes("e")) {
      assert.match(formatted, /^-?\d{1,4}$/);
    }
  }
  for (const unit of ["rps", "rpm"]) {
    assert.equal(formatVelocityNumber(undefined, unit), "--");
    assert.equal(formatVelocityNumber(null, unit), "--");
    assert.equal(formatVelocityNumber("1", unit), "INVALID");
    assert.equal(formatVelocityNumber(NaN, unit), "INVALID");
    assert.equal(formatVelocityNumber(Infinity, unit), "INVALID");
  }
});

test("formats converted positions with two decimals in rev/rad and integers in deg", () => {
  for (const [revolutions, unit, expected] of [
    [1, "rev", "1.00"],
    [1, "rad", "6.28"],
    [-1, "rad", "-6.28"],
    [1, "deg", "360"],
    [-1, "deg", "-360"],
    [0.0001, "deg", "0"],
    [0.501, "deg", "180"],
    [42, "rad", "2.64e+2"],
    [42, "deg", "1.51e+4"],
  ]) {
    const { scale, offset } = measurementUnitConversion(unit);
    const result = formatMeasurementNumber(revolutions * scale + offset, unit);
    assert.equal(result, expected);
    assert.ok(result.replace(/\D/g, "").length <= 4);
  }
});

test("converts Celsius to Fahrenheit with the same one-decimal four-digit rules", () => {
  for (const [celsius, unit, expected] of [
    [0, "\u00b0C", "0.0"],
    [0, "\u00b0F", "32.0"],
    [100, "\u00b0F", "212.0"],
    [-40, "\u00b0F", "-40.0"],
    [37, "\u00b0F", "98.6"],
    [538, "\u00b0F", "1.00e+3"],
  ]) {
    const { scale, offset } = measurementUnitConversion(unit);
    const result = formatMeasurementNumber(celsius * scale + offset, unit);
    assert.equal(result, expected);
    assert.ok(result.replace(/\D/g, "").length <= 4);
  }
  for (const unit of ["rev", "rad", "deg", "\u00b0C", "\u00b0F"]) {
    assert.equal(formatMeasurementNumber(undefined, unit), "--");
    assert.equal(formatMeasurementNumber("0", unit), "INVALID");
    assert.equal(formatMeasurementNumber(Infinity, unit), "INVALID");
  }
});
