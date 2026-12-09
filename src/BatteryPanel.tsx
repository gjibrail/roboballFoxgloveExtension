import { PanelExtensionContext, SettingsTreeAction, SettingsTreeField } from "@foxglove/extension";
import { ReactElement, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import {
  BatteryEventsView,
  BatteryLiveReadouts,
  BatterySettingsView,
  batteryControlStyle,
  batteryOperationText,
  batteryStateAppearance,
  batteryTitleCase,
} from "./BatteryViews";
import {
  DevModeRibbon,
  FitText,
  WARNING_YELLOW as COLOR_WARN,
  parseMessagePath,
} from "./ESTOPPanel";
import {
  BatteryDiagnostics,
  BatteryTelemetry,
  CellReading,
  parseBatteryDiagnostics,
  parseBatteryTelemetry,
} from "./batteryMessages";
import { useBundledFont } from "./bundledFonts";
import { formatLiveNumber } from "./liveNumber";
import {
  TemperatureUnit,
  measurementBaseFontSize,
  panelFeedbackFontSize,
  panelSubtitleFontSize,
} from "./odriveNumber";
import { BatteryPage, batteryScenarios, useBatteryOperations } from "./useBatteryOperations";

const CELL_COUNT = 10;
const pages: BatteryPage[] = ["live", "settings", "events"];
const pageLabels = { live: "BMS Telemetry", settings: "Settings", events: "Events & Statistics" };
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
type PackStatus = "waiting" | "invalid" | "unconfigured";
type PanelConfig = {
  page: BatteryPage;
  registerService: string;
  commandService: string;
  diagnosticsTopic: string;
  telemetryTopic: string;
  minVoltage: number;
  maxVoltage: number;
  critLow: number;
  warnLow: number;
  warnHigh: number;
  critHigh: number;
  allowedImbalanceMv: number;
  currentChargeMax?: number;
  currentDischargeMax?: number;
  temperatureUnit: TemperatureUnit;
  fontSize: number;
  manualMode: boolean;
  simulate: boolean;
  manualCells: number[];
  manualStatus: string;
  manualCurrent: number;
  manualBmsTemp: number;
  manualPackTemp1: number;
  manualPackTemp2: number;
  manualSensorsDisconnected: boolean;
  manualTelemetryLoss: boolean;
  manualDiagnosticsLoss: boolean;
  manualBalancingRequested: number;
  manualBalancingActive: number;
  manualEvent: string;
};
const defaultConfig: PanelConfig = {
  page: "live",
  registerService: "/tiny_bms/register_access",
  commandService: "/tiny_bms/bms_commands",
  diagnosticsTopic: "/tiny_bms/battery_diagnostics",
  telemetryTopic: "/tiny_bms/battery_telemetry",
  // Display defaults from BMS_SP.ecf; these never write the BMS.
  minVoltage: 3,
  maxVoltage: 3.6,
  critLow: 2.5,
  warnLow: 3,
  warnHigh: 3.62,
  critHigh: 3.65,
  allowedImbalanceMv: 15,
  temperatureUnit: "\u00b0C",
  fontSize: 26,
  manualMode: false,
  simulate: false,
  manualCells: Array.from({ length: CELL_COUNT }, () => 3.3),
  manualStatus: "Discharging",
  manualCurrent: -10,
  manualBmsTemp: 27,
  manualPackTemp1: 25,
  manualPackTemp2: 26,
  manualSensorsDisconnected: false,
  manualTelemetryLoss: false,
  manualDiagnosticsLoss: false,
  manualBalancingRequested: 0,
  manualBalancingActive: 0,
  manualEvent: "No event received during this run",
};
const scenarios: Record<string, { label: string; cells: number[] }> = {
  full: { label: "Fully Charged (3.60)", cells: Array.from({ length: CELL_COUNT }, () => 3.6) },
  nominal: {
    label: "Nominal (Balanced)",
    cells: [3.31, 3.32, 3.31, 3.3, 3.32, 3.31, 3.3, 3.31, 3.32, 3.3],
  },
  low: { label: "Low (Warning)", cells: [3.02, 3.01, 3.03, 3, 3.02, 3.01, 3.03, 3.02, 3.01, 3.02] },
  imbalanced: {
    label: "Imbalanced (Over 15 mV)",
    cells: [3.32, 3.31, 3.33, 3.3, 3.3, 3.34, 3.31, 3.29, 3.32, 3.31],
  },
  weakCell: {
    label: "One Weak Cell (Critical)",
    cells: [3.3, 3.31, 3.3, 3.29, 3.3, 2.5, 3.31, 3.3, 3.29, 3.3],
  },
  overVoltage: {
    label: "Over-Voltage Cell",
    cells: [3.58, 3.6, 3.62, 3.58, 3.59, 3.65, 3.6, 3.59, 3.58, 3.6],
  },
  empty: { label: "Fully Discharged (3.00)", cells: Array.from({ length: CELL_COUNT }, () => 3) },
};

function fillPercent(voltage: CellReading, config: PanelConfig): number {
  const range = config.maxVoltage - config.minVoltage;
  return voltage == undefined || range <= 0
    ? 0
    : Math.min(100, Math.max(0, ((voltage - config.minVoltage) / range) * 100));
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
function simulatedCells(elapsedMs: number): number[] {
  const progress = (elapsedMs % 60000) / 60000;
  return Array.from({ length: CELL_COUNT }, (_, index) =>
    Math.min(
      3.6,
      Math.max(
        2.9,
        3.6 - progress * 0.6 + Math.sin(index * 2.4) * 0.004 - (index === 6 ? 0.06 * progress : 0),
      ),
    ),
  );
}
function initialConfig(initialState: unknown): PanelConfig {
  const saved = initialState as Partial<PanelConfig> | undefined;
  const savedPage: unknown = saved?.page;
  const manualCells = Array.isArray(saved?.manualCells) ? saved.manualCells : [];
  const config: PanelConfig = {
    ...defaultConfig,
    ...saved,
    page:
      savedPage === "settings" || savedPage === "tools" || savedPage === "controls"
        ? ("settings" as const)
        : savedPage === "events"
          ? ("events" as const)
          : ("live" as const),
    registerService:
      typeof saved?.registerService === "string"
        ? saved.registerService
        : defaultConfig.registerService,
    commandService:
      typeof saved?.commandService === "string"
        ? saved.commandService
        : defaultConfig.commandService,
    simulate: false,
    temperatureUnit: saved?.temperatureUnit === "\u00b0F" ? "\u00b0F" : "\u00b0C",
    currentChargeMax:
      typeof saved?.currentChargeMax === "number" &&
      Number.isFinite(saved.currentChargeMax) &&
      saved.currentChargeMax > 0
        ? saved.currentChargeMax
        : undefined,
    currentDischargeMax:
      typeof saved?.currentDischargeMax === "number" &&
      Number.isFinite(saved.currentDischargeMax) &&
      saved.currentDischargeMax > 0
        ? saved.currentDischargeMax
        : undefined,
    manualCells: defaultConfig.manualCells.map((fallback, index) =>
      typeof manualCells[index] === "number" ? manualCells[index] : fallback,
    ),
  };
  delete (config as { cellsPath?: string }).cellsPath;
  delete (config as { useNasalization?: unknown }).useNasalization;
  delete (config as { useNasalizationMonoNumeric?: unknown }).useNasalizationMonoNumeric;
  return config;
}

function BatteryPanel({ context }: { context: PanelExtensionContext }): ReactElement {
  const [config, setConfig] = useState<PanelConfig>(() => initialConfig(context.initialState));
  const [diagnostics, setDiagnostics] = useState<BatteryDiagnostics | PackStatus>("unconfigured");
  const [telemetry, setTelemetry] = useState<BatteryTelemetry | PackStatus>("unconfigured");
  const [connected, setConnected] = useState(false);
  const [simulatedElapsed, setSimulatedElapsed] = useState(0);
  const [settingsError, setSettingsError] = useState<{ key: string; message: string }>();
  const operations = useBatteryOperations({
    context,
    registerService: config.registerService,
    commandService: config.commandService,
    manualMode: config.manualMode,
    page: config.page,
    connected: !config.manualMode && connected,
  });
  const { setScenario, refresh } = operations;
  const actionHandler = useCallback(
    (action: SettingsTreeAction) => {
      if (action.action !== "update") {
        return;
      }
      const [, key] = action.payload.path;
      const { value } = action.payload;
      if (typeof key !== "string") {
        return;
      }
      if (key === "serviceScenario" && typeof value === "string") {
        const scenario = batteryScenarios.find((entry) => entry === value);
        if (scenario) {
          setScenario(scenario);
          refresh();
        }
        return;
      }
      if (key === "temperatureUnit" && (value === "\u00b0C" || value === "\u00b0F")) {
        setConfig((current) => ({ ...current, temperatureUnit: value }));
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
      if ((key === "manualStatus" || key === "manualEvent") && typeof value === "string") {
        setConfig((current) => ({ ...current, [key]: value }));
        return;
      }
      const cellMatch = /^manualCell(\d+)$/.exec(key);
      if (cellMatch && typeof value === "number" && Number.isFinite(value)) {
        const index = Number(cellMatch[1]);
        setConfig((current) => ({
          ...current,
          manualCells: current.manualCells.map((voltage, cell) =>
            cell === index ? value : voltage,
          ),
        }));
      } else if (
        ["diagnosticsTopic", "telemetryTopic", "registerService", "commandService"].includes(key) &&
        typeof value === "string"
      ) {
        setConfig((current) => ({ ...current, [key]: value }));
      } else if (
        [
          "manualMode",
          "simulate",
          "manualSensorsDisconnected",
          "manualTelemetryLoss",
          "manualDiagnosticsLoss",
        ].includes(key) &&
        typeof value === "boolean"
      ) {
        setConfig((current) => ({ ...current, [key]: value }));
      } else if (
        (key === "currentChargeMax" || key === "currentDischargeMax") &&
        value == undefined
      ) {
        setSettingsError(undefined);
        setConfig((current) => ({ ...current, [key]: undefined }));
      } else if (
        [
          "minVoltage",
          "maxVoltage",
          "critLow",
          "warnLow",
          "warnHigh",
          "critHigh",
          "allowedImbalanceMv",
          "fontSize",
          "manualCurrent",
          "manualBmsTemp",
          "manualPackTemp1",
          "manualPackTemp2",
          "currentChargeMax",
          "currentDischargeMax",
        ].includes(key) &&
        typeof value === "number" &&
        Number.isFinite(value)
      ) {
        if ((key === "currentChargeMax" || key === "currentDischargeMax") && value <= 0) {
          setSettingsError({ key, message: "Enter a positive current or leave blank." });
          return;
        }
        setSettingsError(undefined);
        setConfig((current) => ({ ...current, [key]: value }));
      }
    },
    [setScenario, refresh],
  );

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
          label: "Topics & Services",
          fields: {
            registerService: {
              label: "Register Service",
              input: "string",
              value: config.registerService,
            },
            commandService: {
              label: "Command Service",
              input: "string",
              value: config.commandService,
            },
            diagnosticsTopic: {
              label: "Diagnostics",
              input: "messagepath",
              value: config.diagnosticsTopic,
            },
            telemetryTopic: {
              label: "Telemetry",
              input: "messagepath",
              value: config.telemetryTopic,
            },
          },
        },
        scale: {
          label: "Display Scales",
          fields: Object.fromEntries([
            voltageField("Empty (Bar Bottom)", "minVoltage", config.minVoltage),
            voltageField("Full (Bar Top)", "maxVoltage", config.maxVoltage),
            voltageField("Critical Low", "critLow", config.critLow),
            voltageField("Warning Low", "warnLow", config.warnLow),
            voltageField("Warning High", "warnHigh", config.warnHigh),
            voltageField("Critical High", "critHigh", config.critHigh),
            [
              "currentChargeMax",
              {
                label: "Charge Current Scale (A)",
                input: "number",
                value: config.currentChargeMax,
                min: 0.1,
                help: "Blank uses the BMS charge cutoff.",
                error:
                  settingsError?.key === "currentChargeMax" ? settingsError.message : undefined,
              },
            ],
            [
              "currentDischargeMax",
              {
                label: "Discharge Current Scale (A)",
                input: "number",
                value: config.currentDischargeMax,
                min: 0.1,
                help: "Blank uses the BMS discharge cutoff.",
                error:
                  settingsError?.key === "currentDischargeMax" ? settingsError.message : undefined,
              },
            ],
          ]),
        },
        appearance: {
          label: "Appearance",
          fields: {
            temperatureUnit: {
              label: "Temperature Units",
              input: "select",
              value: config.temperatureUnit,
              options: [
                { label: "Celsius (\u00b0C)", value: "\u00b0C" },
                { label: "Fahrenheit (\u00b0F)", value: "\u00b0F" },
              ],
              help: "Display only. Click a temperature unit to switch. BMS settings stay in Celsius.",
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
        developer: {
          label: "Developer",
          fields: {
            manualMode: { label: "Use Manual Values", input: "boolean", value: config.manualMode },
            simulate: { label: "Simulate Discharge", input: "boolean", value: config.simulate },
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
            },
            serviceScenario: {
              label: "BMS Service Response",
              input: "select",
              value: operations.scenario,
              options: batteryScenarios.map((value) => ({ label: batteryTitleCase(value), value })),
            },
            manualStatus: {
              label: "BMS Status",
              input: "select",
              value: config.manualStatus,
              options: batteryStatuses.map((status) => ({
                label: batteryTitleCase(status),
                value: status,
              })),
            },
            manualCurrent: {
              label: "Pack Current (A)",
              input: "number",
              value: config.manualCurrent,
              step: 1,
            },
            manualBmsTemp: {
              label: "Onboard Temp (C)",
              input: "number",
              value: config.manualBmsTemp,
            },
            manualPackTemp1: {
              label: "EXT Temp 1 (C)",
              input: "number",
              value: config.manualPackTemp1,
            },
            manualPackTemp2: {
              label: "EXT Temp 2 (C)",
              input: "number",
              value: config.manualPackTemp2,
            },
            manualSensorsDisconnected: {
              label: "External Sensors Disconnected",
              input: "boolean",
              value: config.manualSensorsDisconnected,
            },
            manualTelemetryLoss: {
              label: "Telemetry Unavailable",
              input: "boolean",
              value: config.manualTelemetryLoss,
            },
            manualDiagnosticsLoss: {
              label: "Diagnostics Unavailable",
              input: "boolean",
              value: config.manualDiagnosticsLoss,
            },
            manualEvent: { label: "Last Event", input: "string", value: config.manualEvent },
            ...Object.fromEntries(
              config.manualCells.map((voltage, index) =>
                voltageField(`Cell ${index + 1}`, `manualCell${index}`, voltage),
              ),
            ),
          },
        },
      },
    });
  }, [actionHandler, config, context, operations.scenario, settingsError]);

  useEffect(() => {
    const diagnosticsPath = parseMessagePath(config.diagnosticsTopic);
    const telemetryPath = parseMessagePath(config.telemetryTopic);
    const topics = [...new Set([diagnosticsPath?.topic, telemetryPath?.topic])].filter(
      (topic): topic is string => topic != undefined,
    );
    context.subscribe(config.manualMode ? [] : topics.map((topic) => ({ topic })));
    setConnected(false);
    setDiagnostics(diagnosticsPath ? "waiting" : "unconfigured");
    setTelemetry(telemetryPath ? "waiting" : "unconfigured");
  }, [config.diagnosticsTopic, config.telemetryTopic, config.manualMode, context]);
  useLayoutEffect(() => {
    const diagnosticsPath = parseMessagePath(config.diagnosticsTopic);
    const telemetryPath = parseMessagePath(config.telemetryTopic);
    context.onRender = (renderState, done) => {
      if (renderState.didSeek === true) {
        setConnected(false);
        setDiagnostics(diagnosticsPath ? "waiting" : "unconfigured");
        setTelemetry(telemetryPath ? "waiting" : "unconfigured");
      }
      for (const event of renderState.currentFrame ?? []) {
        if (event.topic === diagnosticsPath?.topic) {
          setConnected(true);
          setDiagnostics(parseBatteryDiagnostics(event.message) ?? "invalid");
        }
        if (event.topic === telemetryPath?.topic) {
          setConnected(true);
          setTelemetry(parseBatteryTelemetry(event.message) ?? "invalid");
        }
      }
      done();
    };
    context.watch("topics");
    context.watch("currentFrame");
    context.watch("didSeek");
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

  const fontFamily = useBundledFont(context.panelElement.ownerDocument, "label");
  const numberFontFamily = useBundledFont(context.panelElement.ownerDocument, "numeric");
  const fontSize = measurementBaseFontSize(config.fontSize);
  let readings: CellReading[] =
    typeof diagnostics === "string"
      ? Array.from({ length: CELL_COUNT }, () => undefined)
      : diagnostics.cells.slice(0, CELL_COUNT);
  let displayedTelemetry = typeof telemetry === "string" ? undefined : telemetry;
  let displayedDiagnostics = typeof diagnostics === "string" ? undefined : diagnostics;
  if (config.manualMode) {
    const cells = simulating ? simulatedCells(simulatedElapsed) : config.manualCells;
    const known = cells.filter(Number.isFinite);
    readings = config.manualDiagnosticsLoss
      ? Array.from({ length: CELL_COUNT }, () => undefined)
      : cells;
    displayedTelemetry = config.manualTelemetryLoss
      ? undefined
      : parseBatteryTelemetry({
          status: config.manualStatus,
          soc:
            known.length > 0
              ? known.reduce((sum, voltage) => sum + fillPercent(voltage, config), 0) / known.length
              : undefined,
          pack_voltage: known.reduce((sum, voltage) => sum + voltage, 0),
          pack_current: config.manualCurrent,
          min_cell_voltage: known.length > 0 ? Math.min(...known) : undefined,
          max_cell_voltage: known.length > 0 ? Math.max(...known) : undefined,
          bms_temp: config.manualBmsTemp,
          pack_temp1: config.manualSensorsDisconnected ? NaN : config.manualPackTemp1,
          pack_temp2: config.manualSensorsDisconnected ? NaN : config.manualPackTemp2,
        });
    displayedDiagnostics = config.manualDiagnosticsLoss
      ? undefined
      : parseBatteryDiagnostics({ cell_voltages: cells, last_event: config.manualEvent });
  }
  const chargeScale = config.currentChargeMax ?? operations.snapshot[318]?.raw;
  const dischargeScale = config.currentDischargeMax ?? operations.snapshot[317]?.raw;
  const current = displayedTelemetry?.packCurrent;
  const stateAppearance = batteryStateAppearance(
    displayedTelemetry?.invalidFields?.includes("status") === true
      ? undefined
      : displayedTelemetry?.status,
  );
  const currentScale = current != undefined && current < 0 ? dischargeScale : chargeScale;
  const currentWidth =
    current != undefined && currentScale != undefined && currentScale > 0
      ? Math.min(1, Math.abs(current) / currentScale) * 50
      : 0;
  const serviceAvailable = config.manualMode || context.callService != undefined;
  const toggleTemperatureUnit = (): void => {
    setConfig((saved) => ({
      ...saved,
      temperatureUnit: saved.temperatureUnit === "\u00b0C" ? "\u00b0F" : "\u00b0C",
    }));
  };
  const firmwareLabel = config.manualMode
    ? "FW Dev"
    : operations.firmwareError != undefined
      ? "FW ERR"
      : operations.firmware
        ? `FW ${operations.firmware.publicRelease} (${operations.firmware.internal})`
        : "FW ...";
  const firmwareDetail = config.manualMode
    ? "Firmware is simulated in developer mode."
    : (operations.firmwareError ??
      (operations.firmware
        ? `Public release ${operations.firmware.publicRelease}; internal version ${operations.firmware.internal}. Registers 501 (low byte) and 502.`
        : "Firmware not yet read."));
  return (
    <main
      style={{
        boxSizing: "border-box",
        width: "100%",
        height: "100%",
        minHeight: 0,
        padding: "8px",
        background: "#151a1c",
        color: "#f2f5f4",
        fontFamily,
        fontSize,
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        position: "relative",
      }}
    >
      {config.manualMode ? <DevModeRibbon /> : undefined}
      <nav
        aria-label="Battery pages"
        style={{
          display: "flex",
          flex: "0 0 max(25.3px, calc(5.5% - 1.54px))",
          marginTop: "5px",
          minHeight: 0,
          background: stateAppearance.banner,
          borderRadius: "4px",
          color: stateAppearance.bannerText,
        }}
      >
        {(["previous", "title", "next"] as const).map((part) =>
          part === "title" ? (
            <div key={part} style={{ flex: "1 1 0", minWidth: 0, minHeight: 0 }}>
              <FitText
                text="BATTERY MANAGEMENT"
                accessibleLabel="Battery management"
                maxFontSize={config.fontSize}
                fontFamily={fontFamily}
                color={stateAppearance.bannerText}
                uppercase={false}
                noWrap
              />
            </div>
          ) : (
            <button
              key={part}
              type="button"
              aria-label={`${part === "previous" ? "Previous" : "Next"} Battery Page`}
              title={`${part === "previous" ? "Previous" : "Next"} Battery Page`}
              onClick={() => {
                setConfig((saved) => ({
                  ...saved,
                  page: pages[
                    (pages.indexOf(saved.page) + (part === "next" ? 1 : -1) + pages.length) %
                      pages.length
                  ]!,
                }));
              }}
              style={{
                flex: "0 0 26px",
                minWidth: 0,
                padding: 0,
                color: "inherit",
                background: "transparent",
                border: 0,
                cursor: "pointer",
                fontSize: Math.min(config.fontSize, 24),
                lineHeight: 1,
              }}
            >
              {part === "previous" ? "\u2039" : "\u203a"}
            </button>
          ),
        )}
      </nav>
      <div
        aria-label="Battery page and firmware"
        style={{
          flex: "0 0 14px",
          minHeight: 0,
          padding: "0 4px",
          display: "flex",
          gap: "4px",
        }}
      >
        <div style={{ flex: "1 1 0", minWidth: 0 }}>
          <FitText
            text={pageLabels[config.page]}
            accessibleLabel={`Battery page: ${pageLabels[config.page]}`}
            color="#78d1d6"
            maxFontSize={panelSubtitleFontSize(config.fontSize)}
            fontFamily={fontFamily}
            noWrap
            align="left"
            uppercase={false}
          />
        </div>
        <div title={firmwareDetail} style={{ flex: "1 1 0", minWidth: 0 }}>
          <FitText
            text={firmwareLabel}
            accessibleLabel={`BMS ${firmwareLabel}: ${firmwareDetail}`}
            color="#78d1d6"
            maxFontSize={panelSubtitleFontSize(config.fontSize)}
            fontFamily={fontFamily}
            noWrap
            align="right"
            uppercase={false}
          />
        </div>
      </div>
      {operations.pending || operations.message ? (
        <div
          role="status"
          aria-label="BMS service feedback"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "4px",
            flex: "0 0 24px",
            padding: "0 4px",
            minHeight: 0,
            overflow: "auto",
            fontSize: panelFeedbackFontSize(config.fontSize),
          }}
        >
          <span
            title={
              operations.pending
                ? operations.progress
                : operations.message
                  ? `${operations.message.target}\n${operations.message.detail}`
                  : undefined
            }
            style={{
              overflowWrap: "anywhere",
              color:
                operations.message?.label === "UPLOADED"
                  ? COLOR_OK
                  : operations.pending
                    ? "#78d1d6"
                    : operations.message?.label === "READ FAILED"
                      ? "#ffbf00"
                      : COLOR_WARN,
            }}
          >
            {operations.message?.simulated === true && !config.manualMode && !operations.pending
              ? "DEV "
              : ""}
            {batteryOperationText(operations).toUpperCase()}
          </span>
          {operations.pending && !operations.reading ? (
            <button
              aria-label="Stop remaining BMS requests"
              title="Stop remaining requests"
              onClick={operations.stopRemaining}
              style={{ ...batteryControlStyle, width: "24px", flexShrink: 0, padding: 0 }}
            >
              {"\u00d7"}
            </button>
          ) : undefined}
        </div>
      ) : undefined}
      {config.page === "live" ? (
        <div
          style={{
            flex: "1 1 0",
            minHeight: 0,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            overflow: "auto",
          }}
        >
          <div style={{ flex: "1 0 140px", minHeight: "140px", overflowX: "auto" }}>
            <section
              aria-label="Cell voltages"
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${CELL_COUNT}, minmax(0, 1fr))`,
                columnGap: "8px",
                height: "100%",
                minWidth: "380px",
              }}
            >
              {readings.map((voltage, index) => (
                <article
                  key={index}
                  aria-label={`Cell ${index + 1}: ${voltage == undefined ? "no data" : `${formatLiveNumber(voltage)} volts`}`}
                  style={{
                    minWidth: 0,
                    minHeight: 0,
                    padding: "4px",
                    border: `1px solid ${cellColor(voltage, config)}`,
                    borderRadius: "4px",
                    background: "#1d2427",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  <div style={{ flex: "0 0 24px", minHeight: 0 }}>
                    <FitText
                      text={formatLiveNumber(voltage)}
                      accessibleLabel={`Cell ${index + 1} voltage`}
                      maxFontSize={config.fontSize * 0.7}
                      minFontSize={8}
                      fontFamily={numberFontFamily}
                    />
                  </div>
                  <div
                    style={{
                      flex: "1 1 0",
                      minHeight: "20px",
                      background: TRACK_COLOR,
                      borderRadius: "2px",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "flex-end",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: `${fillPercent(voltage, config)}%`,
                        background: cellColor(voltage, config),
                        transition: "height 120ms linear, background 120ms linear",
                      }}
                    />
                  </div>
                  <div style={{ flex: "0 0 20px", minHeight: 0 }}>
                    <FitText
                      text={String(index + 1)}
                      accessibleLabel={`Cell ${index + 1}`}
                      maxFontSize={config.fontSize * 0.6}
                      minFontSize={8}
                      fontFamily={fontFamily}
                    />
                  </div>
                </article>
              ))}
            </section>
          </div>
          <section
            aria-label="Pack current bar"
            data-charge-limit={chargeScale}
            data-discharge-limit={dischargeScale}
            style={{
              padding: "4px",
              background: "#1d2427",
              borderRadius: "4px",
              flex: "0 0 auto",
              fontSize,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: "4px" }}>
              <small>
                {dischargeScale != undefined && dischargeScale > 0
                  ? `${-Math.round(dischargeScale)} A`
                  : "--"}
              </small>
              <small style={{ color: "#78d1d6" }}>Pack Current</small>
              <small>
                {chargeScale != undefined && chargeScale > 0
                  ? `${Math.round(chargeScale)} A`
                  : "--"}
              </small>
            </div>
            <div
              style={{
                height: "16px",
                background: TRACK_COLOR,
                position: "relative",
                borderRadius: "2px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  height: "100%",
                  left: `${current != undefined && current < 0 ? 50 - currentWidth : 50}%`,
                  width: `${currentWidth}%`,
                  background: current != undefined && current < 0 ? "#ffbf00" : "#78d1d6",
                  transition: "width 120ms linear, left 120ms linear",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  height: "100%",
                  width: "3px",
                  transform: "translateX(-50%)",
                  background: "#fff",
                }}
              />
            </div>
          </section>
          <BatteryLiveReadouts
            telemetry={displayedTelemetry}
            diagnostics={displayedDiagnostics}
            fontSize={fontSize}
            fontFamily={fontFamily}
            numberFontFamily={numberFontFamily}
            temperatureUnit={config.temperatureUnit}
            onToggleTemperatureUnit={toggleTemperatureUnit}
          />
          {!config.manualMode && (telemetry === "invalid" || diagnostics === "invalid") ? (
            <small role="alert" style={{ color: COLOR_WARN }}>
              Invalid battery data
            </small>
          ) : undefined}
        </div>
      ) : config.page === "settings" ? (
        <BatterySettingsView
          operations={operations}
          serviceAvailable={serviceAvailable}
          fontSize={fontSize}
          fontFamily={fontFamily}
        />
      ) : (
        <BatteryEventsView
          operations={operations}
          serviceAvailable={serviceAvailable}
          fontSize={fontSize}
          fontFamily={fontFamily}
          numberFontFamily={numberFontFamily}
          temperatureUnit={config.temperatureUnit}
          onToggleTemperatureUnit={toggleTemperatureUnit}
        />
      )}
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
