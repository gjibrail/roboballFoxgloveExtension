import { PanelExtensionContext, SettingsTreeAction, SettingsTreeField } from "@foxglove/extension";
import { ReactElement, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import {
  DevModeRibbon,
  FitText,
  WARNING_YELLOW as COLOR_WARN,
  parseMessagePath,
} from "./ESTOPPanel";

const CELL_COUNT = 10;
const SIMULATION_PERIOD_MS = 60_000;

type CellReading = number | undefined;
type PackStatus = "waiting" | "invalid" | "unconfigured";
type Diagnostics = { cells: CellReading[] };
type Telemetry = {
  status: string;
  soc: number | undefined;
  packVoltage: number | undefined;
  packCurrent: number | undefined;
  bmsTemp: number | undefined;
};

type PanelConfig = {
  diagnosticsTopic: string;
  telemetryTopic: string;
  minVoltage: number;
  maxVoltage: number;
  critLow: number;
  warnLow: number;
  warnHigh: number;
  critHigh: number;
  allowedImbalanceMv: number;
  useNasalization: boolean;
  showSummary: boolean;
  showStatusLine: boolean;
  fontSize: number;
  manualMode: boolean;
  simulate: boolean;
  manualCells: number[];
  manualStatus: string;
  manualCurrent: number;
};

type Scenario = { label: string; cells: number[] };

const batteryStatuses = [
  "Charging",
  "Fully charged",
  "Discharging",
  "Regeneration",
  "Idle",
  "Fault",
];

const COLOR_OK = "#00a83f";
const COLOR_CRIT = "#c62828";
const COLOR_NONE = "#546e7a";
const TRACK_COLOR = "#232b2e";

const defaultConfig: PanelConfig = {
  diagnosticsTopic: "/tiny_bms/battery_diagnostics",
  telemetryTopic: "/tiny_bms/battery_telemetry",
  // Limits from BMS_SP.ecf: fully discharged 3.00, fully charged 3.60, cutoffs 2.50 / 3.65.
  minVoltage: 3.0,
  maxVoltage: 3.6,
  critLow: 2.5,
  warnLow: 3.0,
  warnHigh: 3.62,
  critHigh: 3.65,
  allowedImbalanceMv: 15,
  useNasalization: true,
  showSummary: true,
  showStatusLine: true,
  fontSize: 26,
  manualMode: false,
  simulate: false,
  manualCells: Array.from({ length: CELL_COUNT }, () => 3.3),
  manualStatus: "Discharging",
  manualCurrent: -10,
};

const scenarios: Record<string, Scenario> = {
  full: { label: "Fully charged (3.60)", cells: Array.from({ length: CELL_COUNT }, () => 3.6) },
  nominal: {
    label: "Nominal (balanced)",
    cells: [3.31, 3.32, 3.31, 3.3, 3.32, 3.31, 3.3, 3.31, 3.32, 3.3],
  },
  low: {
    label: "Low (warning)",
    cells: [3.02, 3.01, 3.03, 3.0, 3.02, 3.01, 3.03, 3.02, 3.01, 3.02],
  },
  imbalanced: {
    label: "Imbalanced (over 15 mV)",
    cells: [3.32, 3.31, 3.33, 3.3, 3.3, 3.34, 3.31, 3.29, 3.32, 3.31],
  },
  weakCell: {
    label: "One weak cell (critical)",
    cells: [3.3, 3.31, 3.3, 3.29, 3.3, 2.5, 3.31, 3.3, 3.29, 3.3],
  },
  overVoltage: {
    label: "Over-voltage cell",
    cells: [3.58, 3.6, 3.62, 3.58, 3.59, 3.65, 3.6, 3.59, 3.58, 3.6],
  },
  empty: { label: "Fully discharged (3.00)", cells: Array.from({ length: CELL_COUNT }, () => 3.0) },
};

function toCellArray(value: unknown): CellReading[] | undefined {
  let list: unknown[] | undefined;
  if (Array.isArray(value)) {
    list = value as unknown[];
  } else if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
    list = Array.from(value as unknown as ArrayLike<number>);
  }
  if (!list) {
    return undefined;
  }
  return Array.from({ length: CELL_COUNT }, (_, i) => {
    const entry = list[i];
    // The BMS reports unused or unread cells as zero.
    return typeof entry === "number" && Number.isFinite(entry) && entry > 0 ? entry : undefined;
  });
}

