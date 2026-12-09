const assert = require("node:assert/strict");
const { test } = require("node:test");
const { formatLiveNumber } = require("../src/liveNumber.ts");
const { measurementUnitConversion } = require("../src/odriveNumber.ts");

test("live numbers roll precision with magnitude and carry rounded boundaries", () => {
  for (const [value, expected] of [
    [0, "0.00"], [-0, "0.00"], [0.01, "0.01"], [0.1234, "0.12"],
    [0.9999, "1.00"], [1, "1.00"], [1.234, "1.23"], [9.994, "9.99"],
    [9.999, "10.0"], [12.345, "12.3"], [99.94, "99.9"], [99.96, "100"],
    [100.49, "100"], [999.49, "999"],
  ]) {
    assert.equal(formatLiveNumber(value), expected);
    if (value > 0) assert.equal(formatLiveNumber(-value), `-${expected}`);
    assert.match(expected, /^(?:\d\.\d{2}|\d{2}\.\d|\d{3})$/);
  }
});

test("live numbers flag nonzero underflow and rounded overflow without losing invalid states", () => {
  for (const value of [Number.MIN_VALUE, 0.0004, 0.009999]) {
    assert.equal(formatLiveNumber(value), "UND");
    assert.equal(formatLiveNumber(-value), "UND");
  }
  for (const value of [999.5, 1000, Number.MAX_VALUE]) {
    assert.equal(formatLiveNumber(value), "OVR");
    assert.equal(formatLiveNumber(-value), "OVR");
  }
  assert.equal(formatLiveNumber(0.01), "0.01");
  assert.equal(formatLiveNumber(999.49), "999");
  for (const value of [undefined, null]) assert.equal(formatLiveNumber(value), "--");
  for (const value of ["12", NaN, Infinity, -Infinity]) {
    assert.equal(formatLiveNumber(value), "INVALID");
  }
});

test("display-unit conversions precede the common live-number format", () => {
  for (const [value, unit, expected] of [
    [1.2, "rps", "1.20"], [1.2, "rpm", "72.0"],
    [1, "rev", "1.00"], [1, "rad", "6.28"], [1, "deg", "360"],
    [0.0001, "deg", "0.04"], [42, "rad", "264"], [42, "deg", "OVR"],
    [0, "\u00b0C", "0.00"], [0, "\u00b0F", "32.0"],
    [100, "\u00b0F", "212"], [-40, "\u00b0F", "-40.0"],
    [538, "\u00b0F", "OVR"],
  ]) {
    const { scale, offset } = measurementUnitConversion(unit);
    assert.equal(formatLiveNumber(value * scale + offset), expected);
  }
});
