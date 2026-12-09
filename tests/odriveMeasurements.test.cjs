const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  MEASUREMENT_AVERAGE_WINDOW_MS,
  newMeasurementHistory,
  smoothMeasurements,
} = require("../src/odriveMeasurements.ts");

test("smooths numeric telemetry with a time-based moving average", () => {
  const history = newMeasurementHistory();
  assert.deepEqual(smoothMeasurements(history, 0, { vel_estimate: 0 }), { vel_estimate: 0 });
  assert.deepEqual(smoothMeasurements(history, 100, { vel_estimate: 10 }), {
    vel_estimate: 5,
  });
  assert.deepEqual(smoothMeasurements(history, 200, { vel_estimate: 20 }), {
    vel_estimate: 10,
  });
  assert.equal(
    smoothMeasurements(history, 2 * MEASUREMENT_AVERAGE_WINDOW_MS + 1, {
      vel_estimate: 40,
    }).vel_estimate,
    40,
  );
});

test("leaves error flags untouched and resets a measurement average on missing data or seek", () => {
  const history = newMeasurementHistory();
  assert.deepEqual(smoothMeasurements(history, 100, { pos_estimate: 2, active_errors: 8 }), {
    pos_estimate: 2,
  });
  assert.deepEqual(smoothMeasurements(history, 200, { pos_estimate: 4, active_errors: 0 }), {
    pos_estimate: 3,
  });
  assert.deepEqual(smoothMeasurements(history, 250, { active_errors: 0 }), {});
  assert.deepEqual(smoothMeasurements(history, 300, { pos_estimate: 9 }), {
    pos_estimate: 9,
  });
  assert.deepEqual(smoothMeasurements(history, 50, { pos_estimate: 12 }), {
    pos_estimate: 12,
  });
});

test("keeps the window boundary and replaces duplicate timestamps", () => {
  const history = newMeasurementHistory();
  smoothMeasurements(history, 0, { vel_estimate: 2 });
  smoothMeasurements(history, 300, { vel_estimate: 4 });
  assert.equal(smoothMeasurements(history, 300, { vel_estimate: 8 }).vel_estimate, 5);
  assert.equal(smoothMeasurements(history, 301, { vel_estimate: 10 }).vel_estimate, 9);
  assert.equal(smoothMeasurements(history, 601, { vel_estimate: 12 }).vel_estimate, 11);
});

test("handles invalid fields, backward time, and large values after expiry", () => {
  const history = newMeasurementHistory();
  smoothMeasurements(history, 0, { pos_estimate: 1e20, vel_estimate: 1 });
  smoothMeasurements(history, 1, { pos_estimate: 1, vel_estimate: NaN });
  assert.equal(smoothMeasurements(history, 301, { pos_estimate: 1 }).pos_estimate, 1);
  assert.deepEqual(smoothMeasurements(history, 302, { vel_estimate: 7 }), { vel_estimate: 7 });
  assert.deepEqual(smoothMeasurements(history, 2, { vel_estimate: 3 }), { vel_estimate: 3 });
  assert.deepEqual(smoothMeasurements(history, NaN, { vel_estimate: 9 }), {});
  assert.deepEqual(smoothMeasurements(history, 3, { vel_estimate: 5 }), { vel_estimate: 4 });

  const overflow = newMeasurementHistory();
  smoothMeasurements(overflow, 0, { pos_estimate: Number.MAX_VALUE });
  assert.equal(
    smoothMeasurements(overflow, 1, { pos_estimate: Number.MAX_VALUE }).pos_estimate,
    Infinity,
  );
  assert.equal(smoothMeasurements(overflow, 301, { pos_estimate: 1 }).pos_estimate, Number.MAX_VALUE / 2);
});

test("matches the moving average across a long stream and compacts expired points", () => {
  const history = newMeasurementHistory();
  let expected = [];
  for (let time = 0; time < 10000; time++) {
    const value = (time % 17) - 8;
    expected = expected.filter((point) => point.time >= time - MEASUREMENT_AVERAGE_WINDOW_MS);
    expected.push({ time, value });
    const average = expected.reduce((sum, point) => sum + point.value, 0) / expected.length;
    assert.equal(smoothMeasurements(history, time, { vel_estimate: value }).vel_estimate, average);
  }
  const queue = history.fields.vel_estimate;
  assert.ok(queue.points.length <= 2 * (MEASUREMENT_AVERAGE_WINDOW_MS + 1));
});

