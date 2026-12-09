const assert = require("node:assert/strict");
const fs = require("node:fs");
const { test } = require("node:test");
const typescript = require("typescript");
const React = require("react");

const dispatcher = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
dispatcher.current = { useState: (initial) => [initial, () => {}] };

const originalTsx = require.extensions[".tsx"];
const originalTs = require.extensions[".ts"];
require.extensions[".tsx"] = (module, filename) =>
  module._compile(
    typescript.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: typescript.ModuleKind.CommonJS,
        jsx: typescript.JsxEmit.ReactJSX,
      },
    }).outputText,
    filename,
  );
require.extensions[".ts"] = require.extensions[".tsx"];
const { MFDGauges, MFDVerticalGauges } = require("../src/MFDGauges.tsx");
require.extensions[".tsx"] = originalTsx;
require.extensions[".ts"] = originalTs;

const keys = ["cpuTemp", "gear", "temp", "angle", "speed", "pressure", "voltage", "current"];
const values = () => ({
  ...Object.fromEntries(keys.map((key) => [key, { value: undefined, min: 0, max: 10, unit: "" }])),
  angle: { value: undefined, min: -90, max: 135, unit: "" },
});
const render = (data) => {
  const root = MFDGauges({
    values: data,
    fontFamily: "test font",
    numberFontFamily: "numeric font",
    fontSize: 16,
  });
  return root.props.children.map((element) => element.type(element.props));
};
const nodes = (node) => {
  if (Array.isArray(node)) return node.flatMap(nodes);
  if (!node || typeof node !== "object") return [];
  return [node, ...nodes(node.props?.children)];
};
const elements = (gauge, type) => nodes(gauge).filter((node) => node.type === type);

test("six gauges put right-aligned units above the readout box even without data", () => {
  const data = values();
  data.temp.unit = "°C";
  data.angle.unit = "deg";
  data.speed.unit = "mph";
  data.pressure.unit = "psi";
  data.voltage.unit = "V";
  data.current.unit = "A";
  const gauges = render(data);
  assert.equal(gauges.length, 6);
  const labels = ["SPEED", "STEER φ", "TEMP", "PRESSURE", "VOLTAGE", "CURRENT"];
  const units = ["mph", "deg", "°C", "psi", "V", "A"];
  for (const [index, gauge] of gauges.entries()) {
    assert.match(gauge.props["aria-label"], /NO DATA/);
    assert.equal(elements(gauge, "line").length, 6);
    const text = elements(gauge, "text");
    const title = text.find((element) => element.props.children === labels[index]);
    assert.equal(title.props.fontSize, 16);
    assert.ok(title.props.y < 28);
    const readout = text.find((element) => element.props["data-mfd-readout"] !== undefined);
    const unit = text.find((element) => element.props["data-mfd-unit"] !== undefined);
    const box = elements(gauge, "path").find((element) => element.props["data-mfd-box"] !== undefined);
    assert.equal(readout.props.children, "NO DATA");
    assert.equal(unit?.props.children, units[index]);
    if (unit) {
      assert.equal(unit.props.fill, "#a8c3c6");
      assert.equal(unit.props.textAnchor, "end");
      assert.ok(unit.props.y < 47);
      assert.ok(unit.props.x <= 131.5);
    }
    assert.ok(box);
    assert.ok(text.some((element) => element.props.children === (index === 1 ? "-90" : "0")));
    assert.ok(text.some((element) => element.props.children === (index === 1 ? "135" : "10")));
  }
});

test("numeric readings draw a filled-sector needle within the supplied scale", () => {
  const data = values();
  data.temp = { value: 5, min: 0, max: 10, unit: "°C" };
  const gauges = render(data);
  const needle = elements(gauges[2], "line").find((line) => line.props["data-mfd-needle"] !== undefined).props;
  assert.ok(needle.x2 < needle.x1 && needle.y2 > needle.y1);
  assert.equal(elements(gauges[2], "path").length, 3);
  assert.match(gauges[2].props["aria-label"], /TEMP: 5\.00 °C, range 0 to 10/);
  const pivot = elements(gauges[2], "circle")[0].props;
  assert.equal(pivot.cx, needle.x1);
  assert.equal(pivot.cy, needle.y1);
  assert.equal(Number(pivot.r) * 2, Number(needle.strokeWidth));
});