function finiteOrUndefined(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function toTelemetry(message: unknown): Telemetry | undefined {
  if (typeof message !== "object" || message == null) {
    return undefined;
  }
  const fields = message as Record<string, unknown>;
  return {
    status: typeof fields.status === "string" ? fields.status : "Unknown",
    soc: finiteOrUndefined(fields.soc),
    packVoltage: finiteOrUndefined(fields.pack_voltage),
    packCurrent: finiteOrUndefined(fields.pack_current),
    bmsTemp: finiteOrUndefined(fields.bms_temp),
  };
}

function toDiagnostics(message: unknown): Diagnostics | undefined {
  if (typeof message !== "object" || message == null) {
    return undefined;
  }
  const fields = message as Record<string, unknown>;
  const cells = toCellArray(fields.cell_voltages);
  if (!cells) {
    return undefined;
  }
  return { cells };
}

function statusColor(status: string): string {
  switch (status.toLowerCase()) {
    case "charging":
    case "regeneration":
      return "#0e7490";
    case "fully charged":
      return COLOR_OK;
    case "discharging":
      return "#1565c0";
    case "idle":
      return COLOR_NONE;
    case "fault":
      return COLOR_CRIT;
    default:
      return COLOR_WARN;
  }
}

function statusLineText(telemetry: Telemetry): string {
  const parts = [telemetry.status.toUpperCase()];
  if (telemetry.soc != undefined) {
    parts.push(`SOC ${telemetry.soc.toFixed(0)}%`);
  }
  if (telemetry.packVoltage != undefined) {
    parts.push(`${telemetry.packVoltage.toFixed(1)}V`);
  }
  if (telemetry.packCurrent != undefined) {
    parts.push(`${telemetry.packCurrent.toFixed(1)}A`);
  }
  return parts.join("  ");
}

function simulatedCells(elapsedMs: number): number[] {
  const progress = (elapsedMs % SIMULATION_PERIOD_MS) / SIMULATION_PERIOD_MS;
  return Array.from({ length: CELL_COUNT }, (_, i) => {
    const spread = Math.sin(i * 2.4) * 0.004;
    // Cell 7 sags faster than the rest so the spread grows during the discharge.
    const sag = i === 6 ? 0.06 * progress : 0;
    return Math.min(3.6, Math.max(2.9, 3.6 - progress * 0.6 + spread - sag));
  });
}

function cellColor(voltage: CellReading, config: PanelConfig): string {
  if (voltage == undefined) {
    return COLOR_NONE;
  }
  if (voltage <= config.critLow || voltage >= config.critHigh) {
    return COLOR_CRIT;
  }
  if (voltage <= config.warnLow || voltage >= config.warnHigh) {
    return COLOR_WARN;
  }
  return COLOR_OK;
}

function fillPercent(voltage: CellReading, config: PanelConfig): number {
  const range = config.maxVoltage - config.minVoltage;
  if (voltage == undefined || range <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, ((voltage - config.minVoltage) / range) * 100));
}

function formatVoltage(voltage: CellReading): string {
  return voltage == undefined ? "--" : voltage.toFixed(2);
}

const numberKeys = [
  "minVoltage",
  "maxVoltage",
  "critLow",
  "warnLow",
  "warnHigh",
  "critHigh",
  "allowedImbalanceMv",
  "fontSize",
] as const;

function initialConfig(initialState: Partial<PanelConfig> | undefined): PanelConfig {
  const saved = { ...initialState };
  // Replaced by the two topic settings; drop the draft's invented path.
  delete (saved as { cellsPath?: string }).cellsPath;
  const manualCells = Array.isArray(saved.manualCells) ? saved.manualCells : [];
  return {
    ...defaultConfig,
    ...saved,
    // Simulation always starts off so a reloaded layout never shows fake data.
    simulate: false,
    manualCells: defaultConfig.manualCells.map((fallback, i) => {
      const entry = manualCells[i];
      return typeof entry === "number" ? entry : fallback;
    }),
  };
}

