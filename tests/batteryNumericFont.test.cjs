const assert = require("node:assert/strict");
const { test } = require("node:test");

test("uses bundled battery fonts and retains existing non-font settings", () => {
  const fs = require("node:fs");
  const Module = require("node:module");
  const React = require("react");
  const typescript = require("typescript");
  const dispatcher = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
  const originalLoad = Module._load;
  const originalTs = require.extensions[".ts"];
  const originalTsx = require.extensions[".tsx"];
  const slots = [];
  let cursor = 0;
  let dirty = false;
  let effects = [];
  const changed = (a, b) =>
    !a || !b || a.length !== b.length || a.some((value, index) => !Object.is(value, b[index]));
  const effect = (fn, deps) => {
    const index = cursor++;
    const slot = slots[index] || (slots[index] = {});
    if (changed(slot.deps, deps)) {
      slot.deps = deps;
      effects.push(() => {
        slot.cleanup?.();
        slot.cleanup = fn();
      });
    }
  };
  const hooks = {
    useState(initial) {
      const index = cursor++;
      if (!slots[index]) {
        const slot = (slots[index] = { value: typeof initial === "function" ? initial() : initial });
        slot.set = (update) => {
          const next = typeof update === "function" ? update(slot.value) : update;
          if (!Object.is(next, slot.value)) {
            slot.value = next;
            dirty = true;
          }
        };
      }
      return [slots[index].value, slots[index].set];
    },
    useRef(initial) {
      const index = cursor++;
      return slots[index] || (slots[index] = { current: initial });
    },
    useMemo(fn, deps) {
      const index = cursor++;
      if (!slots[index] || changed(slots[index].deps, deps)) {
        slots[index] = { value: fn(), deps };
      }
      return slots[index].value;
    },
    useCallback(fn, deps) { return this.useMemo(() => fn, deps); },
    useEffect: effect,
    useLayoutEffect: effect,
  };
  const root = {
    render(element) { this.element = element; dirty = true; this.flush(); },
    flush() {
      let renders = 0;
      while (dirty) {
        assert.ok(++renders < 20, "unexpected render loop");
        dirty = false;
        cursor = 0;
        effects = [];
        dispatcher.current = hooks;
        this.committed = this.element.type(this.element.props);
        dispatcher.current = null;
        effects.forEach((run) => run());
      }
    },
    unmount() { slots.forEach((slot) => slot?.cleanup?.()); },
  };
  const findAll = (node, predicate) => {
    if (Array.isArray(node)) {
      return node.flatMap((child) => findAll(child, predicate));
    }
    if (node == undefined || typeof node !== "object") {
      return [];
    }
    return [...(predicate(node) ? [node] : []), ...findAll(node.props?.children, predicate)];
  };
  const find = (node, predicate) => findAll(node, predicate)[0];
  const renderChild = (node, focused) => {
    dispatcher.current = {
      useState: (initial) => [focused ?? (typeof initial === "function" ? initial() : initial), () => {}],
      useRef: (initial) => ({ current: initial }),
      useLayoutEffect() {},
    };
    try { return node.type(node.props); } finally { dispatcher.current = null; }
  };
  const ops = {
    scenario: "success",
    pending: false,
    snapshot: {},
    events: [{ slot: 1, timestamp: 90061, id: 0x61 }],
    setScenario() {},
    refresh() {},
    statistics: [
      { name: "Total Energy", value: 123, unit: "Wh" },
      { name: "Charging Count", value: 1234, unit: "" },
      { name: "Last Cleared / BMS Time", value: "1d 01:01:01", unit: "" },
      { name: "Last Reset", value: "Power on", unit: "" },
    ],
  };
  try {
    Module._load = function (request, ...args) {
      if (request === "react-dom/client") return { createRoot: () => root };
      if (request === "./bundledFonts") return {
        useBundledFont: (_doc, kind) =>
          `"RAD Nasalization${kind === "numeric" ? " MonoNumeric" : ""}", "Cascadia Code", "IBM Plex Mono", monospace`,
      };
      if (request === "./useBatteryOperations") return {
        batteryScenarios: ["success"],
        useBatteryOperations: () => ops,
      };
      return originalLoad.call(this, request, ...args);
    };
    for (const extension of [".ts", ".tsx"]) {
      require.extensions[extension] = (module, filename) =>
        module._compile(
          typescript.transpileModule(fs.readFileSync(filename, "utf8"), {
            compilerOptions: {
              module: typescript.ModuleKind.CommonJS,
              jsx: typescript.JsxEmit.ReactJSX,
              esModuleInterop: true,
            },
          }).outputText,
          filename,
        );
    }
    let savedState;
    let panelSettings;
    const context = {
      panelElement: {},
      initialState: {
        manualMode: true, fontSize: 24, useNasalization: false, useNasalizationMonoNumeric: false,
      },
      subscribe() {},
      watch() {},
      saveState(state) { savedState = state; },
      updatePanelSettingsEditor(settings) { panelSettings = settings; },
    };
    const init = require("../src/BatteryPanel.tsx").initBatteryPanel;
    const cleanup = init(context);
    const stateAppearance = require("../src/BatteryViews.tsx").batteryStateAppearance;
    assert.equal(stateAppearance("Discharging").banner, "#ffbf00");
    const currentBar = find(root.committed, (node) => node.props?.["aria-label"] === "Pack current bar");
    assert.ok(find(currentBar, (node) => node.props?.style?.background === "#ffbf00"));
    const normalFont = '"Cascadia Code", "IBM Plex Mono", monospace';
    const selectedFont = `"RAD Nasalization MonoNumeric", ${normalFont}`;
    const cell = () => find(root.committed, (node) => node.props?.accessibleLabel === "Cell 1 voltage");
    const live = () => find(root.committed, (node) => node.type?.name === "BatteryLiveReadouts");
    assert.equal(panelSettings.nodes.appearance.fields.useNasalization, undefined);
    assert.equal(panelSettings.nodes.appearance.fields.useNasalizationMonoNumeric, undefined);
    assert.equal(savedState.useNasalization, undefined);
    assert.equal(savedState.useNasalizationMonoNumeric, undefined);
    assert.equal(savedState.fontSize, 24);
    assert.equal(live().props.numberFontFamily, selectedFont);
    const labelFont = live().props.fontFamily;
    assert.equal(labelFont, `"RAD Nasalization", ${normalFont}`);
    assert.equal(cell().props.fontFamily, selectedFont);
    const liveView = live().type(live().props);
    const temperatureCard = find(liveView, (node) => node.props?.title === "Temperature & Voltage");
    assert.ok(temperatureCard.props.readings.some((reading) => reading.name === "BMS Temp"));
    assert.ok(!temperatureCard.props.readings.some((reading) => reading.name === "Onboard Temp"));
    const card = find(liveView, (node) => node.type?.name === "LiveReadoutCard");
    const cardView = renderChild(card);
    const numeric = find(cardView, (node) => node.type?.name === "Readout" && node.props.name === "SOC");
    const numericView = numeric.type(numeric.props);
    assert.equal(find(numericView, (node) => node.props?.accessibleLabel?.startsWith("SOC:")).props.fontFamily, selectedFont);
    for (const [value, unit, expected] of [
      [0, "%", "0.00"], [1.234, "V", "1.23"], [9.999, "A", "10.0"],
      [99.96, "C", "100"], [0.0099, "V", "UND"], [999.5, "A", "OVR"],
    ]) {
      const view = numeric.type({ ...numeric.props, value, unit });
      assert.ok(find(view, node => node.props?.accessibleLabel === `SOC: ${expected}`));
    }
    const text = find(cardView, (node) => node.type?.name === "Readout" && node.props.name === "State");
    const textView = text.type(text.props);
    assert.equal(find(textView, (node) => node.props?.accessibleLabel?.startsWith("State:")).props.fontFamily, labelFont);
    const expanded = renderChild(card, "SOC");
    assert.equal(find(expanded, (node) => node.props?.accessibleLabel?.startsWith("SOC:")).props.fontFamily, selectedFont);

    const next = () => find(root.committed, (node) => node.props?.["aria-label"] === "Next Battery Page");
    next().props.onClick();
    root.flush();
    next().props.onClick();
    root.flush();
    const events = find(root.committed, (node) => node.type?.name === "BatteryEventsView");
    const eventView = events.type(events.props);
    const eventTime = find(eventView, (node) => node.type === "span" && node.props.children === "1d 01:01:01");
    assert.equal(eventTime.props.style.fontFamily, selectedFont);
    const stats = find(eventView, (node) => node.type?.name === "BatteryStatistics");
    const statsView = renderChild(stats);
    const stat = find(statsView, (node) => node.type?.name === "Readout" && node.props.name === "Total Energy");
    assert.equal(find(stat.type(stat.props), (node) => node.props?.accessibleLabel?.startsWith("Total Energy:")).props.fontFamily, selectedFont);
    const countStat = find(statsView, node => node.type?.name === "Readout" && node.props.name === "Charging Count");
    assert.ok(find(countStat.type(countStat.props), node => node.props?.accessibleLabel === "Charging Count: 1234"));
    const timeStat = find(statsView, (node) => node.type?.name === "Readout" && node.props.name === "Last Cleared / BMS Time");
    assert.equal(find(timeStat.type(timeStat.props), (node) => node.props?.accessibleLabel?.startsWith("Last Cleared / BMS Time:")).props.fontFamily, selectedFont);
    const resetStat = find(statsView, (node) => node.type?.name === "Readout" && node.props.name === "Last Reset");
    assert.equal(find(resetStat.type(resetStat.props), (node) => node.props?.accessibleLabel?.startsWith("Last Reset:")).props.fontFamily, labelFont);

    cleanup();
    slots.length = 0;
    const restored = { ...context, initialState: savedState };
    const cleanupRestored = init(restored);
    assert.equal(panelSettings.nodes.appearance.fields.useNasalizationMonoNumeric, undefined);
    assert.equal(savedState.fontSize, 24);
    assert.equal(find(root.committed, (node) => node.type?.name === "BatteryEventsView").props.numberFontFamily, selectedFont);
    cleanupRestored();
  } finally {
    dispatcher.current = null;
    Module._load = originalLoad;
    require.extensions[".ts"] = originalTs;
    require.extensions[".tsx"] = originalTsx;
  }
});
