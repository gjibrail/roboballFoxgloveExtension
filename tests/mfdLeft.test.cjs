const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

require.extensions[".tsx"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  module._compile(result.outputText, filename);
};
require.extensions[".ts"] = require.extensions[".tsx"];
const { MFDLeft, TimeSeriesGraph } = require("../src/MFDLeft.tsx");
const { mfdGraphGeometry, clampMFDGraphWindow, zoomMFDGraphWindow, savedMFDGraphs, smoothMFDGraphRange, mfdGraphPosition, mfdGraphTraceValue, MFD_GRAPH_MAX_WINDOW_MS } = require("../src/mfdGraph.ts");
const { appendGraphSample } = require("../src/odriveGraph.ts");
const trace = (path, values, color = "#78d1d6") => ({
  path,
  color,
  title: "",
  unit: "",
  samples: values.map(([time, value]) => ({ time, values: { value } })),
});

test("migrates the old path and preserves all configured traces and colors", () => {
  const migrated = savedMFDGraphs(undefined, "/old.data");
  assert.equal(migrated.length, 3);
  assert.deepEqual(migrated[0].paths, ["/old.data", "", "", ""]);
  migrated[1].paths[3] = "/other.data";
  migrated[1].colors[3] = "#123456";
  migrated[1].titles[3] = "Motor";
  migrated[1].units[3] = "V";
  const restored = savedMFDGraphs(migrated, "/old.data");
  assert.equal(restored[1].paths[3], "/other.data");
  assert.equal(restored[1].colors[3], "#123456");
  assert.equal(restored[1].titles[3], "Motor");
  assert.equal(restored[1].units[3], "V");
  assert.deepEqual(restored[0].titles, ["", "", "", ""]);
  assert.deepEqual(restored[0].units, ["", "", "", ""]);
  restored[0].paths[0] = "";
  assert.equal(savedMFDGraphs(restored, "/old.data")[0].paths[0], "");
});

test("new graph defaults configure the robot state and torque topics without filling saved blanks", () => {
  const defaults = savedMFDGraphs(undefined, undefined);
  assert.deepEqual(defaults.map(graph => graph.title), ["DRIVE STATES", "STEERING STATES", "ACTUATOR TORQUES"]);
  assert.deepEqual(defaults.map(graph => graph.paths), [
    ["/cmd/robot_states.position[3]", "/meas/robot_states.position[3]", "/cmd/robot_states.velocity[1]", "/meas/robot_states.velocity[1]"],
    ["/cmd/robot_states.position[0]", "/meas/robot_states.position[0]", "/cmd/robot_states.position[4]", "/meas/robot_states.position[4]"],
    ["/cmd/drive_torque.data", "/cmd/steer_torque.data", "", ""],
  ]);
  assert.deepEqual(defaults.map(graph => graph.units), [
    ["rad", "rad", "rad/s", "rad/s"], ["rad", "rad", "rad", "rad"], ["Nm", "Nm", "", ""],
  ]);
  defaults[0].title = "Custom";
  defaults[0].paths[0] = "";
  defaults[0].titles[0] = "";
  defaults[0].units[0] = "";
  assert.deepEqual(savedMFDGraphs(defaults, undefined), defaults);
  assert.equal(savedMFDGraphs(undefined, undefined)[0].paths[0], "/cmd/robot_states.position[3]");
});

test("multiple asynchronous traces share a scale without merging or losing samples", () => {
  const graph = mfdGraphGeometry([
    trace("/a", [[0, 1], [2000, 2]]),
    trace("/b", [[1000, -10], [2000, -20]]),
  ], 0, 2000);
  assert.ok(graph.min <= -20 && graph.max >= 2);
  assert.equal(graph.paths.length, 2);
  assert.match(graph.paths[0][0], /^M0\.00,.* L100\.00,/);
  assert.match(graph.paths[1][0], /^M50\.00,.* L100\.00,/);
});

