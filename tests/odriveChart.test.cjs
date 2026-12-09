const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

for (const extension of [".ts", ".tsx"]) {
  require.extensions[extension] = (module, filename) =>
    module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText, filename);
}
const { ODriveChart } = require("../src/ODriveChart.tsx");
const { mfdGraphGeometry } = require("../src/mfdGraph.ts");
const props = {
  samples: [
    { time: 0, values: { fet_temperature: -40, bus_voltage: 500 } },
    { time: 25, values: { fet_temperature: 100 } },
  ],
  field: "fet_temperature", now: 25, unit: "\u00b0F", value: "212.0",
  fontFamily: "label-test", numberFontFamily: "numeric-test", fontSize: 16,
  label: "DRIVE 1 TEMPERATURE / FET", title: "Temperature FET",
  onTitleClick() {}, titleActionLabel: "Graph TEMPERATURE / FET on all drive quadrants",
  onClose() {}, paused: false, onTogglePause() {},
};

test("ODrive converts only its selected signal and preserves invalid gaps and raw history", () => {
  const samples = [
    ...props.samples,
    { time: 50, values: {} },
    { time: 75, values: { fet_temperature: "100" } },
    { time: 100, values: { fet_temperature: Number.MAX_VALUE } },
    { time: 125, values: { fet_temperature: 0 }, breakBefore: true },
  ];
  const original = structuredClone(samples);
  const graph = ODriveChart({ ...props, samples, now: 125 }).props.children.props;
  assert.equal(graph.traces.length, 1);
  const converted = graph.traces[0].samples;
  assert.deepEqual(converted.slice(0, 2).map((sample) => sample.values.value), [-40, 212]);
  assert.ok(Number.isNaN(converted[2].values.value));
  assert.ok(Number.isNaN(converted[3].values.value));
  assert.equal(converted[4].values.value, Infinity);
  assert.equal(converted[5].values.value, 32);
  assert.equal(converted[5].breakBefore, true);
  const geometry = mfdGraphGeometry(graph.traces, 0, 125);
  assert.equal(geometry.paths.length, 1);
  assert.equal(geometry.paths[0].length, 2);
  assert.ok(geometry.paths[0].every((path) => !/NaN|Infinity/.test(path)));
  assert.equal(graph.singleTrace.formatValue(32), "32.0");
  assert.deepEqual(samples, original);
});

test("ODrive uses one aligned readout and the shared graph style and icon controls", () => {
  const onUnitClick = () => {};
  const chartProps = {
    ...props, paused: true, onUnitClick, showAlignmentBounds: true,
    unitActionLabel: "Temperature units: \u00b0F. Switch all drives to \u00b0C",
  };
  const graph = ODriveChart(chartProps).props.children.props;
  assert.equal(graph.playback.onToggle, props.onTogglePause);
  assert.equal(graph.onPlotClick, props.onClose);
  assert.equal(graph.singleTrace.onUnitClick, onUnitClick);
  assert.equal(graph.singleTrace.onTitleClick, props.onTitleClick);
  assert.equal(graph.showAlignmentBounds, true);
  const html = renderToStaticMarkup(React.createElement(ODriveChart, chartProps));
  assert.equal((html.match(/data-mfd-trace="0"/g) ?? []).length, 2);
  assert.doesNotMatch(html, /data-mfd-trace="1"/);
  assert.match(html, /aria-label="Resume all graphs"/);
  assert.match(html, /aria-label="Lock DRIVE 1 TEMPERATURE \/ FET Y axis"/);
  assert.match(html, /aria-label="Zoom in DRIVE 1 TEMPERATURE \/ FET"/);
  assert.match(html, /aria-label="Zoom out DRIVE 1 TEMPERATURE \/ FET"/);
  assert.match(html, /aria-label="Reset DRIVE 1 TEMPERATURE \/ FET zoom"/);
  assert.match(html, /aria-label="Temperature units:/);
  assert.match(html, /aria-label="Graph TEMPERATURE \/ FET on all drive quadrants"/);
  assert.match(html, /title="Temperature FET"/);
  assert.doesNotMatch(html, />CURSOR</);
  assert.match(html, /font-family:numeric-test/);
  assert.match(html, /stroke="#e9f1f1" stroke-width="2"/);
  assert.match(html, /data-mfd-graph-bar="top" style="padding:0 4px;/);
  assert.match(html, /data-mfd-graph-bar="bottom" style="padding:0 4px;/);
  assert.doesNotMatch(html, /background:#151a1c/);
  assert.equal((html.match(/box-shadow:inset 0 0 0 1px #ff00ff/g) ?? []).length, 8);
  assert.match(html, /grid-template-columns:min\(64px, 20%\) repeat\(1, minmax\(0, 1fr\)\)/);
});