test("readout starts at the dial center and endpoint labels are outside the ring", () => {
  const data = values();
  data.temp.value = 0;
  const gauge = render(data)[2];
  const needle = elements(gauge, "line").find((line) => line.props["data-mfd-needle"] !== undefined).props;
  const box = elements(gauge, "path").find((node) => node.props["data-mfd-box"] !== undefined).props;
  assert.ok(box.d.startsWith(`M ${needle.x1} ${needle.y1} V `));
  assert.ok(box.d.endsWith(`127.5 ${needle.y1} Z`));
  assert.equal(box.strokeWidth, needle.strokeWidth);
  const text = elements(gauge, "text");
  const minimum = text.find((element) => element.props.children === "0").props;
  const maximum = text.find((element) => element.props.children === "10").props;
  assert.ok(minimum.x > needle.x1 + 49);
  assert.equal(minimum.textAnchor, "start");
  assert.ok(maximum.x < needle.x1 - 49 / Math.sqrt(2));
  assert.ok(maximum.y < needle.y1 - 49 / Math.sqrt(2));
  assert.equal(maximum.textAnchor, "end");
});

test("circular ticks stay inside the gauge ring", () => {
  for (const gauge of render(values())) {
    const ring = elements(gauge, "path").find((node) => node.props["data-mfd-ring"] !== undefined).props;
    const [x, y] = ring.d.split(" ").slice(-2).map(Number);
    const angle = Math.atan2(y - 74, x - 72) + 2 * Math.PI;
    assert.ok(angle > 1.25 * Math.PI && angle < 1.25 * Math.PI + 0.03);
    for (const { props } of elements(gauge, "line")) {
      for (const [x, y] of [[props.x1, props.y1], [props.x2, props.y2]]) {
        assert.ok(Math.hypot(x - 72, y - 74) <= 48.000001);
      }
    }
  }
});

test("temperature units are separate controls and bar minimum has no tick", () => {
  const data = values();
  data.temp.unit = data.cpuTemp.unit = "°C";
  let unitClicks = 0;
  const toggle = () => unitClicks++;
  const circular = MFDGauges({ values: data, fontFamily: "test", numberFontFamily: "test", fontSize: 16, onToggleTemperature: toggle });
  const tempElement = circular.props.children[2];
  const temp = tempElement.type(tempElement.props);
  const vertical = MFDVerticalGauges({ values: data, fontFamily: "test", numberFontFamily: "test", fontSize: 16, onToggleTemperature: toggle });
  const cpu = vertical.props.children[0].type(vertical.props.children[0].props);
  for (const gauge of [temp, cpu]) {
    const buttons = elements(gauge, "button");
    assert.equal(buttons.length, 2);
    assert.equal(elements(buttons[0], "button").length, 1);
    assert.match(buttons[1].props["aria-label"], /Switch temperature units/);
    buttons[1].props.onClick();
  }
  assert.equal(unitClicks, 2);
  const ticks = elements(cpu, "line");
  assert.equal(ticks.length, 4);
  assert.ok(ticks.every(({ props }) => props.y1 > 40 && props.y1 < 160 && Number(props.x1) === 37.5 && Number(props.x2) === 41.5));
  const minimum = elements(cpu, "text").find(({ props }) => props.children === "0").props;
  const unit = elements(cpu, "text").find(({ props }) => props["data-mfd-vertical-unit"] !== undefined).props;
  assert.equal(minimum.y, unit.y);
  assert.equal(Number(minimum.x) - 37.5, 62.5 - Number(unit.x));
  assert.ok(37.5 - Number(minimum.x) > 2.5);
});

test("bar markers disappear near the unit and at or below minimum; gear marks each interior integer", () => {
  const data = values();
  data.cpuTemp = { value: 0, min: 0, max: 10, unit: "°C" };
  data.gear = { value: 0, min: 0, max: 9, unit: "" };
  const row = () => MFDVerticalGauges({ values: data, fontFamily: "test", numberFontFamily: "test", fontSize: 16 }).props.children.map((element) => element.type(element.props));
  const marker = (node) => elements(node, "path").find((element) => element.props["data-mfd-vertical-marker"] !== undefined);
  let [cpu, gear] = row();
  assert.equal(marker(cpu), undefined);
  assert.equal(marker(gear), undefined);
  const ticks = elements(gear, "line");
  assert.equal(ticks.length, 8);
  ticks.forEach((tick, index) => assert.ok(Math.abs(tick.props.y1 - (160 - (index + 1) * 120 / 9)) < 1e-10));
  data.cpuTemp.value = 1;
  data.gear.value = -1;
  [cpu, gear] = row();
  assert.match(marker(cpu).props.d, /^M66\.5 /);
  assert.equal(marker(gear), undefined);
  data.cpuTemp.value = 5;
  data.gear.value = 1;
  [cpu, gear] = row();
  assert.ok(marker(cpu));
  assert.ok(marker(gear));
  data.gear.min = 2;
  data.gear.max = 6;
  assert.equal(elements(row()[1], "line").length, 3);
});