test("breaks lines at invalid values and gaps; zoom clips continuous segments", () => {
  const graph = mfdGraphGeometry([
    trace("/a", [[0, 1], [2000, 2], [2001, NaN], [2500, 3], [6001, 4]]),
  ], 0, 6001);
  assert.equal(graph.paths[0].length, 3);
  assert.ok(graph.paths[0].every((path) => !/NaN|Infinity/.test(path)));
  const zoomed = mfdGraphGeometry([trace("/a", [[0, 0], [2000, 10]])], 500, 1500);
  assert.match(zoomed.paths[0][0], /^M0\.00,.* L100\.00,/);
  assert.ok(zoomed.max >= 7.5);
  assert.equal(mfdGraphGeometry([trace("/a", [[0, 0], [4000, 10]])], 500, 1500), undefined);
});

test("auto-ranges extreme finite data and rejects empty or invalid windows", () => {
  for (const values of [[-5, -5], [0, 0], [-4, -2],
    [-Number.MAX_VALUE, Number.MAX_VALUE], [Number.MIN_VALUE, Number.MIN_VALUE]]) {
    const graph = mfdGraphGeometry([trace("/a", values.map((value, time) => [time, value]))], 0, 1);
    assert.ok(Number.isFinite(graph.min) && Number.isFinite(graph.max));
    assert.ok(graph.paths[0].every((path) => !/NaN|Infinity/.test(path)));
  }
  assert.equal(mfdGraphGeometry([], 0, 1), undefined);
  assert.equal(mfdGraphGeometry([trace("/a", [[0, NaN]])], 0, 1), undefined);
  assert.equal(mfdGraphGeometry([trace("/a", [[2, 1]])], 0, 1), undefined);
  assert.equal(mfdGraphGeometry([trace("/a", [[0, 1]])], 0, Infinity), undefined);
  assert.equal(mfdGraphGeometry([trace("/a", [[0, 1]])], 1, 1), undefined);
});

test("zoom and pan stay within the fifteen-second snapshot", () => {
  assert.deepEqual(clampMFDGraphWindow(10000, 1000, 5000),
    { start: 4000, end: 5000, duration: 1000, offset: 5000 });
  assert.deepEqual(clampMFDGraphWindow(10000, 1, 50000),
    { start: -5000, end: -4750, duration: 250, offset: 14750 });
  assert.deepEqual(clampMFDGraphWindow(10000, 20000, -1),
    { start: -5000, end: 10000, duration: 15000, offset: 0 });
});

test("wheel zoom keeps the cursor's time fixed when history limits permit", () => {
  const zoomed = zoomMFDGraphWindow(10000, 10000, 0, 0.5, 0.25);
  assert.equal(zoomed.duration, 5000);
  assert.equal(zoomed.start + zoomed.duration * 0.25, 2500);
  const restored = zoomMFDGraphWindow(10000, zoomed.duration, zoomed.offset, 2, 0.25);
  assert.equal(restored.start, 0);
  assert.equal(zoomMFDGraphWindow(10000, 250, 0, 0.1, 0.5).duration, 250);
  assert.equal(zoomMFDGraphWindow(10000, 10000, 0, 10, 0.5).duration, 15000);
});

test("zooming out includes retained samples and extrema from the additional five seconds", () => {
  let samples = [];
  for (let time = 0; time <= 16000; time += 1000) {
    samples = appendGraphSample(samples, { time, values: { value: time === 1000 ? 1000 : 1 } }, MFD_GRAPH_MAX_WINDOW_MS);
  }
  assert.equal(samples[0].time, 1000);
  assert.equal(appendGraphSample(samples, { time: 16000, values: { value: 1 } })[0].time, 6000);
  const traces = [{ ...trace("/a", []), samples }];
  const normal = mfdGraphGeometry(traces, 6000, 16000);
  const zoomed = mfdGraphGeometry(traces, 1000, 16000);
  assert.ok(normal.max < 10);
  assert.ok(zoomed.max >= 1000);
  assert.match(zoomed.paths[0][0], /^M0\.00,/);
  assert.equal(mfdGraphTraceValue(samples, 16000, 1000, 16000, 1000), 1000);
});

