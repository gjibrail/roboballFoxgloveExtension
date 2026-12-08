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
const { MFDLeft, mfdGraphGeometry } = require("../src/MFDLeft.tsx");

test("uses exactly the last ten seconds and the newest sample even if input is unordered", () => {
  const graph = mfdGraphGeometry(
    [
      { time: 10001, value: 3 },
      { time: 0, value: 900 },
      { time: 1, value: -2 },
      { time: 10002, value: 900 },
    ],
    10001,
  );
  assert.equal(graph.lastValue, 3);
  assert.ok(graph.min < -2 && graph.max > 3);
  assert.match(graph.paths[0], /^M0\.00,/);
  assert.match(graph.paths[1], /^M100\.00,/);
});

test("breaks lines at gaps over three seconds and invalid values", () => {
  const graph = mfdGraphGeometry(
    [
      { time: 0, value: 1 },
      { time: 2999, value: 2 },
      { time: 6000, value: 3 },
      { time: 6001, value: NaN },
      { time: 6002, value: 4 },
      { time: 7000, value: Infinity },
    ],
    7000,
  );
  assert.equal(graph.paths.length, 3);
  assert.equal(graph.lastValue, 4);
  assert.match(graph.paths[0], / L/);
  assert.ok(graph.paths.every((path) => !/NaN|Infinity/.test(path)));
  assert.equal(
    mfdGraphGeometry(
      [
        { time: 0, value: 1 },
        { time: 3000, value: 2 },
      ],
      3000,
    ).paths.length,
    1,
  );
});

test("auto-ranges constant, negative and extreme finite samples", () => {
  for (const values of [
    [-5, -5],
    [0, 0],
    [-4, -2],
    [-Number.MAX_VALUE, Number.MAX_VALUE],
    [Number.MIN_VALUE, Number.MIN_VALUE],
  ]) {
    const graph = mfdGraphGeometry(
      values.map((value, time) => ({ time, value })),
      1,
    );
    assert.ok(Number.isFinite(graph.min) && Number.isFinite(graph.max));
    assert.ok(graph.paths.every((path) => !/NaN|Infinity/.test(path)));
  }
  const graph = mfdGraphGeometry([{ time: 1, value: -5 }], 1);
  assert.ok(graph.min < -5 && graph.max > -5);
  assert.match(graph.paths[0], /^M(\S+) L\1$/);
});

test("empty, invalid, future and expired data do not create a graph", () => {
  assert.equal(mfdGraphGeometry([], 0), undefined);
  assert.equal(mfdGraphGeometry([{ time: 0, value: NaN }], 0), undefined);
  assert.equal(mfdGraphGeometry([{ time: NaN, value: 1 }], 0), undefined);
  assert.equal(mfdGraphGeometry([{ time: 1, value: 1 }], 0), undefined);
  assert.equal(mfdGraphGeometry([{ time: 0, value: 1 }], 10001), undefined);
  assert.equal(mfdGraphGeometry([{ time: 0, value: 1 }], Infinity), undefined);
});

test("rendered modes clearly distinguish illustrative navigation and missing graph data", () => {
  const props = {
    samples: [],
    now: 0,
    graphLabel: "Motor speed",
    fontFamily: "monospace",
    fontSize: 16,
  };
  const navigation = renderToStaticMarkup(
    React.createElement(MFDLeft, { ...props, mode: "navigation" }),
  );
  assert.doesNotMatch(navigation, /NAVIGATION PLACEHOLDER/);
  assert.match(navigation, /NO POSITION \/ HEADING \/ SCALE/);
  assert.match(navigation, /Satellite icon preview, not connected satellite data/);
  assert.match(navigation, /SATELLITES:/);
  assert.equal((navigation.match(/rotate\(-35 16 12\)/g) ?? []).length, 2);
  const graph = renderToStaticMarkup(React.createElement(MFDLeft, { ...props, mode: "graph" }));
  assert.match(graph, /NO DATA/);
  assert.doesNotMatch(graph, /SATELLITES:/);
  assert.match(graph, /Motor speed, last ten seconds, no data/);
  const withData = renderToStaticMarkup(
    React.createElement(MFDLeft, {
      ...props,
      mode: "graph",
      samples: [{ time: 0, value: -7.5 }],
    }),
  );
  assert.match(withData, /Motor speed, last ten seconds, latest -7.5/);
  assert.match(withData, /LATEST -7.5/);
  assert.doesNotMatch(withData, /NO DATA/);
});
