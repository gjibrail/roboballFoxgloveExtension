const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const Module = require("node:module");
const React = require("react");
const typescript = require("typescript");

test("preserves saved settings and displays configured temperature and signed angle", async () => {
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
      if (!slots[index] || changed(slots[index].deps, deps)) slots[index] = { value: fn(), deps };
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
  const find = (node, predicate) => {
    if (Array.isArray(node)) return node.map((item) => find(item, predicate)).find(Boolean);
    if (!node || typeof node !== "object") return undefined;
    return predicate(node) ? node : find(node.props?.children, predicate);
  };
  try {
    Module._load = function (request, ...args) {
      if (request === "react-dom/client") return { createRoot: () => root };
      if (request === "./bundledFonts") return { useBundledFont: (_doc, kind) => kind };
      return originalLoad.call(this, request, ...args);
    };
    for (const extension of [".ts", ".tsx"]) {
      require.extensions[extension] = (module, filename) =>
        module._compile(
          typescript.transpileModule(fs.readFileSync(filename, "utf8"), {
            compilerOptions: {
              module: typescript.ModuleKind.CommonJS,
              jsx: typescript.JsxEmit.ReactJSX,
              target: typescript.ScriptTarget.ES2022,
            },
          }).outputText,
          filename,
        );
    }
    let settings;
    let saved;
    let subscribed;
    const context = {
      panelElement: {},
      initialState: { manualMode: true, manualSpeed: -12.34, manualAngle: -81.2, manualTemp: -10, angleMode: "steer", tickCounts: { speed: 9, cpuTemp: 0, temp: 100 } },
      subscribe(topics) { subscribed = topics; },
      watch() {},
      saveState(state) { saved = state; },
      updatePanelSettingsEditor(editor) { settings = editor; },
    };
    const cleanup = require("../src/MFDPanel.tsx").initMFDPanel(context);
    const gaugeValues = () => find(root.committed, (node) => node.type?.name === "MFDGauges").props.values;
    const set = (group, key, value) => {
      settings.actionHandler({ action: "update", payload: { path: [group, key], value } });
      root.flush();
    };
    assert.equal(gaugeValues().speed.value, 12.34);
    assert.equal(gaugeValues().angle.value, -81.2);
    assert.deepEqual([gaugeValues().angle.min, gaugeValues().angle.max], [-90, 135]);
    assert.equal(gaugeValues().temp.value, -10);
    assert.deepEqual([gaugeValues().temp.min, gaugeValues().temp.max], [-20, 50]);
    assert.equal(gaugeValues().gear.max, 9);
    assert.equal(gaugeValues().speed.tickCount, 9);
    assert.equal(gaugeValues().cpuTemp.tickCount, 0);
    assert.equal(gaugeValues().temp.tickCount, 6);
    for (const key of ["mode", "temperatureUnit", "speedUnit", "angleUnit", "angleMode", "pressureMode"]) {
      assert.equal(settings.nodes.display.fields[key], undefined);
    }
    for (const [key, value] of [["mode", "graph"], ["temperatureUnit", "F"], ["speedUnit", "m/s"], ["angleMode", "drive"], ["pressureMode", "true"]]) {
      set("display", key, value);
    }
    assert.deepEqual([saved.mode, saved.temperatureUnit, saved.speedUnit, saved.angleMode, saved.pressureMode],
      ["navigation", "C", "mph", "steer", "pressure"]);
    assert.equal(settings.nodes.ticks.fields.gear, undefined);
    set("ticks", "angle", 3);
    set("ticks", "cpuTemp", 5);
    assert.equal(saved.tickCounts.angle, 3);
    assert.equal(gaugeValues().angle.tickCount, 3);
    assert.equal(gaugeValues().cpuTemp.tickCount, 5);
    for (const invalid of [-1, 1, 2.5, 41, Infinity, "3"]) {
      set("ticks", "speed", invalid);
      assert.match(settings.nodes.ticks.fields.speed.error, /whole number/);
      assert.equal(saved.tickCounts.speed, 9);
    }
    set("ticks", "speed", 2);
    assert.equal(settings.nodes.ticks.fields.speed.error, undefined);
    assert.equal(gaugeValues().speed.tickCount, 2);
    const gauges = () => find(root.committed, (node) => node.type?.name === "MFDGauges");
    const verticalGauges = () => find(root.committed, (node) => node.type?.name === "MFDVerticalGauges");
    assert.deepEqual(saved.gaugeSlots, ["speed", "steer", "temp", "pressure", "voltage", "current"]);
    assert.equal(settings.nodes.slots.fields["0"].label, "Position 1");
    set("slots", "2", "drive");
    set("slots", "4", "pressure");
    gauges().props.onToggleGaugeMode("pressure", 4);
    root.flush();
    assert.deepEqual([saved.gaugeSlots[3], saved.gaugeSlots[4]], ["pressure", "truePressure"]);
    assert.equal(settings.nodes.slots.fields["4"].value, "pressure");
    assert.ok(!settings.nodes.slots.fields["4"].options.some((option) => option.value === "truePressure"));
    set("slots", "5", "steer");
    set("slots", "5", "not-a-gauge");
    assert.equal(saved.gaugeSlots[5], "steer");
    set("developer", "manualDriveAngle", 17);
    assert.equal(gauges().props.slotValues.drive.value, 17);
    assert.equal(gauges().props.slotValues.steer.value, -81.2);
    set("developer", "manualSteerCommand", 45);
    gauges().props.onToggleAngle();
    root.flush();
    assert.equal(saved.angleUnit, "rad");
    assert.ok(Math.abs(gauges().props.slotValues.steer.value - (-81.2 * Math.PI / 180)) < 1e-10);
    assert.ok(Math.abs(gauges().props.slotValues.steer.commandValue - Math.PI / 4) < 1e-10);
    assert.ok(Math.abs(gauges().props.slotValues.drive.value - 17 * Math.PI / 180) < 1e-10);
    assert.deepEqual([gauges().props.slotValues.steer.min, gauges().props.slotValues.steer.max], [-1.6, 2.4]);
    assert.equal(gauges().props.slotValues.steer.unit, "rad");
    gauges().props.onToggleAngle();
    root.flush();
    assert.equal(saved.angleUnit, "deg");
    assert.equal(gauges().props.slotValues.steer.value, -81.2);
    const requestFrame = global.requestAnimationFrame;
    const cancelFrame = global.cancelAnimationFrame;
    global.requestAnimationFrame = () => 1;
    global.cancelAnimationFrame = () => {};
    try {
      set("developer", "simulateGauges", true);
      const { sampleMFDGauges } = require("../src/mfdSimulation.ts");
      for (const mode of ["drive", "steer"]) {
        assert.equal(gauges().props.slotValues[mode].value, sampleMFDGauges(0).angle);
        assert.equal(gauges().props.slotValues[mode].commandValue, sampleMFDGauges(0).angleCommand);
      }
      set("developer", "simulateGauges", false);
      assert.equal(gauges().props.slotValues.steer.commandValue, 45);
    } finally {
      global.requestAnimationFrame = requestFrame;
      global.cancelAnimationFrame = cancelFrame;
    }
    assert.notEqual(gauges().props.slotValues.pressure.value, gauges().props.slotValues.truePressure.value);
    gauges().props.onToggleGaugeMode("angle", 2);
    root.flush();
    assert.deepEqual([saved.gaugeSlots[1], saved.gaugeSlots[2], saved.gaugeSlots[5]], ["steer", "steer", "steer"]);
    gauges().props.onToggle(0);
    root.flush();
    assert.equal(gauges().props.focused, 0);
    assert.equal(verticalGauges(), undefined);
    gauges().props.onToggle(0);
    root.flush();
    set("slots", "2", "temp");
    set("slots", "4", "voltage");
    set("slots", "5", "current");
    set("developer", "manualDriveAngle", 42);
    gauges().props.onToggleGaugeMode("angle");
    root.flush();
    assert.equal(saved.angleMode, "drive");
    assert.equal(gaugeValues().angle.value, 42);
    gauges().props.onToggleGaugeMode("angle");
    root.flush();
    assert.equal(gaugeValues().angle.value, -81.2);
    gauges().props.onToggleSpeed();
    root.flush();
    assert.equal(saved.speedUnit, "m/s");
    assert.ok(Math.abs(gaugeValues().speed.value - 12.34 * 0.44704) < 1e-10);
    assert.equal(gaugeValues().speed.max, 15);
    gauges().props.onToggleSpeed();
    root.flush();
    gauges().props.onToggleGaugeMode("pressure");
    root.flush();
    assert.equal(saved.pressureMode, "true");
    assert.ok(Math.abs(gaugeValues().pressure.value - ((3 + 14.6959487755134) * 293.15 / 263.15 - 14.6959487755134)) < 1e-10);
    set("developer", "manualTemp", -273.15);
    assert.equal(gaugeValues().pressure.status, "invalid");
    set("developer", "manualTemp", -10);
    gauges().props.onToggleGaugeMode("pressure");
    root.flush();
    gauges().props.onToggle("speed");
    root.flush();
    assert.equal(gauges().props.focused, "speed");
    assert.equal(verticalGauges(), undefined);
    gauges().props.onToggle("speed");
    root.flush();
    assert.equal(gauges().props.focused, undefined);
    verticalGauges().props.onToggle("gear");
    root.flush();
    assert.equal(verticalGauges().props.focused, "gear");
    assert.equal(gauges().props.referenceOnly, true);
    verticalGauges().props.onToggle("gear");
    root.flush();
    assert.equal(verticalGauges().props.focused, undefined);
    assert.equal(saved.roboBallNumber, "4");
    const banner = () => find(root.committed, (node) => node.props?.text?.includes("MULTI-FUNCTION DISPLAY"));
    assert.equal(banner().props.text, "RB4 MULTI-FUNCTION DISPLAY");
    const nextPage = () => find(root.committed, (node) => node.type === "button" && node.props["aria-label"] === "Next MFD page");
    nextPage().props.onClick();
    root.flush();
    assert.equal(saved.mode, "graph");
    nextPage().props.onClick();
    root.flush();
    assert.equal(saved.mode, "navigation");
    set("display", "roboBallNumber", "2");
    assert.equal(banner().props.text, "RB2 MULTI-FUNCTION DISPLAY");
    assert.equal(settings.nodes.gauges.fields.tempPath.value, "/vectornav/temperature.temperature");
    assert.equal(settings.nodes.gauges.fields.steerPath.value, "/meas/robot_states.position[4]");
    assert.equal(settings.nodes.gauges.fields.drivePath.value, "/meas/robot_states.position[3]");
    assert.equal(settings.nodes.gauges.fields.steerCommandPath.value, "/cmd/robot_states.position[4]");
    assert.equal(settings.nodes.gauges.fields.driveCommandPath.value, "/cmd/robot_states.position[3]");
    assert.equal(settings.nodes.gauges.fields.steer1Path, undefined);
    assert.deepEqual(subscribed, []);
    const sectionButton = (name) => find(root.committed, (node) => node.type === "button" && node.props["aria-label"] === name);
    sectionButton("Expand Gauges section").props.onClick();
    root.flush();
    assert.equal(find(root.committed, (node) => node.type?.name === "MFDLeft"), undefined);
    assert.ok(gauges());
    sectionButton("Restore Gauges section").props.onClick();
    root.flush();
    sectionButton("Expand Navigation section").props.onClick();
    root.flush();
    assert.ok(find(root.committed, (node) => node.type?.name === "MFDLeft"));
    assert.equal(gauges(), undefined);
    sectionButton("Restore Navigation section").props.onClick();
    root.flush();
    gauges().props.onToggleTemperature();
    root.flush();
    assert.equal(saved.temperatureUnit, "F");
    assert.equal(gaugeValues().temp.value, 14);
    assert.equal(gauges().props.focused, undefined);
    verticalGauges().props.onToggleTemperature();
    root.flush();
    assert.equal(saved.temperatureUnit, "C");
    assert.equal(gaugeValues().temp.value, -10);
    assert.equal(settings.nodes.ranges.fields.angleMax, undefined);
    set("ranges", "cpuTempMin", -10);
    set("ranges", "cpuTempMax", 50);
    gauges().props.onToggleTemperature();
    root.flush();
    assert.deepEqual(saved.ranges.cpuTemp, { min: -10, max: 50 });
    assert.deepEqual([gaugeValues().cpuTemp.min, gaugeValues().cpuTemp.max], [10, 125]);
    assert.deepEqual([gaugeValues().temp.value, gaugeValues().temp.min, gaugeValues().temp.max], [14, -5, 125]);
    set("ranges", "speedMin", 40);
    assert.match(settings.nodes.ranges.fields.speedMin.error, /Minimum must be less/);
    assert.equal(gaugeValues().speed.min, 40);
    set("ranges", "speedMax", 50);
    assert.equal(settings.nodes.ranges.fields.speedMax.error, undefined);
    set("ranges", "speedMax", Infinity);
    assert.match(settings.nodes.ranges.fields.speedMax.error, /finite number/);
    assert.equal(saved.ranges.speed.max, 50);
    set("ranges", "speedMax", 50);
    set("developer", "manualMode", false);
    assert.ok(subscribed.some(({ topic }) => topic === "/vectornav/temperature"));
    context.onRender({
      currentFrame: [{ topic: "/vectornav/temperature", message: { temperature: 10 }, receiveTime: { sec: 1, nsec: 0 } }],
    }, () => {});
    root.flush();
    assert.equal(gaugeValues().temp.value, 50);
    set("gauges", "tempPath", "/ambient.temperature");
    assert.equal(saved.manualMode, false);
    assert.ok(subscribed.some(({ topic }) => topic === "/ambient"), JSON.stringify(subscribed));
    assert.ok(subscribed.some(({ topic }) => topic === "/meas/robot_states"), JSON.stringify(subscribed));
    assert.ok(subscribed.some(({ topic }) => topic === "/cmd/robot_states"), JSON.stringify(subscribed));
    let completed = false;
    context.onRender({
      currentFrame: [
        { topic: "/meas/ball_speed", message: { x: -4.4704 }, receiveTime: { sec: 1, nsec: 0 } },
        { topic: "/meas/robot_states", message: { position: [0, 0, 0, Math.PI / 2, -Math.PI / 4] }, receiveTime: { sec: 1, nsec: 0 } },
        { topic: "/cmd/robot_states", message: { position: [0, 0, 0, Math.PI / 3, -Math.PI / 6] }, receiveTime: { sec: 1, nsec: 0 } },
        { topic: "/ambient", message: { temperature: 10 }, receiveTime: { sec: 1, nsec: 0 } },
      ],
    }, () => { completed = true; });
    root.flush();
    assert.equal(gaugeValues().speed.value, 10);
    assert.equal(gaugeValues().angle.value, -45);
    assert.ok(Math.abs(gaugeValues().angle.commandValue + 30) < 1e-10);
    set("slots", "2", "drive");
    assert.equal(gauges().props.slotValues.drive.value, 90);
    assert.equal(gauges().props.slotValues.steer.value, -45);
    assert.ok(Math.abs(gauges().props.slotValues.drive.commandValue - 60) < 1e-10);
    assert.ok(Math.abs(gauges().props.slotValues.steer.commandValue + 30) < 1e-10);
    gauges().props.onToggleAngle();
    root.flush();
    assert.ok(Math.abs(gauges().props.slotValues.drive.value - Math.PI / 2) < 1e-10);
    assert.ok(Math.abs(gauges().props.slotValues.steer.value + Math.PI / 4) < 1e-10);
    assert.ok(Math.abs(gauges().props.slotValues.steer.commandValue + Math.PI / 6) < 1e-10);
    gauges().props.onToggleAngle();
    root.flush();
    assert.equal(gaugeValues().temp.value, 50);
    assert.equal(completed, true);
    for (const number of ["2", "3", "4"]) {
      set("display", "roboBallNumber", number);
      assert.equal(gaugeValues().speed.value, 10);
    }
    set("display", "roboBallNumber", "2");
    gauges().props.onToggleSpeed();
    root.flush();
    assert.equal(gaugeValues().speed.value, 4.4704);
    gauges().props.onToggleSpeed();
    root.flush();
    const frame = (currentFrame, didSeek = false) => {
      context.onRender({ currentFrame, didSeek }, () => {});
      root.flush();
    };
    const stateEvent = (topic, position) => ({ topic, message: { position }, receiveTime: { sec: 2, nsec: 0 } });
    const speedEvent = (mph) => ({ topic: "/meas/ball_speed", message: { x: mph * 0.44704 }, receiveTime: { sec: 2, nsec: 0 } });
    frame([speedEvent(10.051)]);
    assert.ok(Math.abs(gaugeValues().speed.value - 10.051) < 1e-10);
    assert.equal(gaugeValues().speed.displayValue, 10);
    frame([speedEvent(10.08)]);
    assert.equal(gaugeValues().speed.displayValue, 10.1);
    frame([speedEvent(10.051)], true);
    assert.equal(gaugeValues().speed.displayValue, 10.1);
    frame([
      stateEvent("/meas/robot_states", [0, 0, 0, Math.PI / 2, -Math.PI / 4]),
      stateEvent("/cmd/robot_states", [0, 0, 0, Math.PI / 3, -Math.PI / 6]),
    ]);
    gauges().props.onToggleGaugeMode("angle");
    root.flush();
    assert.equal(gaugeValues().angle.value, 90);
    assert.ok(Math.abs(gaugeValues().angle.commandValue - 60) < 1e-10);
    await new Promise((resolve) => setTimeout(resolve, 1700));
    frame([stateEvent("/meas/robot_states", [0, 0, 0, Math.PI / 4, 0])]);
    await new Promise((resolve) => setTimeout(resolve, 1450));
    root.flush();
    assert.equal(gaugeValues().angle.value, 45);
    assert.equal(gaugeValues().angle.commandValue, undefined);
    frame([stateEvent("/cmd/robot_states", [0, 0, 0, 0, 0])]);
    assert.equal(gaugeValues().angle.commandValue, 0);
    frame([], true);
    assert.equal(gaugeValues().angle.value, undefined);
    assert.equal(gaugeValues().angle.commandValue, undefined);
    frame([
      stateEvent("/meas/robot_states", [0, 0, 0, -Math.PI / 2, Math.PI / 4]),
      stateEvent("/cmd/robot_states", [0, 0, 0, NaN, 0]),
    ]);
    assert.equal(gaugeValues().angle.value, -90);
    assert.equal(gaugeValues().angle.commandValue, undefined);
    gauges().props.onToggleGaugeMode("angle");
    root.flush();
    assert.equal(gaugeValues().angle.value, 45);
    set("gauges", "steerPath", "/custom.position[4]");
    assert.ok(subscribed.some(({ topic }) => topic === "/custom"));
    frame([stateEvent("/custom", [0, 0, 0, 0, -Math.PI / 2])]);
    assert.equal(gaugeValues().angle.value, -90);
    gauges().props.onToggleGaugeMode("pressure");
    root.flush();
    assert.equal(gaugeValues().pressure.value, undefined);
    frame([{ topic: "/meas/ball_pressure", message: { fluid_pressure: 5 }, receiveTime: { sec: 2, nsec: 0 } }]);
    assert.equal(gaugeValues().pressure.value, undefined);
    frame([{ topic: "/ambient", message: { temperature: 40 }, receiveTime: { sec: 2, nsec: 0 } }]);
    assert.ok(Math.abs(gaugeValues().pressure.value - ((5 + 14.6959487755134) * 293.15 / 313.15 - 14.6959487755134)) < 1e-10);
    frame([{ topic: "/ambient", message: { temperature: NaN }, receiveTime: { sec: 2, nsec: 0 } }]);
    assert.equal(gaugeValues().pressure.status, "invalid");
    gauges().props.onToggleGaugeMode("pressure");
    root.flush();
    assert.equal(gaugeValues().pressure.value, 5);
    cleanup();
    const restoredState = saved;
    slots.length = 0;
    const restored = { ...context, initialState: restoredState };
    const cleanupRestored = require("../src/MFDPanel.tsx").initMFDPanel(restored);
    assert.deepEqual(saved.ranges.cpuTemp, { min: -10, max: 50 });
    assert.deepEqual([gaugeValues().cpuTemp.min, gaugeValues().cpuTemp.max], [10, 125]);
    assert.deepEqual(saved.ranges.speed, { min: 40, max: 50 });
    assert.equal(saved.roboBallNumber, "2");
    assert.equal(banner().props.text, "RB2 MULTI-FUNCTION DISPLAY");
    assert.equal(saved.tempPath, "/ambient.temperature");
    assert.equal(saved.steerPath, "/custom.position[4]");
    assert.equal(saved.gaugeSlots[2], "drive");
    cleanupRestored();
    slots.length = 0;
    const emptyPath = { ...context, initialState: { tempPath: "" } };
    const cleanupEmptyPath = require("../src/MFDPanel.tsx").initMFDPanel(emptyPath);
    assert.equal(saved.tempPath, "");
    assert.equal(settings.nodes.gauges.fields.tempPath.value, "");
    assert.equal(saved.angleMode, "drive");
    cleanupEmptyPath();
    slots.length = 0;
    const legacy = { ...context, initialState: { steer1Path: "/custom-steer.data" } };
    const cleanupLegacy = require("../src/MFDPanel.tsx").initMFDPanel(legacy);
    assert.equal(saved.angleMode, "steer");
    assert.equal(saved.steerPath, "/meas/robot_states.position[4]");
    assert.equal(saved.steer1Path, undefined);
    cleanupLegacy();
    slots.length = 0;
    const savedModes = {
      ...context,
      initialState: { mode: "graph", temperatureUnit: "F", speedUnit: "m/s", angleUnit: "rad", angleMode: "steer", pressureMode: "true", manualMode: true },
    };
    const cleanupSavedModes = require("../src/MFDPanel.tsx").initMFDPanel(savedModes);
    assert.deepEqual([saved.mode, saved.temperatureUnit, saved.speedUnit, saved.angleMode, saved.pressureMode],
      ["graph", "F", "m/s", "steer", "true"]);
    assert.equal(find(root.committed, (node) => node.type?.name === "MFDLeft").props.mode, "graph");
    assert.equal(gauges().props.pressureMode, "true");
    assert.equal(saved.gaugeSlots[3], "truePressure");
    assert.equal(settings.nodes.slots.fields["3"].value, "pressure");
    assert.equal(gauges().props.angleMode, "steer");
    assert.equal(gaugeValues().temp.unit, "°F");
    assert.equal(gaugeValues().speed.unit, "m/s");
    assert.equal(gaugeValues().angle.unit, "rad");
    assert.equal(saved.angleUnit, "rad");
    cleanupSavedModes();
    slots.length = 0;
    const savedTrueSlot = {
      ...context,
      initialState: { manualMode: true, pressureMode: "pressure", gaugeSlots: ["truePressure", "pressure"] },
    };
    const cleanupSavedTrueSlot = require("../src/MFDPanel.tsx").initMFDPanel(savedTrueSlot);
    assert.deepEqual(saved.gaugeSlots.slice(0, 2), ["truePressure", "pressure"]);
    assert.equal(settings.nodes.slots.fields["0"].value, "pressure");
    gauges().props.onToggleGaugeMode("pressure", 0);
    root.flush();
    assert.deepEqual(saved.gaugeSlots.slice(0, 2), ["pressure", "pressure"]);
    cleanupSavedTrueSlot();
  } finally {
    dispatcher.current = null;
    Module._load = originalLoad;
    require.extensions[".ts"] = originalTs;
    require.extensions[".tsx"] = originalTsx;
  }
});