test("trace readouts use the latest sample or a nearby visible historical sample", () => {
  const samples = trace("/a", [[1000, 1], [4000, 4], [9000, 9], [10000, NaN]]).samples;
  assert.equal(mfdGraphTraceValue(samples.slice(0, -1), 10000, 0, 5000), 9);
  assert.equal(mfdGraphTraceValue(samples, 10000, 0, 5000, 3500), 4);
  assert.equal(mfdGraphTraceValue(samples, 10000, 0, 10000, 9900), undefined);
  assert.equal(mfdGraphTraceValue(samples, 10000, 0, 2000, 5000), undefined);
  assert.equal(mfdGraphTraceValue(samples, 10000, 0, 10000), undefined);
  assert.equal(mfdGraphTraceValue(samples.slice(0, 1), 17000, 0, 17000), undefined);
  assert.equal(mfdGraphTraceValue([], 10000, 0, 10000), undefined);
});

test("MFD bounds add padding on both sides", () => {
  for (const [low, high] of [[0, 100], [-100, 0], [-40, 60]]) {
    const graph = mfdGraphGeometry([trace("/a", [[0, low], [1, high]])], 0, 1);
    assert.ok(graph.min <= low - 10, `lower padding for ${low}, ${high}`);
    assert.ok(graph.max >= high + 10, `upper padding for ${low}, ${high}`);
    assert.ok(graph.min >= low - 20 && graph.max <= high + 20, "padding stays near 10%");
  }
});

test("axis range eases toward new bounds without clipping visible data", () => {
  const current = { min: -10, max: 10 };
  const target = { min: -20, max: 20 };
  const data = { min: -8, max: 8 };
  const first = smoothMFDGraphRange(current, target, data, 100);
  const second = smoothMFDGraphRange(first, target, data, 100);
  assert.ok(first.min < -10 && first.min > -20);
  assert.ok(first.max > 10 && first.max < 20);
  assert.ok(second.min < first.min && second.max > first.max);
  const spike = smoothMFDGraphRange(current, target, { min: -19, max: 18 }, 16);
  assert.ok(spike.min <= -19 && spike.max >= 18);
  const shrinking = smoothMFDGraphRange(target, current, data, 100);
  assert.ok(shrinking.min > -20 && shrinking.min < -10);
  assert.ok(shrinking.max < 20 && shrinking.max > 10);
  const extreme = smoothMFDGraphRange(
    { min: -Number.MAX_VALUE, max: Number.MAX_VALUE },
    { min: -1, max: 1 }, { min: -1, max: 1 }, 100,
  );
  assert.ok(Number.isFinite(extreme.min) && Number.isFinite(extreme.max));
  assert.equal(mfdGraphPosition(0, extreme), 0.5);
});

test("locked graph clips out-of-range segments at the correct time without overflow", () => {
  const locked = { min: -10, max: 10 };
  const crossing = mfdGraphGeometry([trace("/a", [[0, -30], [1000, 30]])], 0, 1000, locked);
  assert.equal(crossing.paths[0][0], "M33.33,100.00 L66.67,0.00");
  const outside = mfdGraphGeometry([trace("/a", [[0, 20], [1000, 30]])], 0, 1000, locked);
  assert.deepEqual(outside.paths[0], []);
  const reentry = mfdGraphGeometry([trace("/a", [[0, -30], [250, 0], [500, 30], [750, 0], [1000, -30]])], 0, 1000, locked);
  assert.deepEqual(reentry.paths[0], [
    "M16.67,100.00 L25.00,50.00 L33.33,0.00",
    "M66.67,0.00 L75.00,50.00 L83.33,100.00",
  ]);
  const extreme = mfdGraphGeometry([trace("/a", [[0, -Number.MAX_VALUE], [1000, Number.MAX_VALUE]])], 0, 1000, locked);
  assert.equal(extreme.paths[0][0], "M50.00,100.00 L50.00,0.00");
  const broken = mfdGraphGeometry([trace("/a", [[0, -30], [500, NaN], [1000, 30]])], 0, 1000, locked);
  assert.deepEqual(broken.paths[0], []);
});