test("angle title, pressure readout, and speed unit are separate accessible controls", () => {
  const data = values();
  data.speed.unit = "mph";
  const modes = [];
  let speedClicks = 0;
  const root = MFDGauges({
    values: data, fontFamily: "test", numberFontFamily: "test", fontSize: 16,
    angleMode: "drive", pressureMode: "true",
    onToggleGaugeMode: (key) => modes.push(key),
    onToggleSpeed: () => speedClicks++,
  });
  const rendered = root.props.children.map((element) => element.type(element.props));
  assert.ok(elements(rendered[1], "text").some((node) => node.props.children === "DRIVE θ"));
  assert.ok(elements(rendered[3], "text").some((node) => node.props.children === "PRESSURE"));
  assert.ok(elements(rendered[3], "text").some((node) => node.props.children === "TRUE" && node.props.fill === "#00ffff"));
  assert.equal(elements(rendered[3], "button").some((node) => node.props["data-mfd-control"] === "title"), false);
  for (const [index, control] of [[0, "unit"], [1, "title"], [3, "box"]]) {
    const buttons = elements(rendered[index], "button");
    const action = buttons.find((node) => node.props["data-mfd-control"] === control);
    assert.ok(action);
    assert.equal(elements(buttons[0], "button").length, 1);
    action.props.onClick();
  }
  assert.equal(speedClicks, 1);
  assert.deepEqual(modes, ["angle", "pressure"]);
});

test("gauge titles do not stretch when selecting true pressure", () => {
  for (const pressureMode of ["pressure", "true"]) {
    const root = MFDGauges({
      values: values(), fontFamily: "test", numberFontFamily: "test", fontSize: 26, pressureMode,
    });
    const titles = root.props.children.map((element) =>
      elements(element.type(element.props), "text").find((text) => text.props["data-mfd-title"] !== undefined),
    );
    assert.ok(titles.every((title) => title.props.fontSize === 18));
    assert.ok(titles.every((title) => title.props.textLength === undefined && title.props.lengthAdjust === undefined));
  }
});

test("pressure readout switches per slot to normalized values without an extra needle", () => {
  const data = values();
  const raw = { value: 2, min: 0, max: 10, unit: "psi" };
  const normalized = { value: 6, min: 0, max: 10, unit: "psi" };
  const slotValues = { pressure: raw, truePressure: normalized };
  let slot = "pressure";
  const draw = () => {
    const root = MFDGauges({
      values: data, fontFamily: "test", numberFontFamily: "test", fontSize: 16,
      slots: [slot], slotValues,
      onToggleGaugeMode: (key, index) => {
        assert.equal(key, "pressure");
        assert.equal(index, 0);
        slot = slot === "pressure" ? "truePressure" : "pressure";
      },
    });
    return root.props.children[0].type(root.props.children[0].props);
  };
  const readout = (gauge) => elements(gauge, "text").find((text) => text.props["data-mfd-readout"] !== undefined);
  let gauge = draw();
  assert.equal(readout(gauge).props.children, "2.00");
  assert.equal(elements(gauge, "text").some((text) => text.props["data-mfd-true-label"] !== undefined), false);
  const measuredNeedle = elements(gauge, "line").find((line) => line.props["data-mfd-needle"] !== undefined).props;
  elements(gauge, "button").find((button) => button.props["data-mfd-control"] === "box").props.onClick();
  gauge = draw();
  assert.equal(readout(gauge).props.children, "6.00");
  assert.equal(readout(gauge).props.fill, "#fff");
  assert.equal(elements(gauge, "text").find((text) => text.props["data-mfd-true-label"] !== undefined).props.fill, "#00ffff");
  const trueNeedle = elements(gauge, "line").find((line) => line.props["data-mfd-needle"] !== undefined).props;
  assert.notEqual(trueNeedle.x2, measuredNeedle.x2);
  assert.equal(elements(gauge, "line").filter((line) => line.props["data-mfd-needle"] !== undefined || line.props["data-mfd-command-needle"] !== undefined).length, 1);
  slotValues.truePressure = { ...normalized, value: undefined, status: "invalid" };
  assert.equal(readout(draw()).props.children, "INVALID");
});