test("renders committed telemetry, switches saved measurement units, and completes frames on unmount", () => {
  const fs = require("node:fs");
  const Module = require("node:module");
  const React = require("react");
  const typescript = require("typescript");
  const dispatcher = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
  const originalLoad = Module._load;
  const originalTs = require.extensions[".ts"];
  const originalTsx = require.extensions[".tsx"];
  const originalWindow = global.window;
  const originalNow = Date.now;
  const intervals = new Map();
  let nextInterval = 0;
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
    useCallback(fn, deps) {
      return this.useMemo(() => fn, deps);
    },
    useEffect: effect,
    useLayoutEffect: effect,
  };
  const root = {
    render(element) {
      this.element = element;
      dirty = true;
      this.flush();
    },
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
    unmount() {
      slots.forEach((slot) => {
        if (slot?.cleanup) {
          const cleanup = slot.cleanup;
          slot.cleanup = undefined;
          cleanup();
        }
      });
    },
  };
  const hasText = (node, text) => {
    if (Array.isArray(node)) {
      return node.some((child) => hasText(child, text));
    }
    return (
      node != undefined &&
      typeof node === "object" &&
      (node.props?.text === text || hasText(node.props?.children, text))
    );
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
  const unitButtons = (kind = "Velocity") =>
    findAll(root.committed, (node) => node.type === "button" &&
      node.props["aria-label"]?.startsWith(`${kind} units:`));
  const button = (label) =>
    findAll(root.committed, (node) => node.type === "button" &&
      node.props["aria-label"]?.startsWith(label))[0];
  try {
    Module._load = function (request, ...args) {
      if (request === "./bundledFonts") {
        return { useBundledFont: (_doc, kind) =>
          `"RAD Nasalization${kind === "numeric" ? " MonoNumeric" : ""}", "Cascadia Code", "IBM Plex Mono", monospace` };
      }
      return request === "react-dom/client" ? { createRoot: () => root } : originalLoad.call(this, request, ...args);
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
    global.window = {
      setTimeout: () => 1,
      clearTimeout() {},
      setInterval(tick, delay) {
        intervals.set(++nextInterval, { tick, delay });
        return nextInterval;
      },
      clearInterval(id) { intervals.delete(id); },
    };
    let savedState;
    let panelSettings;
    const context = {
      panelElement: {},
      initialState: { useNasalization: false, useNasalizationMonoNumeric: false },
      subscribe() {},
      watch() {},
      saveState(state) { savedState = state; },
      updatePanelSettingsEditor(settings) { panelSettings = settings; },
    };
    const cleanup = require("../src/ODrivePanel.tsx").initODrivePanel(context);
    const calls = [];
    context.onRender(
      {
        currentFrame: ["/pitch/odrv1", "/pitch/odrv2", "/roll/odrv1", "/roll/odrv2"].map(
          (prefix, index) => ({
            topic: `${prefix}/odrive_status_advanced`,
            receiveTime: { sec: 1, nsec: 0 },
            message: {
              pos_estimate: [42, 0, 1, -1][index],
              vel_estimate: [-0.5, 0, 1, "bad"][index],
              fet_temperature: [0, -40, undefined, "bad"][index],
              motor_temperature: 100,
              axis_state: 8,
              active_errors: 0,
              disarm_reason: 0,
            },
          }),
        ),
      },
      () => calls.push(["frame", hasText(root.committed, "42.0") && hasText(root.committed, "rev")]),
    );
    assert.deepEqual(calls, []);
    assert.equal(hasText(root.committed, "42.0"), false);
    root.flush();
    assert.deepEqual(calls, [["frame", true]]);
    const measurementRows = findAll(root.committed, (node) =>
      node.props?.["data-odrive-measurement-row"] !== undefined);
    assert.equal(measurementRows.length, 24);
    const readouts = measurementRows.flatMap((row) =>
      findAll(row, (node) => typeof node.props?.text === "string"));
    assert.equal(readouts.length, 72);
    assert.equal(new Set(readouts.map((node) => node.props.maxFontSize)).size, 1);
    assert.equal(readouts[0].props.maxFontSize, 15.6);
    assert.ok(readouts.every((node) => node.props.minFontSize === undefined));
    const fallbackFont = '"Cascadia Code", "IBM Plex Mono", monospace';
    const selectedNumberFont = `"RAD Nasalization MonoNumeric", ${fallbackFont}`;
    const labelFont = `"RAD Nasalization", ${fallbackFont}`;
    assert.equal(panelSettings.nodes.appearance.fields.useNasalization, undefined);
    assert.equal(panelSettings.nodes.appearance.fields.useNasalizationMonoNumeric, undefined);
    assert.equal(savedState.useNasalization, undefined);
    assert.equal(savedState.useNasalizationMonoNumeric, undefined);
    assert.equal(readouts[0].props.fontFamily, labelFont);
    assert.equal(readouts[1].props.fontFamily, selectedNumberFont);
    assert.equal(readouts[2].props.fontFamily, labelFont);
    panelSettings.actionHandler({ action: "update", payload: {
      path: ["appearance", "fontSize"], input: "number", value: 36,
    } });
    root.flush();
    const resizedReadouts = findAll(root.committed, (node) =>
      node.props?.["data-odrive-measurement-row"] !== undefined).flatMap((row) =>
      findAll(row, (node) => typeof node.props?.text === "string"));
    assert.ok(resizedReadouts.every((node) =>
      Math.abs(node.props.maxFontSize - 21.6) < 1e-9 && node.props.minFontSize === undefined));
    panelSettings.actionHandler({ action: "update", payload: {
      path: ["appearance", "fontSize"], input: "number", value: 26,
    } });
    root.flush();
    assert.equal(savedState.positionUnit, "rev");
    assert.equal(savedState.temperatureUnit, "\u00b0C");
    unitButtons("Position")[0].props.onClick();
    root.flush();
    assert.equal(savedState.positionUnit, "rad");
    assert.ok(button("Expand STEER 1: MOTION POSITION: 6.28 rad"));
    unitButtons("Position")[0].props.onClick();
    root.flush();
    assert.equal(savedState.positionUnit, "deg");
    assert.ok(button("Expand STEER 1: MOTION POSITION: 360 deg"));
    assert.ok(button("Expand STEER 2: MOTION POSITION: -360 deg"));
    unitButtons("Position")[0].props.onClick();
    root.flush();
    assert.equal(savedState.positionUnit, "rev");
    assert.equal(savedState.velocityUnit, "rps");
    assert.equal(unitButtons().length, 4);
    assert.equal(hasText(root.committed, "-0.50"), true);
    unitButtons()[0].props.onClick();
    root.flush();
    assert.equal(savedState.velocityUnit, "rpm");
    assert.ok(unitButtons().every((node) => node.props["aria-label"].includes("units: rpm")));
    assert.equal(hasText(root.committed, "-30.0"), true);
    assert.equal(hasText(root.committed, "60.0"), true);
    assert.ok(button("Expand DRIVE 2: MOTION VELOCITY: 0.00 rpm"));
    assert.equal(hasText(root.committed, "INVALID"), true);
    const settings = { action: "update", payload: {
      path: ["measurements", "velocityUnit"], input: "select", value: "rps",
    }};
    panelSettings.actionHandler(settings);
    root.flush();
    assert.equal(savedState.velocityUnit, "rps");
    assert.equal(hasText(root.committed, "-0.50"), true);
    panelSettings.actionHandler({ ...settings, payload: { ...settings.payload, value: "rpm" } });
    root.flush();
    assert.equal(savedState.velocityUnit, "rpm");
    button("Expand DRIVE 1: MOTION VELOCITY").props.onClick();
    root.flush();
    assert.ok(button("Restore DRIVE 1 status readouts from MOTION / VELOCITY"));
    assert.ok(findAll(root.committed, (node) =>
      node.props?.accessibleLabel === "DRIVE 1: MOTION / VELOCITY -30.0" &&
      node.props.fontFamily === selectedNumberFont).length);
    unitButtons()[0].props.onClick();
    root.flush();
    assert.equal(savedState.velocityUnit, "rps");
    assert.equal(hasText(root.committed, "-0.50"), true);
    button("Restore DRIVE 1 status readouts from MOTION / VELOCITY").props.onClick();
    root.flush();
    button("Graph DRIVE 1 MOTION VELOCITY").props.onClick();
    root.flush();
    let chart = findAll(root.committed, (node) => node.type?.name === "ODriveChart")[0];
    assert.equal(chart.props.unit, "rps");
    assert.equal(chart.props.numberFontFamily, selectedNumberFont);
    assert.equal(chart.props.showAlignmentBounds, false);
    assert.equal(panelSettings.nodes.developer.fields.showGraphAlignmentBounds.value, false);
    const beforeGuides = structuredClone(chart.props.samples);
    panelSettings.actionHandler({ action: "update", payload: {
      path: ["developer", "showGraphAlignmentBounds"], input: "boolean", value: true,
    } });
    root.flush();
    chart = findAll(root.committed, (node) => node.type?.name === "ODriveChart")[0];
    assert.equal(savedState.showGraphAlignmentBounds, true);
    assert.equal(chart.props.showAlignmentBounds, true);
    assert.deepEqual(chart.props.samples, beforeGuides);
    const graphProps = () => chart.type(chart.props).props.children.props;
    assert.equal(graphProps().numberFontFamily, selectedNumberFont);
    assert.equal(graphProps().traces.length, 1);
    const recorded = structuredClone(chart.props.samples);
    chart.props.onUnitClick();
    root.flush();
    chart = findAll(root.committed, (node) => node.type?.name === "ODriveChart")[0];
    assert.equal(chart.props.unit, "rpm");
    assert.equal(chart.props.value, "-30.0");
    assert.deepEqual(chart.props.samples, recorded);
    assert.equal(graphProps().traces[0].samples[0].values.value, -30);
    chart.props.onClose();
    root.flush();
    button("Graph DRIVE 1 MOTION POSITION").props.onClick();
    root.flush();
    chart = findAll(root.committed, (node) => node.type?.name === "ODriveChart")[0];
    chart.props.onUnitClick();
    root.flush();
    chart = findAll(root.committed, (node) => node.type?.name === "ODriveChart")[0];
    assert.equal(chart.props.unit, "rad");
    assert.equal(chart.props.value, "264");
    assert.deepEqual(chart.props.samples, recorded);
    assert.equal(graphProps().traces[0].samples[0].values.value, 84 * Math.PI);
    chart.props.onUnitClick();
    root.flush();
    assert.equal(savedState.positionUnit, "deg");
    chart.props.onClose();
    root.flush();
    button("DRIVE 1 next page").props.onClick();
    root.flush();
    button("Show DRIVE 1 page on all drives").props.onClick();
    root.flush();
    assert.equal(unitButtons("Temperature").length, 8);
    unitButtons("Temperature")[0].props.onClick();
    root.flush();
    assert.equal(savedState.temperatureUnit, "\u00b0F");
    assert.ok(button("Expand DRIVE 1: TEMPERATURE FET: 32.0 \u00b0F"));
    assert.ok(button("Expand DRIVE 1: TEMPERATURE MOTOR: 212 \u00b0F"));
    assert.ok(button("Expand DRIVE 2: TEMPERATURE FET: -40.0 \u00b0F"));
    assert.ok(findAll(root.committed, (node) =>
      node.props?.accessibleLabel === "STEER 1: TEMPERATURE FET: -- \u00b0F").length);
    assert.ok(findAll(root.committed, (node) =>
      node.props?.accessibleLabel === "STEER 2: TEMPERATURE FET: INVALID \u00b0F").length);
    button("Graph DRIVE 1 TEMPERATURE FET").props.onClick();
    root.flush();
    chart = findAll(root.committed, (node) => node.type?.name === "ODriveChart")[0];
    assert.equal(chart.props.value, "32.0");
    assert.equal(graphProps().traces[0].samples[0].values.value, 32);
    chart.props.onUnitClick();
    root.flush();
    chart = findAll(root.committed, (node) => node.type?.name === "ODriveChart")[0];
    assert.equal(chart.props.unit, "\u00b0C");
    assert.equal(chart.props.value, "0.00");
    assert.deepEqual(chart.props.samples, recorded);
    for (const [key, value] of [["temperatureUnit", "\u00b0F"], ["positionUnit", "rad"]]) {
      panelSettings.actionHandler({ action: "update", payload: {
        path: ["measurements", key], input: "select", value,
      }});
      root.flush();
      assert.equal(savedState[key], value);
    }
    context.onRender({}, () => calls.push(["empty"]));
    context.onRender({}, () => calls.push(["empty2"]));
    assert.equal(calls.length, 1);
    root.flush();
    assert.deepEqual(calls.slice(1), [["empty"], ["empty2"]]);
    context.onRender({}, () => calls.push(["cleanup"]));
    cleanup();
    assert.deepEqual(calls.at(-1), ["cleanup"]);
    assert.equal(calls.length, 4);
    assert.equal(context.onRender, undefined);
    slots.length = 0;
    const restoredContext = { ...context, initialState: savedState };
    const cleanupRestored = require("../src/ODrivePanel.tsx").initODrivePanel(restoredContext);
    assert.equal(savedState.showGraphAlignmentBounds, true);
    assert.equal(panelSettings.nodes.developer.fields.showGraphAlignmentBounds.value, true);
    assert.equal(savedState.velocityUnit, "rpm");
    assert.equal(savedState.positionUnit, "rad");
    assert.equal(savedState.temperatureUnit, "\u00b0F");
    assert.equal(savedState.fontSize, 26);
    assert.equal(panelSettings.nodes.appearance.fields.useNasalizationMonoNumeric, undefined);
    let simulatedTime = 1000000;
    Date.now = () => simulatedTime;
    for (const [key, value] of [["manualMode", true], ["pitch1", "running"], ["simulate", true]]) {
      panelSettings.actionHandler({ action: "update", payload: {
        path: ["developer", key], input: typeof value === "boolean" ? "boolean" : "select", value,
      }});
    }
    root.flush();
    const animation = [...intervals.values()].find((timer) => timer.delay === 25);
    assert.ok(animation, "animated status and graph samples must update every 25 ms");
    button("DRIVE 1 previous page").props.onClick();
    root.flush();
    button("Graph DRIVE 1 MOTION POSITION").props.onClick();
    root.flush();
    assert.equal(button("Graph MOTION / POSITION on all drive quadrants"), undefined);
    const charts = () => findAll(root.committed, (node) => node.type?.name === "ODriveChart");
    assert.equal(charts()[0].props.title, "Position");
    charts()[0].props.onTitleClick();
    root.flush();
    for (let tick = 0; tick < 20; tick++) {
      simulatedTime += 25;
      animation.tick();
      root.flush();
    }
    assert.equal(charts().length, 4);
    const smoothSamples = charts()[0].props.samples;
    assert.equal(smoothSamples.length, 21);
    assert.equal(new Set(smoothSamples.map((sample) => sample.values.pos_estimate)).size, 21);
    for (let i = 1; i < smoothSamples.length; i++) {
      assert.equal(smoothSamples[i].time - smoothSamples[i - 1].time, 25);
      assert.ok(Math.abs(
        smoothSamples[i].values.pos_estimate - smoothSamples[i - 1].values.pos_estimate,
      ) < 0.06);
    }
    charts()[0].props.onTogglePause();
    root.flush();
    const pausedValue = charts()[0].props.value;
    simulatedTime += 1000;
    animation.tick();
    root.flush();
    assert.ok(charts().every((chart) => chart.props.paused && chart.props.now === 1000500));
    assert.deepEqual(charts()[0].props.samples, smoothSamples);
    assert.notEqual(charts()[0].props.value, pausedValue, "live readout must continue while paused");
    charts()[2].props.onTogglePause();
    root.flush();
    simulatedTime += 25;
    animation.tick();
    root.flush();
    assert.ok(charts().every((chart) => !chart.props.paused &&
      chart.props.samples.at(-1).breakBefore));
    simulatedTime = 1015000;
    animation.tick();
    root.flush();
    assert.equal(charts()[0].props.samples[0].time, 1000000, "retain history for 15-second zoom");
    simulatedTime += 25;
    animation.tick();
    root.flush();
    assert.equal(charts()[0].props.samples[0].time, 1000025);
    cleanupRestored();
    assert.equal(intervals.size, 0);
  } finally {
    dispatcher.current = null;
    Module._load = originalLoad;
    require.extensions[".ts"] = originalTs;
    require.extensions[".tsx"] = originalTsx;
    global.window = originalWindow;
    Date.now = originalNow;
  }
});
