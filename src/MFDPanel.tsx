import { PanelExtensionContext, SettingsTreeAction, SettingsTreeField } from "@foxglove/extension";
import {
  ReactElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";

import { DevModeRibbon, FitText, parseMessagePath } from "./ESTOPPanel";
import {
  MAX_MFD_TICKS,
  GAUGE_STROKE_WIDTH,
  MFD_GAUGE_CHOICES,
  MFDGaugeChoice,
  MFDGaugeDatum,
  MFDGaugeKey,
  MFDGauges,
  MFDVerticalGauges,
  validMFDTickCount,
} from "./MFDGauges";
import { MFDLeft, MFDLeftMode } from "./MFDLeft";
import { useBundledFont } from "./bundledFonts";
import {
  MFDGraphConfig,
  MFD_GRAPH_COUNT,
  MFD_GRAPH_MAX_WINDOW_MS,
  MFD_TRACE_COUNT,
  mfdGraphBarHeight,
  savedMFDGraphs,
} from "./mfdGraph";
import {
  mfdLinearSpeedMph,
  mfdSpeed,
  mfdStableLiveReadout,
  mfdTemperature,
  mfdTruePressure,
  readMFDGaugeNumber,
  readMFDNumber,
} from "./mfdMessages";
import {
  MFDGaugeRanges,
  MFDRangeKey,
  mfdRangeError,
  mfdRoundedRange,
  savedMFDRanges,
} from "./mfdRanges";
import {
  MFD_GRAPH_SIMULATION_OPTIONS,
  MFDGraphSimulationSource,
  sampleMFDGauges,
  sampleMFDGraphSignals,
  savedMFDGraphSimulationSources,
} from "./mfdSimulation";
import { GRAPH_SAMPLE_INTERVAL_MS, GraphSample, appendGraphSample } from "./odriveGraph";
import { panelSubtitleFontSize } from "./odriveNumber";

type RoboBallNumber = "2" | "3" | "4";
type TickKey = Exclude<MFDGaugeKey, "gear">;
type TickCounts = Record<TickKey, number>;
const tickKeys: TickKey[] = ["cpuTemp", "temp", "angle", "speed", "pressure", "voltage", "current"];
type ReadoutKey =
  | Exclude<MFDGaugeKey, "angle">
  | "drive"
  | "steer"
  | "truePressure"
  | "driveCommand"
  | "steerCommand";
const readoutKeys: ReadoutKey[] = [
  "cpuTemp",
  "gear",
  "temp",
  "drive",
  "steer",
  "speed",
  "pressure",
  "truePressure",
  "voltage",
  "current",
  "driveCommand",
  "steerCommand",
];
const defaultSlots: MFDGaugeChoice[] = ["speed", "drive", "temp", "pressure", "voltage", "current"];
function savedSlots(
  saved: unknown,
  angle: "drive" | "steer",
  pressure: "pressure" | "true",
): MFDGaugeChoice[] {
  const defaults = [...defaultSlots];
  defaults[1] = angle;
  defaults[3] = pressure === "true" ? "truePressure" : "pressure";
  return defaults.map((fallback, index) => {
    const choice: unknown = Array.isArray(saved) ? saved[index] : undefined;
    if (choice === "truePressure") {
      return "truePressure";
    }
    return MFD_GAUGE_CHOICES.find((option) => option.value === choice)?.value ?? fallback;
  });
}
const defaultTickCounts: TickCounts = {
  cpuTemp: 4,
  temp: 6,
  angle: 6,
  speed: 6,
  pressure: 6,
  voltage: 6,
  current: 6,
};
function savedTickCounts(saved: unknown): TickCounts {
  const counts =
    typeof saved === "object" && saved != undefined ? (saved as Record<string, unknown>) : {};
  const result = { ...defaultTickCounts };
  for (const key of tickKeys) {
    if (validMFDTickCount(counts[key], key)) {
      result[key] = counts[key];
    }
  }
  return result;
}

type PanelConfig = {
  mode: MFDLeftMode;
  graphPath: string;
  graphLabel: string;
  graphCount: number;
  graphs: MFDGraphConfig[];
  cpuTempPath: string;
  gearPath: string;
  tempPath: string;
  steerPath: string;
  drivePath: string;
  steerCommandPath: string;
  driveCommandPath: string;
  speedPath: string;
  pressurePath: string;
  voltagePath: string;
  currentPath: string;
  roboBallNumber: RoboBallNumber;
  ranges: MFDGaugeRanges;
  tickCounts: TickCounts;
  temperatureUnit: "C" | "F";
  speedUnit: "mph" | "m/s";
  angleUnit: "deg" | "rad";
  angleMode: "drive" | "steer";
  pressureMode: "pressure" | "true";
  gaugeSlots: MFDGaugeChoice[];
  fontSize: number;
  gaugeScalePercent: number;
  manualMode: boolean;
  simulateGauges: boolean;
  simulateGraphs: boolean;
  showGraphAlignmentBounds: boolean;
  simulatedGraphSources: MFDGraphSimulationSource[][];
  manualGraph: number;
  manualGraph2: number;
  manualGraph3: number;
  manualGraph4: number;
  manualCpuTemp: number;
  manualGear: string;
  manualTemp: number;
  manualAngle: number;
  manualDriveAngle: number;
  manualSteerCommand: number;
  manualDriveCommand: number;
  manualSpeed: number;
  manualPressure: number;
  manualVoltage: number;
  manualCurrent: number;
};

const defaults: PanelConfig = {
  mode: "graph",
  graphPath: "",
  graphLabel: "ROBOT STATE",
  graphCount: 3,
  graphs: savedMFDGraphs(undefined, undefined),
  cpuTempPath: "/cpu_temp.temperature",
  gearPath: "/joy/drive_gear.data",
  tempPath: "/vectornav/temperature.temperature",
  steerPath: "/meas/robot_states.position[4]",
  drivePath: "/meas/robot_states.position[3]",
  steerCommandPath: "/cmd/robot_states.position[4]",
  driveCommandPath: "/cmd/robot_states.position[3]",
  speedPath: "/meas/ball_speed.x",
  pressurePath: "/meas/ball_pressure.fluid_pressure",
  voltagePath: "/battery.voltage",
  currentPath: "/battery.current",
  roboBallNumber: "4",
  ranges: savedMFDRanges(undefined),
  tickCounts: { ...defaultTickCounts },
  temperatureUnit: "C",
  speedUnit: "mph",
  angleUnit: "deg",
  angleMode: "drive",
  pressureMode: "pressure",
  gaugeSlots: defaultSlots,
  fontSize: 26,
  gaugeScalePercent: 100,
  manualMode: false,
  simulateGauges: false,
  simulateGraphs: false,
  showGraphAlignmentBounds: false,
  simulatedGraphSources: savedMFDGraphSimulationSources(undefined),
  manualGraph: 25,
  manualGraph2: 20,
  manualGraph3: 15,
  manualGraph4: 10,
  manualCpuTemp: 40,
  manualGear: "0",
  manualTemp: 20,
  manualAngle: 0,
  manualDriveAngle: 0,
  manualSteerCommand: 0,
  manualDriveCommand: 0,
  manualSpeed: 30,
  manualPressure: 3,
  manualVoltage: 60,
  manualCurrent: 35,
};

type GraphView = { samples: GraphSample[][]; now: number };
type GaugeReading = number | "unconfigured" | "waiting" | "invalid" | "stale";
type GaugeSourceKey =
  | Exclude<MFDGaugeKey, "angle">
  | "steer"
  | "drive"
  | "steerCommand"
  | "driveCommand";
type GaugePaths = Record<GaugeSourceKey, ReturnType<typeof parseMessagePath>>;
const gaugeKeys: GaugeSourceKey[] = [
  "cpuTemp",
  "gear",
  "temp",
  "steer",
  "drive",
  "steerCommand",
  "driveCommand",
  "speed",
  "pressure",
  "voltage",
  "current",
];
const rangeKeys: MFDRangeKey[] = [
  "cpuTemp",
  "gear",
  "temp",
  "speed",
  "pressure",
  "voltage",
  "current",
];
const gaugeStaleMs = 3000;
function emptyGaugeReadings(paths: GaugePaths): Record<GaugeSourceKey, GaugeReading> {
  return {
    cpuTemp: paths.cpuTemp ? "waiting" : "unconfigured",
    gear: paths.gear ? "waiting" : "unconfigured",
    temp: paths.temp ? "waiting" : "unconfigured",
    steer: paths.steer ? "waiting" : "unconfigured",
    drive: paths.drive ? "waiting" : "unconfigured",
    steerCommand: paths.steerCommand ? "waiting" : "unconfigured",
    driveCommand: paths.driveCommand ? "waiting" : "unconfigured",
    speed: paths.speed ? "waiting" : "unconfigured",
    pressure: paths.pressure ? "waiting" : "unconfigured",
    voltage: paths.voltage ? "waiting" : "unconfigured",
    current: paths.current ? "waiting" : "unconfigured",
  };
}
const emptyGraphSamples = (): GraphSample[][] =>
  Array.from({ length: MFD_GRAPH_COUNT * MFD_TRACE_COUNT }, () => []);

function initialConfig(initialState: unknown): PanelConfig {
  const saved =
    typeof initialState === "object" && initialState != undefined
      ? (initialState as Partial<PanelConfig> & {
          anglePath?: string;
          steer1Path?: string;
          steer2Path?: string;
        })
      : {};
  const number = (value: unknown, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) ? value : fallback;
  const text = (value: unknown, fallback: string): string =>
    typeof value === "string" ? value : fallback;
  const angleMode =
    saved.angleMode === "drive" || saved.angleMode === "steer"
      ? saved.angleMode
      : saved.steer1Path != undefined ||
          saved.steer2Path != undefined ||
          saved.anglePath != undefined
        ? "steer"
        : defaults.angleMode;
  const pressureMode = saved.pressureMode === "true" ? "true" : "pressure";
  return {
    mode: saved.mode === "graph" || saved.mode === "navigation" ? saved.mode : defaults.mode,
    graphPath: text(saved.graphPath, defaults.graphPath),
    graphLabel: text(saved.graphLabel, defaults.graphLabel),
    graphCount:
      typeof saved.graphCount === "number" &&
      Number.isInteger(saved.graphCount) &&
      saved.graphCount >= 1 &&
      saved.graphCount <= MFD_GRAPH_COUNT
        ? saved.graphCount
        : typeof saved.graphPath === "string"
          ? 1
          : defaults.graphCount,
    graphs: savedMFDGraphs(saved.graphs, saved.graphPath),
    cpuTempPath: text(saved.cpuTempPath, defaults.cpuTempPath),
    gearPath: text(saved.gearPath, defaults.gearPath),
    tempPath: text(saved.tempPath, defaults.tempPath),
    steerPath: text(saved.steerPath, defaults.steerPath),
    drivePath: text(saved.drivePath, defaults.drivePath),
    steerCommandPath: text(saved.steerCommandPath, defaults.steerCommandPath),
    driveCommandPath: text(saved.driveCommandPath, defaults.driveCommandPath),
    speedPath: text(saved.speedPath, defaults.speedPath),
    pressurePath: text(saved.pressurePath, defaults.pressurePath),
    voltagePath: text(saved.voltagePath, defaults.voltagePath),
    currentPath: text(saved.currentPath, defaults.currentPath),
    roboBallNumber:
      saved.roboBallNumber === "2" || saved.roboBallNumber === "3" || saved.roboBallNumber === "4"
        ? saved.roboBallNumber
        : defaults.roboBallNumber,
    ranges: savedMFDRanges(saved.ranges),
    tickCounts: savedTickCounts(saved.tickCounts),
    temperatureUnit: saved.temperatureUnit === "F" ? "F" : "C",
    speedUnit: saved.speedUnit === "m/s" ? "m/s" : "mph",
    angleUnit: saved.angleUnit === "rad" ? "rad" : "deg",
    angleMode,
    pressureMode,
    gaugeSlots: savedSlots(saved.gaugeSlots, angleMode, pressureMode),
    fontSize: Math.min(36, Math.max(12, number(saved.fontSize, defaults.fontSize))),
    gaugeScalePercent:
      typeof saved.gaugeScalePercent === "number" &&
      Number.isInteger(saved.gaugeScalePercent) &&
      saved.gaugeScalePercent >= 75 &&
      saved.gaugeScalePercent <= 125 &&
      saved.gaugeScalePercent % 5 === 0
        ? saved.gaugeScalePercent
        : defaults.gaugeScalePercent,
    manualMode: typeof saved.manualMode === "boolean" ? saved.manualMode : defaults.manualMode,
    simulateGauges:
      typeof saved.simulateGauges === "boolean" ? saved.simulateGauges : defaults.simulateGauges,
    simulateGraphs:
      typeof saved.simulateGraphs === "boolean" ? saved.simulateGraphs : defaults.simulateGraphs,
    showGraphAlignmentBounds:
      typeof saved.showGraphAlignmentBounds === "boolean"
        ? saved.showGraphAlignmentBounds
        : defaults.showGraphAlignmentBounds,
    simulatedGraphSources: savedMFDGraphSimulationSources(saved.simulatedGraphSources),
    manualGraph: number(saved.manualGraph, defaults.manualGraph),
    manualGraph2: number(saved.manualGraph2, defaults.manualGraph2),
    manualGraph3: number(saved.manualGraph3, defaults.manualGraph3),
    manualGraph4: number(saved.manualGraph4, defaults.manualGraph4),
    manualCpuTemp: number(saved.manualCpuTemp, defaults.manualCpuTemp),
    manualGear: text(saved.manualGear, defaults.manualGear),
    manualTemp: number(saved.manualTemp, defaults.manualTemp),
    manualAngle: number(saved.manualAngle, defaults.manualAngle),
    manualDriveAngle: number(saved.manualDriveAngle, defaults.manualDriveAngle),
    manualSteerCommand: number(saved.manualSteerCommand, defaults.manualSteerCommand),
    manualDriveCommand: number(saved.manualDriveCommand, defaults.manualDriveCommand),
    manualSpeed: number(saved.manualSpeed, defaults.manualSpeed),
    manualPressure: number(saved.manualPressure, defaults.manualPressure),
    manualVoltage: number(saved.manualVoltage, defaults.manualVoltage),
    manualCurrent: number(saved.manualCurrent, defaults.manualCurrent),
  };
}

function MFDPanel({ context }: { context: PanelExtensionContext }): ReactElement {
  const [config, setConfig] = useState(() => initialConfig(context.initialState));
  const [graph, setGraph] = useState<GraphView>(() => ({ samples: emptyGraphSamples(), now: 0 }));
  const [simulationElapsed, setSimulationElapsed] = useState(0);
  const [focusedGauge, setFocusedGauge] = useState<MFDGaugeKey | number>();
  const [focusedSection, setFocusedSection] = useState<"left" | "gauges">();
  const [wideGaugeSection, setWideGaugeSection] = useState(false);
  const [graphLineWidth, setGraphLineWidth] = useState(GAUGE_STROKE_WIDTH);
  const gaugeSection = useRef<HTMLElement>(null);
  const [seekVersion, setSeekVersion] = useState(0);
  const [stableReadouts, setStableReadouts] = useState<{
    context: string;
    values: Partial<Record<ReadoutKey, number>>;
  }>({ context: "", values: {} });
  const [rangeInputError, setRangeInputError] = useState<{ key: string; message: string }>();
  const [tickInputError, setTickInputError] = useState<{ key: string; message: string }>();
  const [gaugeReadings, setGaugeReadings] = useState<Record<GaugeSourceKey, GaugeReading>>({
    cpuTemp: "waiting",
    gear: "waiting",
    temp: "waiting",
    steer: "waiting",
    drive: "waiting",
    steerCommand: "waiting",
    driveCommand: "waiting",
    speed: "waiting",
    pressure: "waiting",
    voltage: "waiting",
    current: "waiting",
  });
  const history = useRef<GraphSample[][]>(emptyGraphSamples());
  const simulationStart = useRef(0);
  const gaugeTimers = useRef<Partial<Record<GaugeSourceKey, ReturnType<typeof setTimeout>>>>({});
  const pendingDone = useRef<{ version: number; done: () => void }[]>([]);
  const nextVersion = useRef(0);
  const [renderVersion, setRenderVersion] = useState(0);
  const fontFamily = useBundledFont(context.panelElement.ownerDocument, "label");
  const numberFontFamily = useBundledFont(context.panelElement.ownerDocument, "numeric");
  const gaugeControlSize = mfdGraphBarHeight(config.fontSize);
  const [gaugeControlDimensions, setGaugeControlDimensions] = useState({
    width: gaugeControlSize,
    height: gaugeControlSize,
  });
  useLayoutEffect(() => {
    const container = gaugeSection.current?.parentElement;
    if (!container) {
      return;
    }
    const measure = (): void => {
      const graphBar = container.querySelector<HTMLElement>('[data-mfd-graph-bar="top"]');
      const graphControl = graphBar?.querySelector<HTMLButtonElement>(
        '[data-graph-corner="right"] button',
      );
      const bounds = graphControl?.getBoundingClientRect();
      const width = bounds?.width ?? gaugeControlSize;
      const height = graphBar?.getBoundingClientRect().height ?? gaugeControlSize;
      setGaugeControlDimensions((current) =>
        current.width === width && current.height === height ? current : { width, height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => {
      observer.disconnect();
    };
  }, [gaugeControlSize, config.mode, config.graphCount, focusedSection]);
  useLayoutEffect(() => {
    const section = gaugeSection.current;
    if (focusedSection !== "gauges" || !section) {
      return;
    }
    const measure = (): void => {
      setWideGaugeSection(section.clientWidth > section.clientHeight * 1.1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    return () => {
      observer.disconnect();
    };
  }, [focusedSection]);
  useLayoutEffect(() => {
    const section = gaugeSection.current;
    if (!section) {
      return;
    }
    const measure = (): void => {
      const ring = section.querySelector<SVGGraphicsElement>("[data-mfd-ring]");
      const transform = ring?.getScreenCTM();
      if (transform && Number.isFinite(transform.a) && transform.a !== 0) {
        setGraphLineWidth(Math.abs(transform.a) * GAUGE_STROKE_WIDTH);
      }
    };
    let frame = 0;
    const scheduleMeasure = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    const observer = new ResizeObserver(scheduleMeasure);
    observer.observe(section);
    const ring = section.querySelector<SVGGraphicsElement>("[data-mfd-ring]");
    if (ring?.ownerSVGElement) {
      observer.observe(ring.ownerSVGElement);
    }
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [focusedSection, focusedGauge, config.gaugeScalePercent]);
  const gaugePaths = useMemo<GaugePaths>(
    () => ({
      cpuTemp: parseMessagePath(config.cpuTempPath.trim()),
      gear: parseMessagePath(config.gearPath.trim()),
      temp: parseMessagePath(config.tempPath.trim()),
      steer: parseMessagePath(config.steerPath.trim()),
      drive: parseMessagePath(config.drivePath.trim()),
      steerCommand: parseMessagePath(config.steerCommandPath.trim()),
      driveCommand: parseMessagePath(config.driveCommandPath.trim()),
      speed: parseMessagePath(config.speedPath.trim()),
      pressure: parseMessagePath(config.pressurePath.trim()),
      voltage: parseMessagePath(config.voltagePath.trim()),
      current: parseMessagePath(config.currentPath.trim()),
    }),
    [
      config.cpuTempPath,
      config.gearPath,
      config.tempPath,
      config.steerPath,
      config.drivePath,
      config.steerCommandPath,
      config.driveCommandPath,
      config.speedPath,
      config.pressurePath,
      config.voltagePath,
      config.currentPath,
    ],
  );
  const activeGaugeKeys = gaugeKeys;
  const graphPathKey = JSON.stringify(config.graphs.map((item) => item.paths));
  const graphSimulationKey =
    config.manualMode && config.simulateGraphs ? JSON.stringify(config.simulatedGraphSources) : "";
  const graphPaths = useMemo(
    () =>
      (JSON.parse(graphPathKey) as string[][]).flatMap((paths) =>
        paths.map((path) => parseMessagePath(path.trim())),
      ),
    [graphPathKey],
  );
  const clearGaugeTimers = useCallback(() => {
    for (const timer of Object.values(gaugeTimers.current)) {
      clearTimeout(timer);
    }
    gaugeTimers.current = {};
  }, []);

  const actionHandler = useCallback((action: SettingsTreeAction) => {
    if (action.action === "perform-node-action") {
      if (action.payload.path[0] === "graph" && action.payload.id === "restore-standard-graphs") {
        setConfig((current) => ({
          ...current,
          graphCount: MFD_GRAPH_COUNT,
          graphs: savedMFDGraphs(undefined, undefined),
          simulatedGraphSources: savedMFDGraphSimulationSources(undefined),
        }));
      }
      return;
    }
    const key = action.payload.path[1];
    const { value } = action.payload;
    if (action.payload.path[0] === "developer" && key?.startsWith("graphSimulation") === true) {
      const graphIndex = Number(key.slice("graphSimulation".length)) - 1;
      const traceKey = action.payload.path[2];
      const match = traceKey?.match(/^trace([0-3])$/);
      const source = MFD_GRAPH_SIMULATION_OPTIONS.find((option) => option.value === value)?.value;
      if (
        !Number.isInteger(graphIndex) ||
        graphIndex < 0 ||
        graphIndex >= MFD_GRAPH_COUNT ||
        !match ||
        !source
      ) {
        return;
      }
      const traceIndex = Number(match[1]);
      setConfig((current) => ({
        ...current,
        simulatedGraphSources: current.simulatedGraphSources.map((traces, index) =>
          index === graphIndex
            ? traces.map((item, trace) => (trace === traceIndex ? source : item))
            : traces,
        ),
      }));
    } else if (action.payload.path[0] === "graph" && key === "graphCount") {
      const count = typeof value === "string" ? Number(value) : value;
      if (typeof count === "number" && Number.isInteger(count) && count >= 1 && count <= 3) {
        setConfig((current) => ({ ...current, graphCount: count }));
      }
    } else if (
      /^graph[1-3]$/.test(action.payload.path[0] ?? "") &&
      key === "title" &&
      typeof value === "string"
    ) {
      const graphIndex = Number(action.payload.path[0]!.slice(5)) - 1;
      setConfig((current) => ({
        ...current,
        graphs: current.graphs.map((graphConfig, index) =>
          index === graphIndex ? { ...graphConfig, title: value } : graphConfig,
        ),
      }));
    } else if (action.payload.path[0]?.startsWith("graph") === true && key != undefined) {
      const graphIndex = Number(action.payload.path[0].slice(5)) - 1;
      const match = /^(path|color|title|unit)([0-3])$/.exec(key);
      if (
        graphIndex < 0 ||
        graphIndex >= MFD_GRAPH_COUNT ||
        !Number.isInteger(graphIndex) ||
        !match ||
        typeof value !== "string"
      ) {
        return;
      }
      const field =
        match[1] === "path"
          ? "paths"
          : match[1] === "color"
            ? "colors"
            : match[1] === "title"
              ? "titles"
              : "units";
      const traceIndex = Number(match[2]);
      setConfig((current) => ({
        ...current,
        graphs: current.graphs.map((graphConfig, index) =>
          index === graphIndex
            ? {
                ...graphConfig,
                [field]: graphConfig[field].map((item, trace) =>
                  trace === traceIndex ? value : item,
                ),
              }
            : graphConfig,
        ),
      }));
    } else if (action.payload.path[0] === "slots") {
      const index = Number(key);
      const choice = MFD_GAUGE_CHOICES.find((option) => option.value === value)?.value;
      if (key == undefined || !Number.isInteger(index) || index < 0 || index >= 6 || !choice) {
        return;
      }
      setConfig((current) => ({
        ...current,
        gaugeSlots: current.gaugeSlots.map((item, position) =>
          position === index ? choice : item,
        ),
      }));
    } else if (action.payload.path[0] === "ranges") {
      const gauge = rangeKeys.find((item) => key === `${item}Min` || key === `${item}Max`);
      if (!gauge || !key) {
        return;
      }
      if (typeof value !== "number" || !Number.isFinite(value)) {
        setRangeInputError({ key, message: "Enter a finite number." });
        return;
      }
      const bound = key === `${gauge}Min` ? "min" : "max";
      setRangeInputError(undefined);
      setConfig((current) => ({
        ...current,
        ranges: {
          ...current.ranges,
          [gauge]: { ...current.ranges[gauge], [bound]: value },
        },
      }));
    } else if (action.payload.path[0] === "ticks") {
      const gauge = tickKeys.find((item) => item === key);
      if (!gauge) {
        return;
      }
      if (!validMFDTickCount(value, gauge)) {
        setTickInputError({
          key: gauge,
          message: `Enter a whole number from ${gauge === "cpuTemp" ? 0 : 2} to ${MAX_MFD_TICKS}.`,
        });
        return;
      }
      setTickInputError(undefined);
      setConfig((current) => ({
        ...current,
        tickCounts: { ...current.tickCounts, [gauge]: value },
      }));
    } else if (key === "roboBallNumber" && (value === "2" || value === "3" || value === "4")) {
      setConfig((current) => ({ ...current, roboBallNumber: value }));
    } else if (
      (key === "graphPath" ||
        key === "graphLabel" ||
        key === "manualGear" ||
        key === "cpuTempPath" ||
        key === "gearPath" ||
        key === "tempPath" ||
        key === "steerPath" ||
        key === "drivePath" ||
        key === "steerCommandPath" ||
        key === "driveCommandPath" ||
        key === "speedPath" ||
        key === "pressurePath" ||
        key === "voltagePath" ||
        key === "currentPath") &&
      typeof value === "string"
    ) {
      setConfig((current) => ({ ...current, [key]: value }));
    } else if (
      (key === "manualMode" ||
        key === "simulateGauges" ||
        key === "simulateGraphs" ||
        key === "showGraphAlignmentBounds") &&
      typeof value === "boolean"
    ) {
      setConfig((current) => ({ ...current, [key]: value }));
    } else if (
      (key === "fontSize" ||
        key === "manualGraph" ||
        key === "manualGraph2" ||
        key === "manualGraph3" ||
        key === "manualGraph4" ||
        key === "manualCpuTemp" ||
        key === "manualTemp" ||
        key === "manualAngle" ||
        key === "manualDriveAngle" ||
        key === "manualSteerCommand" ||
        key === "manualDriveCommand" ||
        key === "manualSpeed" ||
        key === "manualPressure" ||
        key === "manualVoltage" ||
        key === "manualCurrent") &&
      typeof value === "number" &&
      Number.isFinite(value)
    ) {
      setConfig((current) => ({
        ...current,
        [key]: key === "fontSize" ? Math.min(36, Math.max(12, value)) : value,
      }));
    }
  }, []);

  useEffect(() => {
    const rangeLabels: Record<MFDRangeKey, string> = {
      cpuTemp: "CPU Temperature (\u00b0C)",
      gear: "Gear",
      temp: "Temperature (\u00b0C)",
      speed: "Speed (mph)",
      pressure: "Pressure (psi)",
      voltage: "Voltage (V)",
      current: "Current (A)",
    };
    const rangeFields: [string, SettingsTreeField][] = rangeKeys.flatMap((gauge) =>
      (["min", "max"] as const).map((bound): [string, SettingsTreeField] => {
        const key = `${gauge}${bound === "min" ? "Min" : "Max"}`;
        const range = config.ranges[gauge];
        const displayedRange =
          gauge === "cpuTemp" || gauge === "temp"
            ? {
                min: mfdTemperature(range.min, config.temperatureUnit),
                max: mfdTemperature(range.max, config.temperatureUnit),
              }
            : range;
        return [
          key,
          {
            label: `${rangeLabels[gauge]} ${bound === "min" ? "Minimum" : "Maximum"}`,
            input: "number",
            value: range[bound],
            help: "Display scale only, not a hardware safety limit.",
            error:
              (rangeInputError?.key === key ? rangeInputError.message : undefined) ??
              mfdRangeError(range) ??
              mfdRangeError(displayedRange),
          },
        ];
      }),
    );
    const tickLabels: Record<TickKey, string> = {
      cpuTemp: "CPU Temperature",
      temp: "Temperature",
      angle: "Angle",
      speed: "Speed",
      pressure: "Pressure",
      voltage: "Voltage",
      current: "Current",
    };
    const tickFields: [string, SettingsTreeField][] = tickKeys.map((gauge) => [
      gauge,
      {
        label: `${tickLabels[gauge]} Tick Count`,
        input: "number",
        value: config.tickCounts[gauge],
        help:
          gauge === "cpuTemp"
            ? "Interior ticks only; enter 0 to 40. Gear ticks remain at integer values."
            : "Includes both endpoint ticks; enter 2 to 40.",
        error: tickInputError?.key === gauge ? tickInputError.message : undefined,
      },
    ]);
    context.saveState(config);
    context.updatePanelSettingsEditor({
      actionHandler,
      nodes: {
        display: {
          label: "Display",
          fields: {
            roboBallNumber: {
              label: "RoboBall Number",
              input: "select",
              value: config.roboBallNumber,
              options: [
                { label: "2", value: "2" },
                { label: "3", value: "3" },
                { label: "4", value: "4" },
              ],
            },
            fontSize: {
              label: "Panel Font Size",
              input: "number",
              value: config.fontSize,
              min: 12,
              max: 36,
              step: 1,
            },
          },
        },
        graph: {
          label: "Robot State Graphs",
          actions: [
            {
              type: "action",
              id: "restore-standard-graphs",
              label: "Restore standard graphs (replaces graph settings)",
              display: "inline",
            },
          ],
          fields: {
            graphCount: {
              label: "Number of Graphs",
              input: "select",
              value: String(config.graphCount),
              options: [1, 2, 3].map((count) => ({ label: String(count), value: String(count) })),
            },
          },
        },
        ...Object.fromEntries(
          config.graphs.map((graphConfig, index) => [
            `graph${index + 1}`,
            {
              label: `Graph ${index + 1}${graphConfig.title ? `: ${graphConfig.title}` : ""}`,
              defaultExpansionState: "collapsed" as const,
              fields: {
                title: {
                  label: "Graph Title",
                  input: "string",
                  value: graphConfig.title,
                },
                ...Object.fromEntries(
                  graphConfig.paths.flatMap((path, trace): [string, SettingsTreeField][] => [
                    [
                      `path${trace}`,
                      {
                        label: `Trace ${trace + 1} Message Path`,
                        input: "messagepath",
                        value: path,
                        help: "Numeric field; all traces in this graph share an automatic scale.",
                      },
                    ],
                    [
                      `color${trace}`,
                      {
                        label: `Trace ${trace + 1} Color`,
                        input: "rgb",
                        value: graphConfig.colors[trace],
                      },
                    ],
                    [
                      `title${trace}`,
                      {
                        label: `Trace ${trace + 1} Title`,
                        input: "string",
                        value: graphConfig.titles[trace],
                      },
                    ],
                    [
                      `unit${trace}`,
                      {
                        label: `Trace ${trace + 1} Unit`,
                        input: "string",
                        value: graphConfig.units[trace],
                        help: "Display label only; no conversion. Simulated signals use their own base units.",
                      },
                    ],
                  ]),
                ),
              },
            },
          ]),
        ),
        gauges: {
          label: "Gauge Topics",
          fields: {
            cpuTempPath: {
              label: "CPU Temperature",
              input: "messagepath",
              value: config.cpuTempPath,
            },
            gearPath: { label: "Gear", input: "messagepath", value: config.gearPath },
            tempPath: { label: "Temperature", input: "messagepath", value: config.tempPath },
            drivePath: {
              label: "Drive Angle (radians)",
              input: "messagepath",
              value: config.drivePath,
            },
            driveCommandPath: {
              label: "Drive Command (radians)",
              input: "messagepath",
              value: config.driveCommandPath,
            },
            steerPath: {
              label: "Steer Angle (radians)",
              input: "messagepath",
              value: config.steerPath,
            },
            steerCommandPath: {
              label: "Steer Command (radians)",
              input: "messagepath",
              value: config.steerCommandPath,
            },
            speedPath: { label: "Speed (m/s)", input: "messagepath", value: config.speedPath },
            pressurePath: { label: "Pressure", input: "messagepath", value: config.pressurePath },
            voltagePath: { label: "Voltage", input: "messagepath", value: config.voltagePath },
            currentPath: { label: "Current", input: "messagepath", value: config.currentPath },
          },
        },
        slots: {
          label: "Gauge Positions",
          fields: Object.fromEntries(
            config.gaugeSlots.map((choice, index) => [
              String(index),
              {
                label: `Position ${index + 1}`,
                input: "select",
                value: choice === "truePressure" ? "pressure" : choice,
                options: MFD_GAUGE_CHOICES,
              },
            ]),
          ),
        },
        ranges: {
          label: "Gauge Display Ranges",
          fields: Object.fromEntries(rangeFields),
        },
        ticks: {
          label: "Gauge Tick Counts",
          fields: Object.fromEntries(tickFields),
        },
        developer: {
          label: "Developer",
          fields: {
            manualMode: {
              label: "Use Manual Values",
              input: "boolean",
              value: config.manualMode,
              help: "Test only: values are simulated. Gauge ranges are display scales, not safety limits.",
            },
            simulateGauges: {
              label: "Animate Gauges",
              input: "boolean",
              value: config.simulateGauges,
              help: "In manual mode, animate simulated values, including above-range examples on the default scales.",
            },
            simulateGraphs: {
              label: "Animate Graphs",
              input: "boolean",
              value: config.simulateGraphs,
              help: "In manual mode, stream the selected simulated gauge signals instead of manual graph values. No topic paths are required.",
            },
            showGraphAlignmentBounds: {
              label: "Show Graph Alignment Bounds",
              input: "boolean",
              value: config.showGraphAlignmentBounds,
              help: "Outline both graph bars and all four reserved trace title/value slots in magenta without changing their layout. Works with live or manual data.",
            },
            manualGraph: {
              label: "Graph Trace 1 Value",
              input: "number",
              value: config.manualGraph,
            },
            manualGraph2: {
              label: "Graph Trace 2 Value",
              input: "number",
              value: config.manualGraph2,
            },
            manualGraph3: {
              label: "Graph Trace 3 Value",
              input: "number",
              value: config.manualGraph3,
            },
            manualGraph4: {
              label: "Graph Trace 4 Value",
              input: "number",
              value: config.manualGraph4,
            },
            manualCpuTemp: {
              label: "CPU Temperature",
              input: "number",
              value: config.manualCpuTemp,
            },
            manualGear: {
              label: "Drive Gear (integer)",
              input: "string",
              value: config.manualGear,
            },
            manualTemp: { label: "Temperature", input: "number", value: config.manualTemp },
            manualAngle: {
              label: "Steer Angle (degrees)",
              input: "number",
              value: config.manualAngle,
            },
            manualDriveAngle: {
              label: "Drive Angle (degrees)",
              input: "number",
              value: config.manualDriveAngle,
            },
            manualSteerCommand: {
              label: "Steer Command (degrees)",
              input: "number",
              value: config.manualSteerCommand,
            },
            manualDriveCommand: {
              label: "Drive Command (degrees)",
              input: "number",
              value: config.manualDriveCommand,
            },
            manualSpeed: {
              label: "Forward Speed (mph)",
              input: "number",
              value: config.manualSpeed,
            },
            manualPressure: { label: "Pressure", input: "number", value: config.manualPressure },
            manualVoltage: { label: "Bus Voltage", input: "number", value: config.manualVoltage },
            manualCurrent: { label: "Bus Current", input: "number", value: config.manualCurrent },
          },
          children: Object.fromEntries(
            config.simulatedGraphSources.map((sources, graphIndex) => [
              `graphSimulation${graphIndex + 1}`,
              {
                label: `Graph ${graphIndex + 1} Simulated Signals`,
                defaultExpansionState: "collapsed" as const,
                fields: Object.fromEntries(
                  sources.map((source, traceIndex) => [
                    `trace${traceIndex}`,
                    {
                      label: `Trace ${traceIndex + 1}`,
                      input: "select" as const,
                      value: source,
                      options: MFD_GRAPH_SIMULATION_OPTIONS.map(({ label, value }) => ({
                        label,
                        value,
                      })),
                    },
                  ]),
                ),
              },
            ]),
          ),
        },
      },
    });
  }, [actionHandler, config, context, rangeInputError, tickInputError]);

  useEffect(() => {
    history.current = emptyGraphSamples();
    setGraph({ samples: emptyGraphSamples(), now: 0 });
  }, [graphPathKey, graphSimulationKey, config.manualMode]);

  useEffect(() => {
    clearGaugeTimers();
    setGaugeReadings(emptyGaugeReadings(gaugePaths));
    return clearGaugeTimers;
  }, [gaugePaths, config.manualMode, clearGaugeTimers]);

  useEffect(() => {
    const topics = new Set(
      [
        ...graphPaths.slice(0, config.graphCount * MFD_TRACE_COUNT),
        ...activeGaugeKeys.map((key) => gaugePaths[key]),
      ].flatMap((path) => (path ? [path.topic] : [])),
    );
    context.subscribe(config.manualMode ? [] : [...topics].map((topic) => ({ topic })));
  }, [graphPaths, config.graphCount, config.manualMode, context, gaugePaths, activeGaugeKeys]);

  useLayoutEffect(() => {
    const completed = pendingDone.current.filter(({ version }) => version <= renderVersion);
    pendingDone.current = pendingDone.current.filter(({ version }) => version > renderVersion);
    completed.forEach(({ done }) => {
      done();
    });
  }, [renderVersion]);

  useLayoutEffect(() => {
    const onRender: NonNullable<PanelExtensionContext["onRender"]> = (renderState, done) => {
      if (!config.manualMode) {
        if (renderState.didSeek === true) {
          history.current = emptyGraphSamples();
          clearGaugeTimers();
          setSeekVersion((current) => current + 1);
        }
        const gaugeUpdates: Partial<Record<GaugeSourceKey, GaugeReading>> = {};
        let latestTime: number | undefined;
        let changedGraph = renderState.didSeek === true;
        for (const event of renderState.currentFrame ?? []) {
          for (const key of activeGaugeKeys) {
            const gaugePath = gaugePaths[key];
            if (gaugePath?.topic !== event.topic) {
              continue;
            }
            const value = readMFDGaugeNumber(
              event.message,
              gaugePath.fields,
              key === "gear" ? "integer" : "numeric",
            );
            const oldTimer = gaugeTimers.current[key];
            if (oldTimer != undefined) {
              clearTimeout(oldTimer);
              delete gaugeTimers.current[key];
            }
            gaugeUpdates[key] = value ?? "invalid";
            if (value != undefined) {
              gaugeTimers.current[key] = setTimeout(() => {
                delete gaugeTimers.current[key];
                setGaugeReadings((current) => ({ ...current, [key]: "stale" }));
              }, gaugeStaleMs);
            }
          }
          const time = event.receiveTime.sec * 1000 + event.receiveTime.nsec / 1e6;
          graphPaths.slice(0, config.graphCount * MFD_TRACE_COUNT).forEach((path, index) => {
            if (path?.topic !== event.topic || !Number.isFinite(time)) {
              return;
            }
            const value = readMFDNumber(event.message, path.fields);
            const last = history.current[index]![history.current[index]!.length - 1];
            history.current[index] = appendGraphSample(
              history.current[index]!,
              {
                time,
                values: { value: value ?? NaN },
                breakBefore: last != undefined && !Number.isFinite(last.values.value),
              },
              MFD_GRAPH_MAX_WINDOW_MS,
            );
            latestTime = time;
            changedGraph = true;
          });
        }
        if (renderState.didSeek === true || Object.keys(gaugeUpdates).length > 0) {
          setGaugeReadings((current) => ({
            ...(renderState.didSeek === true ? emptyGaugeReadings(gaugePaths) : current),
            ...gaugeUpdates,
          }));
        }
        const time = renderState.currentTime
          ? renderState.currentTime.sec * 1000 + renderState.currentTime.nsec / 1e6
          : latestTime;
        if (changedGraph || (time != undefined && Number.isFinite(time))) {
          setGraph((current) => ({
            samples: [...history.current],
            now: time != undefined && Number.isFinite(time) ? time : current.now,
          }));
        }
      }
      const version = ++nextVersion.current;
      pendingDone.current.push({ version, done });
      setRenderVersion(version);
    };
    context.onRender = onRender;
    context.watch("currentFrame");
    context.watch("currentTime");
    context.watch("didSeek");
    return () => {
      if (context.onRender === onRender) {
        context.onRender = undefined;
      }
    };
  }, [
    graphPaths,
    config.graphCount,
    config.manualMode,
    context,
    gaugePaths,
    activeGaugeKeys,
    clearGaugeTimers,
  ]);

  useLayoutEffect(
    () => () => {
      pendingDone.current.splice(0).forEach(({ done }) => {
        done();
      });
    },
    [],
  );

  const animateSimulation = config.manualMode && (config.simulateGauges || config.simulateGraphs);
  useEffect(() => {
    if (animateSimulation) {
      simulationStart.current = performance.now();
    }
  }, [animateSimulation]);

  useEffect(() => {
    if (!config.manualMode || !config.simulateGauges) {
      setSimulationElapsed(0);
      return;
    }
    let frame = 0;
    const animate = (now: number): void => {
      setSimulationElapsed(now - simulationStart.current);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [config.manualMode, config.simulateGauges]);

  useEffect(() => {
    if (
      !config.manualMode ||
      (config.simulateGraphs
        ? config.simulatedGraphSources.every((traces) =>
            traces.every((source) => source === "none"),
          )
        : graphPaths.every((path) => path == undefined))
    ) {
      return;
    }
    const sample = (): void => {
      const now = Date.now();
      const simulation = config.simulateGraphs
        ? sampleMFDGraphSignals(performance.now() - simulationStart.current)
        : undefined;
      const values = [
        config.manualGraph,
        config.manualGraph2,
        config.manualGraph3,
        config.manualGraph4,
      ];
      history.current = history.current.map((samples, index) => {
        const traceIndex = index % MFD_TRACE_COUNT;
        const source =
          config.simulatedGraphSources[Math.floor(index / MFD_TRACE_COUNT)]![traceIndex]!;
        if (simulation ? source === "none" : !graphPaths[index]) {
          return samples;
        }
        return appendGraphSample(
          samples,
          {
            time: now,
            values: {
              value: simulation && source !== "none" ? simulation[source] : values[traceIndex],
            },
          },
          MFD_GRAPH_MAX_WINDOW_MS,
        );
      });
      setGraph({ samples: history.current, now });
    };
    sample();
    const timer = setInterval(sample, config.simulateGraphs ? GRAPH_SAMPLE_INTERVAL_MS : 250);
    return () => {
      clearInterval(timer);
    };
  }, [
    config.manualGraph,
    config.manualGraph2,
    config.manualGraph3,
    config.manualGraph4,
    config.manualMode,
    config.simulateGraphs,
    config.simulatedGraphSources,
    graphPaths,
  ]);

  const simulation =
    config.manualMode && config.simulateGauges ? sampleMFDGauges(simulationElapsed) : undefined;
  const missingStatus = (readings: readonly GaugeReading[]): Exclude<GaugeReading, number> =>
    readings.includes("unconfigured")
      ? "unconfigured"
      : readings.includes("invalid")
        ? "invalid"
        : readings.includes("stale")
          ? "stale"
          : "waiting";
  const gauge = (
    key: MFDGaugeKey,
    manual: number | undefined,
    min: number,
    max: number,
    unit: string,
  ): MFDGaugeDatum => {
    const raw = config.manualMode
      ? (manual ?? "invalid")
      : key === "angle"
        ? "invalid"
        : gaugeReadings[key];
    const reading =
      key === "speed" && typeof raw === "number"
        ? config.manualMode
          ? Math.abs(raw)
          : mfdLinearSpeedMph(raw)
        : raw;
    if (typeof reading === "number" && !Number.isFinite(reading)) {
      return { value: undefined, min, max, unit, status: "invalid" };
    }
    return typeof reading === "number"
      ? { value: reading, min, max, unit }
      : { value: undefined, min, max, unit, status: reading };
  };
  const fahrenheit = config.temperatureUnit === "F";
  const toggleTemperatureUnit = (): void => {
    setConfig((current) => ({
      ...current,
      temperatureUnit: current.temperatureUnit === "C" ? "F" : "C",
    }));
  };
  const toggleSpeedUnit = (): void => {
    setConfig((current) => ({
      ...current,
      speedUnit: current.speedUnit === "mph" ? "m/s" : "mph",
    }));
  };
  const toggleAngleUnit = (): void => {
    setConfig((current) => ({
      ...current,
      angleUnit: current.angleUnit === "deg" ? "rad" : "deg",
    }));
  };
  const toggleGaugeMode = (key: "angle" | "pressure", slot?: number): void => {
    setConfig((current) => {
      const position =
        slot ??
        current.gaugeSlots.findIndex((choice) =>
          key === "angle"
            ? choice === "drive" || choice === "steer"
            : choice === "pressure" || choice === "truePressure",
        );
      const choice = current.gaugeSlots[position];
      const next =
        choice === "drive"
          ? "steer"
          : choice === "steer"
            ? "drive"
            : choice === "pressure"
              ? "truePressure"
              : "pressure";
      return {
        ...current,
        gaugeSlots: current.gaugeSlots.map((item, index) => (index === position ? next : item)),
        ...(key === "angle" && (next === "drive" || next === "steer") ? { angleMode: next } : {}),
        ...(key === "pressure"
          ? { pressureMode: next === "truePressure" ? ("true" as const) : ("pressure" as const) }
          : {}),
      };
    });
  };
  const manualGear = config.manualGear.trim() === "" ? NaN : Number(config.manualGear);
  const { ranges } = config;
  const temperatureGauge = (key: "cpuTemp" | "temp", manual: number): MFDGaugeDatum => {
    const range = ranges[key];
    const datum = gauge(key, manual, range.min, range.max, fahrenheit ? "°F" : "°C");
    const converted =
      datum.value != undefined ? mfdTemperature(datum.value, config.temperatureUnit) : undefined;
    const convertedRange = {
      min: mfdTemperature(range.min, config.temperatureUnit),
      max: mfdTemperature(range.max, config.temperatureUnit),
    };
    return {
      ...datum,
      value: converted != undefined && Number.isFinite(converted) ? converted : undefined,
      ...(converted != undefined && !Number.isFinite(converted)
        ? { status: "invalid" as const }
        : {}),
      ...(fahrenheit ? mfdRoundedRange(convertedRange, 5) : convertedRange),
    };
  };
  const speedDatum = gauge(
    "speed",
    simulation?.speed ?? config.manualSpeed,
    ranges.speed.min,
    ranges.speed.max,
    config.speedUnit,
  );
  const convertedSpeed =
    speedDatum.value != undefined ? mfdSpeed(speedDatum.value, config.speedUnit) : undefined;
  const pressureDatum = gauge(
    "pressure",
    simulation?.pressure ?? config.manualPressure,
    ranges.pressure.min,
    ranges.pressure.max,
    "psi",
  );
  const temperatureReading: GaugeReading = config.manualMode
    ? (simulation?.temp ?? config.manualTemp)
    : gaugeReadings.temp;
  const pressureReading: GaugeReading = pressureDatum.value ?? pressureDatum.status ?? "waiting";
  const truePressure =
    typeof pressureReading === "number" && typeof temperatureReading === "number"
      ? (mfdTruePressure(pressureReading, temperatureReading) ?? "invalid")
      : missingStatus([pressureReading, temperatureReading]);
  const angleDatum = (mode: "drive" | "steer"): MFDGaugeDatum => {
    const raw = config.manualMode
      ? (simulation?.angle ?? (mode === "drive" ? config.manualDriveAngle : config.manualAngle))
      : gaugeReadings[mode];
    const command = config.manualMode
      ? (simulation?.angleCommand ??
        (mode === "drive" ? config.manualDriveCommand : config.manualSteerCommand))
      : gaugeReadings[`${mode}Command`];
    const factor = config.angleUnit === "rad" ? Math.PI / 180 : 1;
    const convert = (reading: GaugeReading): GaugeReading =>
      typeof reading === "number"
        ? reading * (config.manualMode ? factor : config.angleUnit === "rad" ? 1 : 180 / Math.PI)
        : reading;
    const angle = convert(raw);
    const commandValue = convert(command);
    return {
      value: typeof angle === "number" && Number.isFinite(angle) ? angle : undefined,
      status:
        typeof angle === "string"
          ? angle
          : typeof angle === "number" && Number.isFinite(angle)
            ? undefined
            : "invalid",
      commandValue:
        typeof commandValue === "number" && Number.isFinite(commandValue)
          ? commandValue
          : undefined,
      commandStatus:
        typeof commandValue === "string"
          ? commandValue
          : typeof commandValue === "number" && Number.isFinite(commandValue)
            ? undefined
            : "invalid",
      ...(config.angleUnit === "rad"
        ? mfdRoundedRange({ min: -90 * factor, max: 135 * factor }, 0.1)
        : { min: -90, max: 135 }),
      unit: config.angleUnit,
      tickCount: config.tickCounts.angle,
    };
  };
  const driveDatum = angleDatum("drive");
  const steerDatum = angleDatum("steer");
  const truePressureDatum: MFDGaugeDatum =
    typeof truePressure === "number"
      ? { ...pressureDatum, value: truePressure }
      : { ...pressureDatum, value: undefined, status: truePressure };
  const values: Record<MFDGaugeKey, MFDGaugeDatum> = {
    cpuTemp: temperatureGauge("cpuTemp", simulation?.cpuTemp ?? config.manualCpuTemp),
    gear: gauge(
      "gear",
      simulation?.gear ?? (Number.isSafeInteger(manualGear) ? manualGear : undefined),
      ranges.gear.min,
      ranges.gear.max,
      "",
    ),
    temp: temperatureGauge("temp", simulation?.temp ?? config.manualTemp),
    angle: config.angleMode === "drive" ? driveDatum : steerDatum,
    speed: {
      ...speedDatum,
      value:
        convertedSpeed != undefined && Number.isFinite(convertedSpeed) ? convertedSpeed : undefined,
      ...(convertedSpeed != undefined && !Number.isFinite(convertedSpeed)
        ? { status: "invalid" as const }
        : {}),
      ...(config.speedUnit === "m/s"
        ? mfdRoundedRange(
            {
              min: mfdSpeed(ranges.speed.min, config.speedUnit),
              max: mfdSpeed(ranges.speed.max, config.speedUnit),
            },
            5,
          )
        : ranges.speed),
    },
    pressure: config.pressureMode === "pressure" ? pressureDatum : truePressureDatum,
    voltage: gauge(
      "voltage",
      simulation?.voltage ?? config.manualVoltage,
      ranges.voltage.min,
      ranges.voltage.max,
      "V",
    ),
    current: gauge(
      "current",
      simulation?.current ?? config.manualCurrent,
      ranges.current.min,
      ranges.current.max,
      "A",
    ),
  };
  for (const key of tickKeys) {
    values[key].tickCount = config.tickCounts[key];
  }
  pressureDatum.tickCount = config.tickCounts.pressure;
  truePressureDatum.tickCount = config.tickCounts.pressure;
  const readoutContext = JSON.stringify([
    config.temperatureUnit,
    config.speedUnit,
    config.angleUnit,
    config.manualMode,
    gaugePaths,
    seekVersion,
  ]);
  const cpuTempValue = values.cpuTemp.value;
  const gearValue = values.gear.value;
  const tempValue = values.temp.value;
  const driveValue = driveDatum.value;
  const steerValue = steerDatum.value;
  const speedValue = values.speed.value;
  const pressureValue = pressureDatum.value;
  const truePressureValue = truePressureDatum.value;
  const voltageValue = values.voltage.value;
  const currentValue = values.current.value;
  const driveCommand = driveDatum.commandValue;
  const steerCommand = steerDatum.commandValue;
  useLayoutEffect(() => {
    const inputs = [
      cpuTempValue,
      gearValue,
      tempValue,
      driveValue,
      steerValue,
      speedValue,
      pressureValue,
      truePressureValue,
      voltageValue,
      currentValue,
      driveCommand,
      steerCommand,
    ];
    const previous = stableReadouts.context === readoutContext ? stableReadouts.values : {};
    const next: Partial<Record<ReadoutKey, number>> = {};
    for (const [index, key] of readoutKeys.entries()) {
      const value = inputs[index];
      if (value != undefined && Number.isFinite(value)) {
        next[key] = key === "gear" ? value : mfdStableLiveReadout(value, previous[key]);
      }
    }
    if (
      stableReadouts.context !== readoutContext ||
      readoutKeys.some((key) => stableReadouts.values[key] !== next[key])
    ) {
      setStableReadouts({ context: readoutContext, values: next });
    }
  }, [
    stableReadouts,
    readoutContext,
    config.angleUnit,
    cpuTempValue,
    gearValue,
    tempValue,
    driveValue,
    steerValue,
    speedValue,
    pressureValue,
    truePressureValue,
    voltageValue,
    currentValue,
    driveCommand,
    steerCommand,
  ]);
  if (stableReadouts.context === readoutContext) {
    for (const key of ["cpuTemp", "gear", "temp", "speed", "voltage", "current"] as const) {
      values[key].displayValue = stableReadouts.values[key];
    }
    driveDatum.displayValue = stableReadouts.values.drive;
    steerDatum.displayValue = stableReadouts.values.steer;
    driveDatum.commandDisplayValue = stableReadouts.values.driveCommand;
    steerDatum.commandDisplayValue = stableReadouts.values.steerCommand;
    pressureDatum.displayValue = stableReadouts.values.pressure;
    truePressureDatum.displayValue = stableReadouts.values.truePressure;
  }
  const slotValues: Record<MFDGaugeChoice, MFDGaugeDatum> = {
    speed: values.speed,
    drive: driveDatum,
    steer: steerDatum,
    temp: values.temp,
    pressure: pressureDatum,
    truePressure: truePressureDatum,
    voltage: values.voltage,
    current: values.current,
  };
  const sideLayout = focusedSection === "gauges" && wideGaugeSection && focusedGauge == undefined;

  return (
    <main
      style={{
        boxSizing: "border-box",
        position: "relative",
        width: "100%",
        height: "100%",
        minWidth: 0,
        minHeight: 0,
        padding: "8px",
        background: "#151a1c",
        color: "#ffffff",
        fontFamily,
        display: "flex",
        flexDirection: "column",
        gap: "8px",
      }}
    >
      {config.manualMode ? <DevModeRibbon /> : undefined}
      <nav
        aria-label="MFD pages"
        style={{
          display: "flex",
          // Match 11% of an ODRIVE card at its default minimum row height and above.
          flex: "0 0 max(25.3px, calc(5.5% - 1.54px))",
          marginTop: "5px",
          minHeight: 0,
          boxSizing: "border-box",
          background: "#1d3e42",
          borderRadius: "4px",
        }}
      >
        {(["previous", "title", "next"] as const).map((part) =>
          part === "title" ? (
            <div key={part} style={{ flex: "1 1 0", minWidth: 0, minHeight: 0 }}>
              <FitText
                text={`RB${config.roboBallNumber} MULTI-FUNCTION DISPLAY`}
                accessibleLabel={`RB${config.roboBallNumber} multi-function display, ${config.mode === "navigation" ? "Navigation" : "Robot state graph"} page`}
                maxFontSize={config.fontSize}
                fontFamily={fontFamily}
                noWrap
              />
            </div>
          ) : (
            <button
              key={part}
              type="button"
              aria-label={`${part === "previous" ? "Previous" : "Next"} MFD page`}
              onClick={() => {
                setConfig((current) => ({
                  ...current,
                  mode: current.mode === "navigation" ? "graph" : "navigation",
                }));
              }}
              style={{
                flex: "0 0 26px",
                minWidth: 0,
                padding: 0,
                color: "#fff",
                background: "transparent",
                border: 0,
                cursor: "pointer",
                fontSize: Math.min(config.fontSize, 24),
                lineHeight: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
                zIndex: 2,
              }}
            >
              {part === "previous" ? "\u2039" : "\u203a"}
            </button>
          ),
        )}
      </nav>
      <div
        aria-label="MFD section titles"
        style={{
          display: "grid",
          gridTemplateColumns: focusedSection ? "minmax(0, 1fr)" : "minmax(0, 2fr) minmax(0, 1fr)",
          gap: "8px",
          flex: "0 0 14px",
          minHeight: 0,
          padding: "0 4px",
        }}
      >
        {(
          [
            {
              key: "left",
              title: config.mode === "navigation" ? "Navigation" : "Robot State Graph",
            },
            { key: "gauges", title: "Gauges" },
          ] as const
        )
          .filter(({ key }) => !focusedSection || focusedSection === key)
          .map(({ key, title }) => (
            <button
              key={key}
              type="button"
              aria-label={`${focusedSection === key ? "Restore" : "Expand"} ${title} section`}
              onClick={() => {
                setFocusedSection((current) => (current === key ? undefined : key));
              }}
              style={{
                minWidth: 0,
                minHeight: 0,
                padding: 0,
                border: 0,
                background: "transparent",
                cursor: focusedSection === key ? "zoom-out" : "zoom-in",
              }}
            >
              <FitText
                text={title}
                accessibleLabel={title}
                maxFontSize={panelSubtitleFontSize(config.fontSize)}
                fontFamily={fontFamily}
                color="#78d1d6"
                noWrap
                align="left"
                uppercase={false}
              />
            </button>
          ))}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: focusedSection ? "minmax(0, 1fr)" : "minmax(0, 2fr) minmax(0, 1fr)",
          gap: "8px",
          flex: "1 1 0",
          minWidth: 0,
          minHeight: 0,
        }}
      >
        {focusedSection !== "gauges" && (
          <MFDLeft
            mode={config.mode}
            graphs={config.graphs.slice(0, config.graphCount).map((item, index) =>
              item.paths.map((path, trace) => ({
                path: graphSimulationKey
                  ? config.simulatedGraphSources[index]![trace] === "none"
                    ? ""
                    : `Simulated ${MFD_GRAPH_SIMULATION_OPTIONS.find((option) => option.value === config.simulatedGraphSources[index]![trace])!.label}`
                  : path,
                color: item.colors[trace]!,
                title: item.titles[trace]!,
                unit: graphSimulationKey
                  ? MFD_GRAPH_SIMULATION_OPTIONS.find(
                      (option) => option.value === config.simulatedGraphSources[index]![trace],
                    )!.unit
                  : item.units[trace]!,
                samples: graph.samples[index * MFD_TRACE_COUNT + trace]!,
              })),
            )}
            now={graph.now}
            graphKey={`${graphPathKey}:${graphSimulationKey}:${seekVersion}:${String(config.manualMode)}`}
            lineWidth={graphLineWidth}
            simulated={graphSimulationKey !== ""}
            fontFamily={fontFamily}
            numberFontFamily={numberFontFamily}
            fontSize={config.fontSize}
            showAlignmentBounds={config.showGraphAlignmentBounds}
          />
        )}
        {focusedSection !== "left" && (
          <section
            ref={gaugeSection}
            aria-label="Gauge section"
            onKeyDown={(event) => {
              if (event.key === "Escape" && focusedGauge != undefined) {
                setFocusedGauge(undefined);
              }
            }}
            style={{
              minWidth: 0,
              minHeight: 0,
              background: "#1d2427",
              borderRadius: "4px",
              display: "flex",
              flexDirection: sideLayout ? "row" : "column",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div
              role="group"
              aria-label="Gauge size adjustments"
              style={{
                position: "absolute",
                top: 4,
                right: 4,
                zIndex: 2,
                display: "flex",
                width: gaugeControlDimensions.width * 3,
                maxWidth: "calc(100% - 8px)",
                height: gaugeControlDimensions.height,
                background: "#1d2427",
              }}
            >
              {[
                { change: 5, label: "Increase gauge size by 5%", icon: "+" },
                { change: -5, label: "Decrease gauge size by 5%", icon: "−" },
                { change: 0, label: "Reset gauge size to 100%", icon: "↺" },
              ].map(({ change, label, icon }) => (
                <button
                  key={change}
                  type="button"
                  aria-label={label}
                  title={`${label} (current ${config.gaugeScalePercent}%)`}
                  disabled={
                    (change > 0 && config.gaugeScalePercent >= 125) ||
                    (change < 0 && config.gaugeScalePercent <= 75)
                  }
                  onClick={() => {
                    setConfig((current) => ({
                      ...current,
                      gaugeScalePercent:
                        change === 0
                          ? 100
                          : Math.max(75, Math.min(125, current.gaugeScalePercent + change)),
                    }));
                  }}
                  style={{
                    flex: "1 1 0",
                    minWidth: 0,
                    padding: 0,
                    border: 0,
                    background: "#1d2427",
                    color: "#75dbe4",
                    cursor: "pointer",
                    font: "inherit",
                    fontSize: gaugeControlDimensions.height * 0.75,
                    lineHeight: 1.15,
                    overflow: "hidden",
                  }}
                >
                  {icon}
                </button>
              ))}
            </div>
            <div
              data-mfd-gauge-cluster=""
              style={{
                display: "flex",
                flexDirection: sideLayout ? "row" : "column",
                flex: "1 1 0",
                width: "100%",
                height: "100%",
                minWidth: 0,
                minHeight: 0,
                position: "relative",
                transform: `scale(${config.gaugeScalePercent / 100})`,
                transformOrigin: "center",
              }}
            >
              <MFDGauges
                values={values}
                slots={config.gaugeSlots}
                slotValues={slotValues}
                fontFamily={fontFamily}
                numberFontFamily={numberFontFamily}
                fontSize={config.fontSize}
                focused={focusedGauge === "cpuTemp" || focusedGauge === "gear" ? 0 : focusedGauge}
                referenceOnly={focusedGauge === "cpuTemp" || focusedGauge === "gear"}
                compactFocused={focusedSection !== "gauges"}
                onToggleTemperature={toggleTemperatureUnit}
                onToggleSpeed={toggleSpeedUnit}
                onToggleAngle={toggleAngleUnit}
                angleMode={config.angleMode}
                pressureMode={config.pressureMode}
                sideLayout={sideLayout}
                onToggleGaugeMode={toggleGaugeMode}
                onToggle={(key) => {
                  setFocusedGauge((current) => (current === key ? undefined : key));
                }}
              />
              {(focusedGauge == undefined ||
                focusedGauge === "cpuTemp" ||
                focusedGauge === "gear") && (
                <MFDVerticalGauges
                  values={values}
                  fontFamily={fontFamily}
                  numberFontFamily={numberFontFamily}
                  fontSize={config.fontSize}
                  focused={typeof focusedGauge === "string" ? focusedGauge : undefined}
                  sideLayout={sideLayout}
                  onToggleTemperature={toggleTemperatureUnit}
                  onToggle={(key) => {
                    setFocusedGauge((current) => (current === key ? undefined : key));
                  }}
                />
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

export function initMFDPanel(context: PanelExtensionContext): () => void {
  const root = createRoot(context.panelElement);
  root.render(<MFDPanel context={context} />);
  return () => {
    root.unmount();
  };
}