test("measured and command needles are drawn above the readout box and number", () => {
  const data = values();
  data.angle = { value: 130, commandValue: 110, min: -90, max: 135, unit: "deg" };
  dispatcher.current = { useState: () => [[1], () => {}] };
  const gauge = render(data)[1];
  const all = nodes(elements(gauge, "svg")[0]);
  const box = all.findIndex((node) => node.props["data-mfd-box"] !== undefined);
  const number = all.findIndex((node) => node.props["data-mfd-readout"] !== undefined);
  const needle = all.findIndex((node) => node.props["data-mfd-needle"] !== undefined);
  const command = all.findIndex((node) => node.props["data-mfd-command-needle"] !== undefined);
  const pivot = all.findIndex((node) => node.type === "circle");
  assert.ok(needle > box && needle > number);
  assert.ok(command > box && command > number);
  assert.ok(command < needle && needle < pivot);
  assert.equal(all[needle].props.strokeWidth, all[box].props.strokeWidth);
  assert.equal(all[command].props.strokeWidth, all[box].props.strokeWidth);
  assert.equal(all[pivot].props.fill, "#ffffff");
  dispatcher.current = { useState: (initial) => [initial, () => {}] };
});

test("focused circular gauges reserve fixed endpoint space only in split view", () => {
  const data = values();
  for (const [focused, compactFocused, expected] of [
    [0, true, "-28 0 200 150"],
    [0, false, "0 0 144 150"],
    [undefined, true, "0 0 144 150"],
  ]) {
    const root = MFDGauges({
      values: data, fontFamily: "test", numberFontFamily: "test", fontSize: 16,
      focused, compactFocused,
    });
    const gauge = root.props.children[0].type(root.props.children[0].props);
    assert.equal(elements(gauge, "svg")[0].props.viewBox, expected);
  }
});