test("graphs display colored trace titles, fixed bounds and a white zero line", () => {
  const props = { graphs: [[{ ...trace("/a", [[0, -7.5]]), title: "Speed" }], [trace("/b", [], "#ff0000")]],
    now: 0, graphKey: "test", fontFamily: "monospace", numberFontFamily: "numeric-test", fontSize: 16, lineWidth: 2, simulated: false };
  const navigation = renderToStaticMarkup(React.createElement(MFDLeft, { ...props, mode: "navigation" }));
  assert.match(navigation, /NO POSITION \/ HEADING \/ SCALE/);
  assert.match(navigation, /Satellite icon preview, not connected satellite data/);
  const graph = renderToStaticMarkup(React.createElement(MFDLeft, { ...props, mode: "graph" }));
  assert.match(graph, /Graph 1, live, range/);
  assert.match(graph, /Graph 2, live, no data/);
  assert.match(graph, /NO DATA/);
  assert.match(graph, /aria-label="Pause graph 1"/);
  assert.match(graph, /aria-label="Lock graph 1 Y axis"/);
  assert.match(graph, /aria-label="Lock graph 2 Y axis"[^>]*disabled/);
  assert.match(graph, /title="Speed"/);
  assert.match(graph, /title="Trace 1"/);
  assert.match(graph, /stroke="#e9f1f1"/);
  assert.match(graph, /data-mfd-graph-bar="top"/);
  assert.match(graph, /data-mfd-graph-bar="bottom"/);
  assert.match(graph, /title="-7.50"/);
  assert.doesNotMatch(graph, />PAUSE<|>RESUME<|background:#151a1c/);
  assert.doesNotMatch(graph, /stroke="#354d50"/);
  assert.doesNotMatch(graph, /LATEST|-10 s|NOW/);
  assert.match(graph, /padding:0;/);
  assert.match(graph, /gap:8px/);
  assert.doesNotMatch(graph, /<line x1="0" x2="100" y1="(?:0|100)" y2="(?:0|100)"/);
  const off = renderToStaticMarkup(React.createElement(MFDLeft, {
    ...props, mode: "graph", simulated: true, graphs: [[trace("", [])]],
  }));
  assert.match(off, /NO SIMULATED SIGNALS SELECTED/);
});

test("graph readouts and bounds use the numeric font and round without changing samples", () => {
  const traces = [
    { ...trace("/a", [[0, 12.349]]), title: "Speed", unit: "V" },
    { ...trace("/b", [[0, 0.000123456]]), title: "Small" },
  ];
  const graph = renderToStaticMarkup(React.createElement(MFDLeft, {
    mode: "graph", graphs: [traces], now: 0, graphKey: "test", lineWidth: 2,
    simulated: false, fontFamily: "label-test", numberFontFamily: "numeric-test", fontSize: 16,
  }));
  assert.match(graph, /title="12\.3 V"[^>]*font-family:numeric-test/);
  assert.match(graph, /title="UND"[^>]*font-family:numeric-test/);
  assert.equal((graph.match(/font-family:numeric-test/g) ?? []).length, 5);
  assert.match(graph, /title="Speed"(?![^>]*font-family:numeric-test)/);
  assert.equal(traces[0].samples[0].values.value, 12.349);
});

test("graph units share rolling precision and reserve five glyph cells across changing values", () => {
  for (const [unit, value, expected, characters] of [
    ["mph", 1.2, "1.20", 5], ["mph", -12.345, "-12.3", 5],
    ["m/s", 9.999, "10.0", 5], ["deg", -123.45, "-123", 5],
    ["C", 23, "23.0", 5], ["F", -4.25, "-4.25", 5],
    ["°C", 99.96, "100", 5], ["°F", -0.01, "-0.01", 5],
    ["psi", -1.234, "-1.23", 5], ["psi", 0, "0.00", 5],
    ["psi", NaN, "--", 5],     ["mph", 123.456, "123", 5],
    ["mph", -123.456, "-123", 5],
    ["rad", -1.234, "-1.23", 5], ["rad", -0.001, "UND", 5],
    ["rad/s", -1.234, "-1.23", 5],
    ["Nm", 12.345, "12.3", 5], ["Nm", -12.345, "-12.3", 5],
    ["A", 12.345, "12.3", 5], ["A", -1.234, "-1.23", 5],
    ["V", -12.345, "-12.3", 5], ["V", NaN, "--", 5],
    ["custom", 999.5, "OVR", 5],
  ]) {
    const graph = renderToStaticMarkup(React.createElement(MFDLeft, {
      mode: "graph", graphs: [[{ ...trace("/a", [[0, value]]), unit }]],
      now: 0, graphKey: "test", lineWidth: 2, simulated: false,
      fontFamily: "label-test", numberFontFamily: "numeric-test", fontSize: 16,
    }));
    assert.ok(graph.includes(`title="${expected} ${unit}"`), `${value} ${unit}`);
    assert.ok(graph.includes(`grid-template-columns:repeat(${characters}, 1ch)`));
    const cells = graph.match(/data-mfd-number=""[^>]*>(.*?)<\/span><\/span>/)[1];
    assert.equal((cells.match(/<span>/g) ?? []).length, characters);
  }
});

test("graphs have only vertical internal padding and preserve exterior spacing and gaps", () => {
  for (const count of [1, 2, 3]) {
    const graph = renderToStaticMarkup(React.createElement(MFDLeft, {
      mode: "graph", graphs: Array.from({ length: count }, () => [trace("", [])]),
      now: 0, graphKey: "test", lineWidth: 2, simulated: false,
      fontFamily: "label-test", numberFontFamily: "numeric-test", fontSize: 16,
    }));
    assert.equal((graph.match(/touch-action:none;padding:4px 0;background:#1d2427;border-radius:4px/g) ?? []).length, count > 1 ? count : 0);
    assert.equal((graph.match(/touch-action:none;padding:4px 0(?:;|")/g) ?? []).length, count);
    for (const bar of ["top", "bottom"]) {
      assert.equal((graph.match(new RegExp(`data-mfd-graph-bar="${bar}" style="padding:0 4px;`, "g")) ?? []).length, count);
    }
    assert.equal((graph.match(/style="flex:1 1 0;order:1;min-width:0;min-height:0;position:relative;overflow:hidden"/g) ?? []).length, count);
    assert.match(graph, /padding:0;display:flex;flex-direction:column;gap:8px/);
    assert.equal(graph.includes("background:transparent"), count > 1);
  }
});

test("graph headings are not rendered and navigation retains its padding", () => {
  const presets = savedMFDGraphs(undefined, undefined);
  const props = {
    graphs: presets.map(graph => graph.paths.map((path, i) => ({
      ...trace(path, []), title: graph.titles[i], unit: graph.units[i],
    }))),
    now: 0, graphKey: "test", lineWidth: 2, simulated: false,
    fontFamily: "label-test", numberFontFamily: "numeric-test", fontSize: 16,
  };
  const graph = renderToStaticMarkup(React.createElement(MFDLeft, { ...props, mode: "graph" }));
  for (const preset of presets) {
    assert.ok(!graph.includes(preset.title));
  }
  assert.match(graph, /title="Pitch A CMD"/);
  assert.doesNotMatch(graph, /order:-1/);
  const navigation = renderToStaticMarkup(React.createElement(MFDLeft, { ...props, mode: "navigation" }));
  assert.match(navigation, /padding:8px/);
});

test("trace labels abbreviate angle, torque and velocity without changing saved titles", () => {
  const traces = [
    { ...trace("/a", []), title: "Pitch Angle CMD" },
    { ...trace("/b", []), title: "Drive Velocity" },
    { ...trace("/c", []), title: "Steer Torque" },
    { ...trace("/d", []), title: "Triangle torqueSensor" },
  ];
  const graph = renderToStaticMarkup(React.createElement(MFDLeft, {
    mode: "graph", graphs: [traces], now: 0, graphKey: "test", lineWidth: 2,
    simulated: false, fontFamily: "label-test", numberFontFamily: "numeric-test", fontSize: 16,
  }));
  for (const title of ["Pitch A CMD", "Drive V", "Steer T", "Triangle torqueSensor"]) {
    assert.ok(graph.includes(`title="${title}"`));
  }
  assert.equal(traces[0].title, "Pitch Angle CMD");
  assert.equal(traces[1].title, "Drive Velocity");
  assert.equal(traces[2].title, "Steer Torque");
});

test("clicking toggles shared cursor positions and leaving restores live readouts", () => {
  const dispatcher = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
  const original = dispatcher.current;
  const slots = [];
  let slotIndex = 0;
  let effects = [];
  const hooks = {
    useState(initial) {
      const index = slotIndex++;
      if (!slots[index]) slots[index] = { value: initial };
      return [slots[index].value, value => {
        slots[index].value = typeof value === "function" ? value(slots[index].value) : value;
      }];
    },
    useEffect(effect, deps) {
      const index = slotIndex++;
      if (!slots[index] || deps.some((value, i) => value !== slots[index].deps[i])) {
        slots[index] = { deps };
        effects.push(effect);
      }
    },
  };
  const props = {
    mode: "graph", graphs: [[], [], []], now: 0, graphKey: "test",
    lineWidth: 2, simulated: false, fontFamily: "label-test",
    numberFontFamily: "numeric-test", fontSize: 16,
  };
  const render = () => {
    slotIndex = 0;
    effects = [];
    dispatcher.current = hooks;
    const element = MFDLeft(props);
    for (const effect of effects) effect();
    return element.props.children;
  };
  try {
    let graphs = render();
    graphs[0].props.onCursorChange(0.25);
    graphs = render();
    assert.deepEqual(graphs.map(graph => graph.props.cursor), [0.25, undefined, undefined]);
    graphs[0].props.onPlotClick();
    graphs = render();
    assert.deepEqual(graphs.map(graph => graph.props.cursor), [0.25, 0.25, 0.25]);
    graphs[2].props.onCursorChange(0.75);
    graphs = render();
    assert.deepEqual(graphs.map(graph => graph.props.cursor), [0.75, 0.75, 0.75]);
    graphs[2].props.onPlotClick();
    graphs = render();
    assert.deepEqual(graphs.map(graph => graph.props.cursor), [undefined, undefined, 0.75]);
    graphs[2].props.onCursorChange(undefined);
    graphs = render();
    assert.ok(graphs.every(graph => graph.props.cursor === undefined));
    graphs[1].props.onCursorChange(0.5);
    graphs[1].props.onPlotClick();
    props.graphKey = "changed-topic";
    render();
    assert.ok(render().every(graph => graph.props.cursor === undefined));
  } finally {
    dispatcher.current = original;
  }
});

test("shared graph status uses green live, grey paused, and frozen-frame cursor ages", () => {
  const props = {
    traces: [trace("/a", [[0, 1], [10000, 2]])], now: 10000, index: 0,
    lineWidth: 2, simulated: false, numberFontFamily: "numeric-test",
    fontSize: 16, tiled: false, onPlotClick() {},
  };
  const live = renderToStaticMarkup(React.createElement(TimeSeriesGraph, props));
  assert.match(live, /data-graph-time=""[^>]*><div title="LIVE"[^>]*color:#83dcaa/);
  const paused = renderToStaticMarkup(React.createElement(TimeSeriesGraph, {
    ...props, playback: { paused: true, onToggle() {} },
  }));
  assert.match(paused, /data-graph-time=""[^>]*><div title="LIVE"[^>]*color:#6f7a7c/);
  const historical = renderToStaticMarkup(React.createElement(TimeSeriesGraph, {
    ...props, cursor: 0.375, onCursorChange() {},
  }));
  assert.match(historical, /title="-6\.25 s ago"[^>]*font-family:numeric-test/);
  assert.match(historical, /grid-template-columns:repeat\(6, 1ch\)/);

  const dispatcher = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
  const original = dispatcher.current;
  const slots = [];
  let slotIndex = 0;
  const hooks = {
    useState(initial) {
      const index = slotIndex++;
      if (!slots[index]) slots[index] = { value: initial };
      return [slots[index].value, value => {
        slots[index].value = typeof value === "function" ? value(slots[index].value) : value;
      }];
    },
    useRef(initial) {
      const index = slotIndex++;
      return slots[index] || (slots[index] = { current: initial });
    },
    useEffect() {},
    useLayoutEffect() {},
  };
  const find = (node, predicate) => {
    if (Array.isArray(node)) return node.map(child => find(child, predicate)).find(Boolean);
    if (!node || typeof node !== "object") return undefined;
    return predicate(node) ? node : find(node.props?.children, predicate);
  };
  const render = () => {
    slotIndex = 0;
    dispatcher.current = hooks;
    return TimeSeriesGraph({ ...props, cursor: 0.25, onCursorChange() {} });
  };
  try {
    const tree = render();
    find(tree, node => node.props?.["aria-label"] === "Pause graph 1").props.onClick();
    props.now = 20000;
    const frozen = render();
    assert.equal(find(frozen, node => node.props?.["data-graph-time"] === "").props.children.props.text, "-7.50 s ago");
    props.now = 100000;
    assert.equal(find(render(), node => node.props?.["data-graph-time"] === "").props.children.props.text, "-7.50 s ago");
    find(render(), node => node.props?.["aria-label"] === "Zoom in graph 1").props.onClick();
    const zoomed = render();
    assert.equal(find(zoomed, node => node.props?.["data-graph-time"] === "").props.children.props.text, "-3.75 s ago");
    const plot = find(zoomed, node => node.props?.onPointerDown);
    const target = {
      getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 }),
      setPointerCapture() {},
    };
    plot.props.onPointerDown({ button: 0, target, currentTarget: target, clientX: 25, clientY: 50, pointerId: 1 });
    plot.props.onPointerMove({ currentTarget: target, clientX: 45, clientY: 50 });
    assert.equal(find(render(), node => node.props?.["data-graph-time"] === "").props.children.props.text, "-4.75 s ago");
  } finally {
    dispatcher.current = original;
  }
});

test("alignment guides outline both bars and every reserved trace slot, even unused slots", () => {
  const props = {
    mode: "graph", graphs: [[{ ...trace("/a", [[0, 1]]), title: "Used" }]],
    now: 0, graphKey: "test", lineWidth: 2, simulated: false,
    fontFamily: "label-test", numberFontFamily: "numeric-test", fontSize: 16,
  };
  const normal = renderToStaticMarkup(React.createElement(MFDLeft, props));
  const guided = renderToStaticMarkup(React.createElement(MFDLeft, { ...props, showAlignmentBounds: true }));
  assert.doesNotMatch(normal, /box-shadow:inset/);
  assert.equal((guided.match(/box-shadow:inset 0 0 0 1px #ff00ff/g) ?? []).length, 14);
  assert.match(guided, /data-graph-control-bounds="" aria-hidden="true"/);
  assert.match(guided, /border:1px solid #ff00ff;box-sizing:border-box;pointer-events:none;z-index:1/);
  assert.doesNotMatch(normal, /data-graph-control-bounds/);
  for (const index of [0, 1, 2, 3]) {
    assert.equal((guided.match(new RegExp(`data-mfd-trace="${index}"`, "g")) ?? []).length, 2);
  }
  assert.deepEqual(guided.match(/grid-template-columns:[^;"]+/g), normal.match(/grid-template-columns:[^;"]+/g));
});

test("graph bars use equal trace columns and one height-based clipped font for all cells", () => {
  const traces = [
    { ...trace("/a", [[0, 1]]), title: "Short" },
    { ...trace("/b", [[0, 2]]), title: "A deliberately very long trace title that must clip" },
  ];
  const html = renderToStaticMarkup(React.createElement(TimeSeriesGraph, {
    traces, now: 0, index: 0, fontSize: 26, lineWidth: 2, simulated: false,
    numberFontFamily: "numeric-test", tiled: false,
  }));
  const columns = [...html.matchAll(/data-mfd-graph-bar="[^"]+"[^>]*grid-template-columns:([^;"]+)/g)];
  assert.equal(columns.length, 2);
  assert.equal(columns[0][1], columns[1][1]);
  assert.match(columns[0][1], /repeat\(4, minmax\(0, 1fr\)\)/);
  const sizes = [...html.matchAll(/white-space:nowrap;line-height:1\.15;font-size:([\d.]+)px;flex-shrink:0/g)]
    .map(match => Number(match[1]));
  assert.equal(sizes.length, 7);
  assert.equal(new Set(sizes).size, 1);
  assert.equal(sizes[0], 26 * 0.7 * 1.4 * 0.75);
  assert.match(html, /A deliberately very long trace title that must clip/);
  assert.equal((html.match(/data-graph-corner="left"/g) ?? []).length, 2);
  assert.equal((html.match(/data-graph-corner="right"/g) ?? []).length, 2);
});