function BatteryPanel({ context }: { context: PanelExtensionContext }): ReactElement {
  const [config, setConfig] = useState<PanelConfig>(() =>
    initialConfig(context.initialState as Partial<PanelConfig> | undefined),
  );
  const [diagnostics, setDiagnostics] = useState<Diagnostics | PackStatus>("unconfigured");
  const [telemetry, setTelemetry] = useState<Telemetry | PackStatus>("unconfigured");
  const [simulatedElapsed, setSimulatedElapsed] = useState(0);

  const actionHandler = useCallback((action: SettingsTreeAction) => {
    if (action.action !== "update") {
      return;
    }

    const [, key] = action.payload.path;
    const { value } = action.payload;
    if (typeof key !== "string") {
      return;
    }

    if (key === "scenario" && typeof value === "string") {
      const scenario = scenarios[value];
      if (scenario) {
        setConfig((current) => ({
          ...current,
          manualCells: [...scenario.cells],
          manualMode: true,
          simulate: false,
        }));
      }
      return;
    }

    if (key === "manualStatus" && typeof value === "string") {
      setConfig((current) => ({ ...current, manualStatus: value }));
      return;
    }
    if (key === "manualCurrent" && typeof value === "number" && Number.isFinite(value)) {
      setConfig((current) => ({ ...current, manualCurrent: value }));
      return;
    }

    const cellMatch = /^manualCell(\d+)$/.exec(key);
    if (cellMatch && typeof value === "number" && Number.isFinite(value)) {
      const index = Number(cellMatch[1]);
      setConfig((current) => ({
        ...current,
        manualCells: current.manualCells.map((voltage, i) => (i === index ? value : voltage)),
      }));
    } else if (
      (key === "diagnosticsTopic" || key === "telemetryTopic") &&
      typeof value === "string"
    ) {
      setConfig((current) => ({ ...current, [key]: value }));
    } else if (
      typeof value === "boolean" &&
      ["useNasalization", "showSummary", "showStatusLine", "manualMode", "simulate"].includes(key)
    ) {
      setConfig((current) => ({ ...current, [key]: value }));
    } else if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      numberKeys.includes(key as (typeof numberKeys)[number])
    ) {
      setConfig((current) => ({ ...current, [key]: value }));
    }
  }, []);

  useEffect(() => {
    context.saveState(config);

    const voltageField = (
      label: string,
      key: string,
      value: number,
    ): [string, SettingsTreeField] => [
      key,
      { label, input: "number", value, step: 0.01, min: 0, max: 5, precision: 2 },
    ];

    context.updatePanelSettingsEditor({
      actionHandler,
      nodes: {
        topic: {
          label: "Topics",
          fields: {
            diagnosticsTopic: {
              label: "Diagnostics",
              input: "messagepath",
              value: config.diagnosticsTopic,
              help: "Provides cell_voltages (16 entries, first 10 shown).",
            },
            telemetryTopic: {
              label: "Telemetry",
              input: "messagepath",
              value: config.telemetryTopic,
              help: "Provides status, soc, pack_voltage, pack_current and bms_temp for the status line.",
            },
          },
        },
        scale: {
          label: "Scale & Thresholds",
          fields: Object.fromEntries([
            voltageField("Empty (bar bottom)", "minVoltage", config.minVoltage),
            voltageField("Full (bar top)", "maxVoltage", config.maxVoltage),
            voltageField("Critical Low", "critLow", config.critLow),
            voltageField("Warning Low", "warnLow", config.warnLow),
            voltageField("Warning High", "warnHigh", config.warnHigh),
            voltageField("Critical High", "critHigh", config.critHigh),
            [
              "allowedImbalanceMv",
              {
                label: "Allowed Imbalance (mV)",
                input: "number",
                value: config.allowedImbalanceMv,
                step: 1,
                min: 0,
                max: 500,
                help: "The pack summary turns amber when highest minus lowest cell exceeds this.",
              },
            ],
          ]),
        },
        appearance: {
          label: "Appearance",
          fields: {
            useNasalization: {
              label: "Use Nasalization Font",
              input: "boolean",
              value: config.useNasalization,
              help: "Uses the Nasalization font when installed; otherwise falls back to monospace.",
            },
            showStatusLine: {
              label: "Show Status Line",
              input: "boolean",
              value: config.showStatusLine,
              help: "Shows BMS status, state of charge, pack voltage and current.",
            },
            showSummary: {
              label: "Show Imbalance Bar",
              input: "boolean",
              value: config.showSummary,
              help: "Shows the cell voltage spread, flagged when it exceeds the allowed imbalance.",
            },
            fontSize: {
              label: "Panel Font Size",
              input: "number",
              value: config.fontSize,
              step: 1,
              min: 12,
              max: 36,
            },
          },
        },
        developer: {
          label: "Developer",
          fields: {
            manualMode: {
              label: "Use Manual Values",
              input: "boolean",
              value: config.manualMode,
              help: "Use the values below instead of the ROS topic.",
            },
            simulate: {
              label: "Simulate Discharge",
              input: "boolean",
              value: config.simulate,
              help: "Runs a 60 second full-to-empty cycle with one cell sagging faster. Needs Use Manual Values.",
            },
            scenario: {
              label: "Load Scenario",
              input: "select",
              value: undefined,
              options: [
                { label: "Select...", value: undefined },
                ...Object.entries(scenarios).map(([value, scenario]) => ({
                  label: scenario.label,
                  value,
                })),
              ],
              help: "Fills the cell values below and turns on Use Manual Values.",
            },
            manualStatus: {
              label: "BMS Status",
              input: "select",
              value: config.manualStatus,
              options: batteryStatuses.map((status) => ({ label: status, value: status })),
            },
            manualCurrent: {
              label: "Pack Current (A)",
              input: "number",
              value: config.manualCurrent,
              step: 1,
              precision: 1,
            },
            ...Object.fromEntries(
              config.manualCells.map((voltage, i) =>
                voltageField(`Cell ${i + 1}`, `manualCell${i}`, voltage),
              ),
            ),
          },
        },
      },
    });
  }, [actionHandler, config, context]);

  useEffect(() => {
    const diagnosticsPath = parseMessagePath(config.diagnosticsTopic);
    const telemetryPath = parseMessagePath(config.telemetryTopic);
    const topics = [...new Set([diagnosticsPath?.topic, telemetryPath?.topic])].filter(
      (topic): topic is string => topic != undefined,
    );
    context.subscribe(config.manualMode ? [] : topics.map((topic) => ({ topic })));
    setDiagnostics(diagnosticsPath ? "waiting" : "unconfigured");
    setTelemetry(telemetryPath ? "waiting" : "unconfigured");
  }, [config.diagnosticsTopic, config.telemetryTopic, config.manualMode, context]);

  useLayoutEffect(() => {
    const diagnosticsPath = parseMessagePath(config.diagnosticsTopic);
    const telemetryPath = parseMessagePath(config.telemetryTopic);

    context.onRender = (renderState, done) => {
      const currentFrame = renderState.currentFrame;
      if (currentFrame && currentFrame.length > 0) {
        for (const event of currentFrame) {
          if (event.topic === diagnosticsPath?.topic) {
            setDiagnostics(toDiagnostics(event.message) ?? "invalid");
          }
          if (event.topic === telemetryPath?.topic) {
            setTelemetry(toTelemetry(event.message) ?? "invalid");
          }
        }
      }
      done();
    };

    context.watch("topics");
    context.watch("currentFrame");
  }, [config.diagnosticsTopic, config.telemetryTopic, context]);

  const simulating = config.manualMode && config.simulate;
  useEffect(() => {
    if (!simulating) {
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      setSimulatedElapsed(Date.now() - start);
    }, 100);
    return () => {
      clearInterval(timer);
    };
  }, [simulating]);

  const panelFontFamily = config.useNasalization
    ? '"Nasalization", "Cascadia Code", "IBM Plex Mono", monospace'
    : '"Cascadia Code", "IBM Plex Mono", monospace';

  let readings: CellReading[];
  let status: PackStatus | undefined;
  let statusLine: { text: string; color: string };
  if (config.manualMode) {
    readings = simulating ? simulatedCells(simulatedElapsed) : config.manualCells;
    const manualKnown = readings.filter((voltage): voltage is number => voltage != undefined);
    const manualSoc =
      manualKnown.length > 0
        ? manualKnown.reduce((a, b) => a + fillPercent(b, config), 0) / manualKnown.length
        : undefined;
    statusLine = {
      text: statusLineText({
        status: config.manualStatus,
        soc: manualSoc,
        packVoltage: manualKnown.reduce((a, b) => a + b, 0),
        packCurrent: config.manualCurrent,
        bmsTemp: undefined,
      }),
      color: statusColor(config.manualStatus),
    };
  } else {
    if (typeof diagnostics === "string") {
      readings = Array.from({ length: CELL_COUNT }, () => undefined);
      status = diagnostics;
    } else {
      readings = diagnostics.cells;
    }
    if (typeof telemetry === "string") {
      statusLine = {
        text:
          telemetry === "invalid"
            ? "INVALID DATA"
            : telemetry === "waiting"
              ? "NO DATA"
              : "NOT CONFIGURED",
        color: telemetry === "invalid" ? COLOR_WARN : COLOR_NONE,
      };
    } else {
      statusLine = { text: statusLineText(telemetry), color: statusColor(telemetry.status) };
    }
  }

  const known = readings.filter((voltage): voltage is number => voltage != undefined);
  const spreadMv =
    known.length > 0 ? Math.round((Math.max(...known) - Math.min(...known)) * 1000) : 0;
  const imbalanced = status == undefined && spreadMv > config.allowedImbalanceMv;
  const summaryText =
    status === "invalid"
      ? "INVALID DATA"
      : status === "waiting"
        ? "NO DATA"
        : status === "unconfigured"
          ? "NOT CONFIGURED"
          : known.length === 0
            ? "NO DATA"
            : `${imbalanced ? "IMBALANCE  " : ""}Δ ${spreadMv} MV`;

  const renderCell = (voltage: CellReading, index: number): ReactElement => {
    const color = cellColor(voltage, config);
    return (
      <article
        key={index}
        aria-label={`Cell ${index + 1}: ${voltage == undefined ? "no data" : `${formatVoltage(voltage)} volts`}`}
        style={{
          boxSizing: "border-box",
          minWidth: 0,
          minHeight: 0,
          padding: "4px",
          border: `1px solid ${color}`,
          borderRadius: "4px",
          background: "#1d2427",
          display: "flex",
          flexDirection: "column",
          gap: "4px",
        }}
      >
        <div style={{ flex: "1 1 0", minHeight: 0 }}>
          <FitText
            text={formatVoltage(voltage)}
            accessibleLabel={`Cell ${index + 1} voltage`}
            maxFontSize={Math.round(config.fontSize * 0.7)}
            fontFamily={panelFontFamily}
          />
        </div>
        <div
          style={{
            flex: "5 1 0",
            minHeight: 0,
            borderRadius: "2px",
            background: TRACK_COLOR,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: `${fillPercent(voltage, config)}%`,
              background: color,
              transition: "height 120ms linear, background 120ms linear",
            }}
          />
        </div>
        <div style={{ flex: "1 1 0", minHeight: 0, opacity: 0.8 }}>
          <FitText
            text={String(index + 1)}
            accessibleLabel={`Cell ${index + 1}`}
            maxFontSize={Math.round(config.fontSize * 0.6)}
            fontFamily={panelFontFamily}
          />
        </div>
      </article>
    );
  };

  return (
    <main
      style={{
        boxSizing: "border-box",
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: 0,
        padding: "8px",
        background: "#151a1c",
        color: "#f2f5f4",
        fontFamily: panelFontFamily,
        display: "flex",
        flexDirection: "column",
        gap: "8px",
      }}
    >
      {config.manualMode ? <DevModeRibbon /> : undefined}
      {config.showStatusLine ? (
        <div
          style={{
            flex: "0 0 12%",
            minHeight: 0,
            padding: "0 4px",
            borderRadius: "4px",
            background: statusLine.color,
          }}
        >
          <FitText
            text={statusLine.text}
            accessibleLabel={`Battery status: ${statusLine.text}`}
            maxFontSize={Math.round(config.fontSize * 0.7)}
            fontFamily={panelFontFamily}
          />
        </div>
      ) : undefined}
      <section
        style={{
          flex: "1 1 0",
          minHeight: 0,
          display: "grid",
          gridTemplateColumns: `repeat(${CELL_COUNT}, minmax(0, 1fr))`,
          gridTemplateRows: "minmax(0, 1fr)",
          columnGap: "8px",
        }}
      >
        {readings.map(renderCell)}
      </section>
      {config.showSummary ? (
        <div
          style={{
            flex: "0 0 12%",
            minHeight: 0,
            padding: "0 4px",
            borderRadius: "4px",
            background: imbalanced ? COLOR_WARN : "transparent",
          }}
        >
          <FitText
            text={summaryText}
            accessibleLabel={`Pack summary: ${summaryText}`}
            maxFontSize={Math.round(config.fontSize * 0.7)}
            fontFamily={panelFontFamily}
          />
        </div>
      ) : undefined}
    </main>
  );
}

export function initBatteryPanel(context: PanelExtensionContext): () => void {
  const root = createRoot(context.panelElement);
  root.render(<BatteryPanel context={context} />);

  return () => {
    root.unmount();
  };
}