test("focused dial centers its artwork and bottom-justifies status labels", () => {
  const saved = { ResizeObserver: global.ResizeObserver, DOMPoint: global.DOMPoint, document: global.document };
  let artworkWidth = 144;
  let hasZero = false;
  const svg = {
    viewBox: "0 0 144 150",
    setAttribute(name, value) { if (name === "viewBox") this.viewBox = value; },
    getBBox: () => ({ x: -artworkWidth, y: 0, width: 2 * artworkWidth, height: 150 }),
    getScreenCTM: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    querySelector: (selector) => selector === "[data-mfd-vertical-title], [data-mfd-title]"
      ? { getBoundingClientRect: () => ({ top: 10 }) }
      : selector === "[data-mfd-zero]" && hasZero
        ? { getBoundingClientRect: () => ({ bottom: 140 }) }
        : null,
    appendChild() {},
  };
  const section = {
    offsetWidth: 400, offsetHeight: 300,
    getBoundingClientRect: () => ({ left: 0, right: 400, top: 0, bottom: 300, width: 400, height: 300 }),
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const labels = [1, 2].map((descent) => ({
    y: 41,
    setAttribute(name, value) { if (name === "y") this.y = Number(value); },
    getBBox() { return { y: this.y - 6, height: 6 + descent }; },
  }));
  const container = {
    clientWidth: 400, clientHeight: 300, parentElement: section, style: {},
    querySelectorAll: (selector) => selector === "svg"
      ? [svg]
      : selector === "[data-mfd-command-label], [data-mfd-true-label]"
        ? labels
        : [],
  };
  try {
    global.DOMPoint = class {
      constructor(x, y) { this.x = x; this.y = y; }
      matrixTransform(m) { return { x: m.a * this.x + m.c * this.y + m.e, y: m.b * this.x + m.d * this.y + m.f }; }
    };
    global.ResizeObserver = class { observe() {} disconnect() {} };
    global.document = { createElementNS: () => ({ setAttribute() {}, remove() {} }) };
    dispatcher.current = {
      useState: (initial) => [initial, () => {}],
      useRef: () => ({ current: container }),
      useLayoutEffect: (effect) => effect(),
    };
    const root = MFDGauges({ values: values(), fontFamily: "test", numberFontFamily: "test", fontSize: 16, focused: 0 });
    root.type(root.props);
    assert.equal(container.style.transform, "translate(128px, 83.5px)");
    assert.deepEqual(labels.map((label) => label.y), [44, 43]);
    artworkWidth = 250;
    root.type(root.props);
    assert.equal(container.style.transform, "translate(128px, 83.5px)");
    assert.deepEqual(labels.map((label) => label.y), [44, 43]);
    hasZero = true;
    root.type(root.props);
    assert.equal(container.style.transform, "translate(128px, 75px)");
    assert.equal(svg.viewBox, "0 0 144 150");
  } finally {
    global.ResizeObserver = saved.ResizeObserver;
    global.DOMPoint = saved.DOMPoint;
    global.document = saved.document;
    dispatcher.current = { useState: (initial) => [initial, () => {}] };
  }
});

test("custom tick counts distribute across circular and CPU gauges without affecting gear", () => {
  const data = values();
  data.speed.tickCount = 3;
  data.angle.tickCount = 2;
  data.pressure.tickCount = 40;
  data.cpuTemp.tickCount = 2;
  data.gear.tickCount = 2;
  data.gear.max = 9;
  const gauges = render(data);
  assert.deepEqual([0, 1, 3].map((index) => elements(gauges[index], "line").length), [3, 2, 40]);
  const ticks = elements(gauges[0], "line");
  assert.ok(Math.abs(ticks[1].props.x2 - (72 + 48 * Math.cos(Math.PI * 0.625))) < 1e-8);
  const row = () => MFDVerticalGauges({ values: data, fontFamily: "test", numberFontFamily: "test", fontSize: 16 })
    .props.children.map((element) => element.type(element.props));
  assert.deepEqual(elements(row()[0], "line").map((tick) => tick.props.y1), [80, 120]);
  assert.equal(elements(row()[1], "line").length, 8);
  data.cpuTemp.tickCount = 0;
  assert.equal(elements(row()[0], "line").length, 0);
  data.speed.tickCount = Infinity;
  assert.equal(elements(render(data)[0], "line").length, 6);
});

test("continuous gauges share rolling precision and the numeric font", () => {
  const data = values();
  for (const key of keys) data[key].value = 1.234;
  data.gear.value = 1;
  const gauges = render(data);
  const expected = ["1.23", "1.23", "1.23", "1.23", "1.23", "1.23"];
  for (const [index, gauge] of gauges.entries()) {
    const number = elements(gauge, "text").find((text) => text.props["data-mfd-readout"] !== undefined);
    assert.equal(number.props.children, expected[index]);
    assert.equal(number.props.fontFamily, "numeric font");
    const endpoint = elements(gauge, "text").find((text) => text.props["data-mfd-endpoint"]);
    assert.equal(endpoint.props.fontFamily, "numeric font");
  }
});

test("signed three-digit endpoint labels are not squeezed", () => {
  const data = values();
  data.temp = { value: -500, min: -999.9, max: -100.1, unit: "°C" };
  data.cpuTemp = { value: -500, min: -999.9, max: -100.1, unit: "°C" };
  const circular = render(data)[2];
  const verticalElement = MFDVerticalGauges({
    values: data, fontFamily: "test", numberFontFamily: "numeric font", fontSize: 16,
  }).props.children[0];
  const vertical = verticalElement.type(verticalElement.props);
  for (const [gauge, attribute] of [[circular, "data-mfd-endpoint"], [vertical, "data-mfd-vertical-endpoint"]]) {
    const endpoints = elements(gauge, "text").filter((text) => text.props[attribute] !== undefined);
    assert.deepEqual(endpoints.map((text) => text.props.children).sort(), ["-100.1", "-999.9"]);
    assert.ok(endpoints.every((text) => text.props.textLength === undefined && text.props.lengthAdjust === undefined));
  }
});

test("invalid ranges are explicit", () => {
  const data = values();
  data.temp = { value: 5, min: 10, max: 0, unit: "°C" };
  const gauges = render(data);
  assert.match(gauges[2].props["aria-label"], /INVALID RANGE/);
  assert.equal(elements(gauges[2], "text").find((text) => text.props["data-mfd-readout"] !== undefined).props.children, "INVALID RANGE");
});

test("below-range gauges retain their readings without below-range indications", () => {
  const data = values();
  for (const key of keys) data[key] = { value: -1, min: 0, max: 10, unit: "" };
  data.angle = { value: -91, min: -90, max: 135, unit: "deg" };
  const circular = render(data);
  const vertical = MFDVerticalGauges({ values: data, fontFamily: "test", numberFontFamily: "test", fontSize: 16 })
    .props.children.map((element) => element.type(element.props));
  for (const gauge of [...circular, ...vertical]) {
    assert.doesNotMatch(gauge.props["aria-label"], /BELOW RANGE/);
    assert.ok(!elements(gauge, "text").some((text) => text.props.children === "BELOW RANGE"));
    const reading = elements(gauge, "text").find((text) =>
      text.props["data-mfd-readout"] !== undefined || text.props["data-mfd-vertical-readout"] !== undefined);
    assert.ok(reading.props.children.startsWith("-"));
  }
  assert.match(circular[1].props["aria-label"], /WARNING/);
  assert.equal(elements(circular[1], "text").find((text) => text.props["data-mfd-readout"] !== undefined).props.fill, "#ffbf00");
});

test("above-range values color the sector and number yellow without visible warning text", () => {
  const data = values();
  data.temp.status = "invalid";
  data.speed = { value: 11, min: 0, max: 10, unit: "mph" };
  data.pressure = { value: -1, min: 0, max: 10, unit: "psi" };
  const gauges = render(data);
  assert.match(gauges[2].props["aria-label"], /INVALID/);
  assert.equal(elements(gauges[2], "line").length, 6);
  assert.match(gauges[0].props["aria-label"], /ABOVE RANGE/);
  assert.equal(elements(gauges[0], "path")[0].props.fill, "#ffbf00");
  assert.equal(elements(gauges[0], "text").find((text) => text.props["data-mfd-readout"] !== undefined).props.fill, "#ffbf00");
  assert.equal(elements(gauges[0], "text").find((text) => text.props["data-mfd-unit"] !== undefined).props.fill, "#a8c3c6");
  assert.ok(!elements(gauges[0], "text").some((text) => text.props.children === "ABOVE RANGE"));
  assert.doesNotMatch(gauges[3].props["aria-label"], /BELOW RANGE/);
  data.temp = { value: 10.01, displayValue: 10, min: 0, max: 10, unit: "°C" };
  const temperature = render(data)[2];
  assert.match(temperature.props["aria-label"], /ABOVE RANGE/);
  const readout = elements(temperature, "text").find((text) => text.props["data-mfd-readout"] !== undefined);
  assert.equal(readout.props.children, "10.0");
  assert.equal(readout.props.fill, "#ffbf00");
});

test("angle needle uses signed physical degrees and warns from plus or minus 75", () => {
  const data = values();
  for (const [value, expectedX, expectedY, warning] of [
    [-100, 119, 74, true], [-90, 119, 74, true], [-75, undefined, undefined, true],
    [-74.9, undefined, undefined, false], [0, 72, 121, false],
    [45, 72 - 47 / Math.sqrt(2), 74 + 47 / Math.sqrt(2), false],
    [74.9, undefined, undefined, false], [75, undefined, undefined, true],
    [135, 72 - 47 / Math.sqrt(2), 74 - 47 / Math.sqrt(2), true],
    [140, 72 - 47 / Math.sqrt(2), 74 - 47 / Math.sqrt(2), true],
  ]) {
    data.angle = { value, min: -90, max: 135, unit: "deg" };
    const gauge = render(data)[1];
    const needle = elements(gauge, "line").find((line) => line.props["data-mfd-needle"] !== undefined).props;
    assert.equal(needle.strokeLinecap, "round");
    assert.ok(Math.abs(Math.hypot(needle.x2 - needle.x1, needle.y2 - needle.y1) + needle.strokeWidth / 2 - 48) < 1e-8);
    if (expectedX !== undefined) {
      assert.ok(Math.abs(needle.x2 - expectedX) < 1e-8);
      assert.ok(Math.abs(needle.y2 - expectedY) < 1e-8);
    }
    const readout = elements(gauge, "text").find((node) => node.props["data-mfd-readout"] !== undefined);
    assert.equal(readout.props.children, value.toFixed(Math.abs(value) >= 100 ? 0 : value === 0 ? 2 : 1));
    assert.equal(readout.props.fill, warning ? "#ffbf00" : "#fff");
    const sector = elements(gauge, "path").find((node) => node.props.fill === "#ffbf00" || node.props.fill === "#6d7376");
    if (value === 0) assert.equal(sector, undefined);
    else assert.equal(sector.props.fill, warning ? "#ffbf00" : "#6d7376");
  }
});

test("measured mode has no visible command marker", () => {
  const data = values();
  for (const command of [-100, -90, 0, 135, 200]) {
    data.angle.commandValue = command;
    const gauge = render(data)[1];
    assert.equal(nodes(elements(gauge, "svg")[0]).some((node) =>
      node.props.stroke === "#ff00ff" || node.props.fill === "#ff00ff"), false);
    assert.match(gauge.props["aria-label"], /command/);
  }
});

test("angle readout toggles independently to command and reports missing command data", () => {
  const data = values();
  data.angle = { value: 12, commandValue: -30, min: -90, max: 135, unit: "deg" };
  let state = [];
  dispatcher.current = { useState: () => [state, (update) => { state = update(state); }] };
  const renderAngle = () => {
    const root = MFDGauges({ values: data, fontFamily: "test", numberFontFamily: "test", fontSize: 16 });
    return root.props.children[1].type(root.props.children[1].props);
  };
  let gauge = renderAngle();
  const toggle = elements(gauge, "button").find((button) => button.props["data-mfd-control"] === "box");
  assert.match(toggle.props["aria-label"], /Switch to command/);
  toggle.props.onClick();
  gauge = renderAngle();
  const readout = elements(gauge, "text").find((text) => text.props["data-mfd-readout"] !== undefined);
  assert.equal(readout.props.children, "-30.0");
  assert.equal(readout.props.fill, "#ff00ff");
  assert.equal(elements(gauge, "line").filter((line) => line.props["data-mfd-command-needle"] !== undefined).length, 1);
  assert.equal(elements(gauge, "path").filter((path) => path.props["data-mfd-command-difference"] !== undefined).length, 1);
  assert.equal(elements(gauge, "circle")[0].props.fill, "#ffffff");
  const commandLabel = elements(gauge, "text").find((text) => text.props["data-mfd-command-label"] !== undefined);
  assert.equal(commandLabel.props.children, "CMD");
  assert.equal(commandLabel.props.fill, "#ff00ff");
  data.angle.commandValue = undefined;
  data.angle.commandStatus = "invalid";
  gauge = renderAngle();
  assert.equal(elements(gauge, "text").find((text) => text.props["data-mfd-readout"] !== undefined).props.children, "INVALID");
  assert.equal(elements(gauge, "line").some((line) => line.props["data-mfd-command-needle"] !== undefined), false);
  assert.equal(elements(gauge, "path").some((path) => path.props["data-mfd-command-difference"] !== undefined), false);
  assert.equal(elements(gauge, "circle")[0].props.fill, "#ffffff");
  elements(gauge, "button").find((button) => button.props["data-mfd-control"] === "box").props.onClick();
  assert.match(renderAngle().props["aria-label"], /12\.0/);
  assert.equal(elements(renderAngle(), "text").some((text) => text.props["data-mfd-command-label"] !== undefined), false);
  dispatcher.current = { useState: (initial) => [initial, () => {}] };
});

test("command tracking sector uses the signed clamped angular difference", () => {
  const data = values();
  dispatcher.current = { useState: () => [[1], () => {}] };
  for (const [actual, command, flags] of [
    [-45, 45, "0 0 1"], [45, -45, "0 0 0"],
    [-100, 140, "0 1 1"], [140, -100, "0 1 0"],
    [0, 0, undefined], [-100, -90, undefined],
  ]) {
    data.angle = { value: actual, commandValue: command, min: -90, max: 135, unit: "deg" };
    const gauge = render(data)[1];
    const marker = elements(gauge, "line").find((line) => line.props["data-mfd-command-needle"] !== undefined);
    assert.equal(marker.props.stroke, "#ff00ff");
    assert.equal(marker.props.strokeLinecap, "round");
    assert.ok(Math.abs(Math.hypot(marker.props.x2 - marker.props.x1, marker.props.y2 - marker.props.y1) + marker.props.strokeWidth / 2 - 48) < 1e-8);
    const sector = elements(gauge, "path").find((path) => path.props["data-mfd-command-difference"] !== undefined);
    if (flags === undefined) assert.equal(sector, undefined);
    else {
      assert.equal(sector.props.fill, "#c000c0");
      assert.equal(sector.props.fillOpacity, undefined);
      assert.ok(sector.props.d.includes(`A 49 49 ${flags} `));
    }
    assert.equal(elements(gauge, "line").filter((line) => line.props.stroke === "#ffffff").length, 1);
  }
  data.angle.value = undefined;
  const missing = render(data)[1];
  assert.ok(elements(missing, "line").some((line) => line.props["data-mfd-command-needle"] !== undefined));
  assert.equal(elements(missing, "path").some((path) => path.props["data-mfd-command-difference"] !== undefined), false);
  assert.equal(elements(missing, "circle")[0].props.fill, "#ffffff");
  dispatcher.current = { useState: (initial) => [initial, () => {}] };
});

test("angle readings omit decimals at three digits in measured and command modes", () => {
  const data = values();
  for (const unit of ["deg", "rad"]) {
    const cases = [[9.999, "10.0"], [99.94, "99.9"], [99.96, "100"],
      [-99.96, "-100"], [135.4, "135"], [0.0099, "UND"], [999.5, "OVR"]];
    for (const [value, expected] of cases) {
      data.angle = { value, commandValue: value, min: -200, max: 200, unit };
      for (const command of [false, true]) {
        dispatcher.current = { useState: () => [command ? [1] : [], () => {}] };
        const gauge = render(data)[1];
        assert.equal(elements(gauge, "text").find((text) => text.props["data-mfd-readout"] !== undefined).props.children, expected);
      }
    }
  }
  dispatcher.current = { useState: (initial) => [initial, () => {}] };
});

test("angle radians preserve needle geometry and warning thresholds", () => {
  const data = values();
  const factor = Math.PI / 180;
  for (const value of [-90, -75, -74.9, 0, 74.9, 75, 135]) {
    data.angle = { value, commandValue: 45, min: -90, max: 135, unit: "deg" };
    const degrees = render(data)[1];
    data.angle = { value: value * factor, commandValue: 45 * factor, min: -90 * factor, max: 135 * factor, unit: "rad" };
    const radians = render(data)[1];
    for (const attr of ["x2", "y2"]) {
      const needle = (gauge) => elements(gauge, "line").find((line) => line.props["data-mfd-needle"] !== undefined);
      assert.ok(Math.abs(needle(degrees).props[attr] - needle(radians).props[attr]) < 1e-8);
    }
    const readout = elements(radians, "text").find((text) => text.props["data-mfd-readout"] !== undefined);
    assert.equal(readout.props.children, (value * factor).toFixed(2));
    assert.equal(readout.props.fill, Math.abs(value) >= 75 ? "#ffbf00" : "#fff");
  }
});

test("angle unit is an independent accessible control", () => {
  const data = values();
  data.angle.unit = "deg";
  let clicked = false;
  const root = MFDGauges({ values: data, fontFamily: "test", numberFontFamily: "test", fontSize: 16, onToggleAngle: () => { clicked = true; } });
  const gauge = root.props.children[1].type(root.props.children[1].props);
  const control = elements(gauge, "button").find((button) => button.props["data-mfd-control"] === "unit");
  assert.match(control.props["aria-label"], /Switch angle units/);
  control.props.onClick();
  assert.equal(clicked, true);
});

test("vertical gauges preserve CPU and gear values, units and status", () => {
  const data = values();
  data.cpuTemp = { value: 115.3, min: 20, max: 110, unit: "°C" };
  data.gear = { value: 3, min: 0, max: 9, unit: "" };
  const dispatcher = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
  dispatcher.current = { useRef: () => ({ current: null }), useLayoutEffect() {} };
  const row = MFDVerticalGauges({ values: data, fontFamily: "test", numberFontFamily: "numeric font", fontSize: 26 });
  const [cpu, gear] = row.props.children.map((element) => element.type(element.props));
  assert.match(cpu.props["aria-label"], /CPU TEMP: 115 °C, ABOVE RANGE/);
  assert.ok(elements(cpu, "rect").some((node) => node.props.fill === "#ffbf00"));
  const fill = elements(cpu, "rect").find((node) => node.props.fill === "#ffbf00").props;
  const wall = elements(cpu, "rect").find((node) => node.props["data-mfd-vertical-stroke"] !== undefined && node.props.fill === "none").props;
  const box = elements(cpu, "rect").find((node) => node.props["data-mfd-vertical-box"] !== undefined).props;
  assert.equal(fill.x, wall.x);
  assert.equal(fill.width, wall.width);
  assert.equal(fill.y + fill.height, Number(wall.y) + Number(wall.height));
  assert.equal(Number(box.y), Number(wall.y) + Number(wall.height));
  const unit = elements(cpu, "text").find((node) => node.props["data-mfd-vertical-unit"] !== undefined).props;
  assert.ok(Number(unit.x) > Number(wall.x) + Number(wall.width));
  assert.equal(Number(unit.y), Number(box.y) - 1);
  assert.match(gear.props["aria-label"], /GEAR: 3, range 0 to 9/);
  data.gear.value = 1234;
  const largeGear = MFDVerticalGauges({ values: data, fontFamily: "test", numberFontFamily: "numeric font", fontSize: 26 }).props.children[1];
  assert.match(largeGear.type(largeGear.props).props["aria-label"], /GEAR: 1234,/);
  data.gear = { value: undefined, min: 0, max: 9, unit: "", status: "unconfigured" };
  const missing = MFDVerticalGauges({ values: data, fontFamily: "test", numberFontFamily: "numeric font", fontSize: 26 }).props.children[1];
  assert.match(missing.type(missing.props).props["aria-label"], /NOT SET/);
  dispatcher.current = null;
});
