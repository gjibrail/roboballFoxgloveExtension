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

import {
  AXIS_CLOSED_LOOP_COLOR,
  AXIS_IDLE_COLOR,
  DevModeRibbon,
  FitText,
  WARNING_YELLOW,
} from "./ESTOPPanel";
import { ODriveChart } from "./ODriveChart";
import { ConfigurationReadDisplay, ODriveControls } from "./ODriveControls";
import {
  FaultHistory,
  FaultRow,
  clearFaultHistory as clearFaultHistoryState,
  describeDetailedDisarm,
  describeODriveErrors,
  detailedDisarmOptions,
  hasMissingEstimate,
  mergeLatchedFaultRows,
  newFaultHistory,
  observeFaultStatus,
  odriveBannerState,
  odriveErrorOptions,
  orderFaultRowsBySeverity,
  updateHistoricalDetail,
} from "./odriveErrors";
import { firmwareEndpoint, proHardware } from "./odriveFirmware";
import { GraphSample, appendGraphSample } from "./odriveGraph";
import { readConfiguredIndexCounters, startIndexPolling } from "./odriveIndex";
import {
  MeasurementHistory,
  newMeasurementHistory,
  smoothMeasurements,
} from "./odriveMeasurements";
import {
  ODRIVE_NUMBER_FONT_FAMILY,
  PositionUnit,
  TemperatureUnit,
  VelocityUnit,
  formatMeasurementNumber,
  measurementUnitConversion,
} from "./odriveNumber";
import {
  SimulatedConfiguration,
  TargetScope,
  targetIncludes,
  valueRequest,
  valueResponse,
} from "./odriveService";
import { Scenario, sampleODriveStatus, sampleStatus } from "./odriveSimulation";
import { migrateLegacyTopic, statusTopic } from "./odriveTopics";

const ODRIVE_WARNING_RED = "#ff0000";
const ODRIVE_CAUTION_AMBER = "#ffbf00";
const ODRIVE_TITLE_WARNING_RED = "#c62828";
const STATUS_STALE_TIMEOUT_MS = 3000;

const driveKeys = ["pitch1", "pitch2", "roll1", "roll2"] as const;
type DriveKey = (typeof driveKeys)[number];
type StatusPage = "controller" | "odrive";
type Page = StatusPage | "controls";
type PanelConfig = {
  prefixes: Record<DriveKey, string>;
  pages: Record<DriveKey, Page>;
  scenarios: Record<DriveKey, Scenario>;
  manualErrors: Record<DriveKey, number>;
  manualDetails: Record<DriveKey, number>;
  indexCheckEnabled: Record<DriveKey, boolean>;
  manualIndexFound: Record<DriveKey, boolean>;
  useNasalization: boolean;
  fontSize: number;
  velocityUnit: VelocityUnit;
  positionUnit: PositionUnit;
  temperatureUnit: TemperatureUnit;
  manualMode: boolean;
  simulate: boolean;
  simulateConnectionLost: Record<DriveKey, boolean>;
  firmware: Record<DriveKey, string>;
  hardware: Record<DriveKey, string>;
};
type TopicConfig = Pick<PanelConfig, "prefixes">;
type UnitSetting = "velocityUnit" | "positionUnit" | "temperatureUnit";
type FocusedMetric = { page: StatusPage; group: string; label: string; mode: "value" | "graph" };

const driveLabels: Record<DriveKey, string> = {
  pitch1: "DRIVE / PITCH 1",
  pitch2: "DRIVE / PITCH 2",
  roll1: "STEER / ROLL 1",
  roll2: "STEER / ROLL 2",
};
const driveTitles: Record<DriveKey, string> = {
  pitch1: "DRIVE 1",
  pitch2: "DRIVE 2",
  roll1: "STEER 1",
  roll2: "STEER 2",
};
const defaultPrefixes: Record<DriveKey, string> = {
  pitch1: "/pitch/odrv1",
  pitch2: "/pitch/odrv2",
  roll1: "/roll/odrv1",
  roll2: "/roll/odrv2",
};
const scenarioOptions: { label: string; value: Scenario }[] = [
  { label: "Running", value: "running" },
  { label: "Idle", value: "idle" },
  { label: "Error", value: "error" },
  { label: "No Data", value: "noData" },
];

function isDriveKey(key: string | undefined): key is DriveKey {
  return driveKeys.some((drive) => drive === key);
}

function savedHardware(value: string | undefined): string {
  return value == undefined || value === "" ? proHardware : value;
}

type Status = Record<string, unknown> | "waiting" | "invalid" | "unconfigured" | "invalidPrefix";
type StatusMap = Record<DriveKey, Record<StatusPage, Status>>;
type ReadoutRow = {
  label: string;
  value: string;
  field?: string;
  unit?: string;
  fullWidth?: boolean;
  alert?: boolean;
  caution?: boolean;
  suberror?: boolean;
  description?: string;
};
type ReadoutGroup = { key: string; title?: string; rows: ReadoutRow[] };
type MeasurementUnit = PositionUnit | VelocityUnit | TemperatureUnit | "Nm" | "A" | "V" | "W";
type MeasurementDefinition = {
  label: string;
  field: string;
  unit: MeasurementUnit;
  decimalPlaces?: 1 | 2;
};
const measurementGroups: Record<
  StatusPage,
  { key: string; title: string; rows: MeasurementDefinition[] }[]
> = {
  controller: [
    {
      key: "motion",
      title: "MOTION",
      rows: [
        { label: "POSITION", field: "pos_estimate", unit: "rev" },
        { label: "VELOCITY", field: "vel_estimate", unit: "rps" },
      ],
    },
    {
      key: "torque",
      title: "TORQUE",
      rows: [
        { label: "TARGET", field: "torque_target", unit: "Nm" },
        { label: "ESTIMATE", field: "torque_estimate", unit: "Nm" },
      ],
    },
    {
      key: "current",
      title: "CURRENT",
      rows: [
        { label: "IQ SET", field: "iq_setpoint", unit: "A" },
        { label: "IQ MEASURED", field: "iq_measured", unit: "A" },
      ],
    },
  ],
  odrive: [
    {
      key: "bus",
      title: "DC BUS",
      rows: [
        { label: "VOLTAGE", field: "bus_voltage", unit: "V" },
        { label: "CURRENT", field: "bus_current", unit: "A" },
      ],
    },
    {
      key: "temperature",
      title: "TEMPERATURE",
      rows: [
        { label: "FET", field: "fet_temperature", unit: "\u00b0C", decimalPlaces: 1 },
        { label: "MOTOR", field: "motor_temperature", unit: "\u00b0C", decimalPlaces: 1 },
      ],
    },
    {
      key: "power",
      title: "POWER",
      rows: [
        { label: "ELECTRICAL", field: "electrical_power", unit: "W", decimalPlaces: 1 },
        { label: "MECHANICAL", field: "mechanical_power", unit: "W", decimalPlaces: 1 },
      ],
    },
  ],
};
const measurementDefinitions = Object.values(measurementGroups).flatMap((groups) =>
  groups.flatMap((group) => group.rows),
);
// Reserve numeric width for signs and exponents independently of live values.
const measurementSizingText = [
  measurementDefinitions.map((row) => `${row.label}:`),
  ["-8.88e+8", "INVALID"],
  [...new Set([...measurementDefinitions.map((row) => row.unit), "rpm", "rad", "deg", "\u00b0F"])],
];

function measurementUnitSetting(field: string | undefined): UnitSetting | undefined {
  switch (field) {
    case "pos_estimate":
      return "positionUnit";
    case "vel_estimate":
      return "velocityUnit";
    case "fet_temperature":
    case "motor_temperature":
      return "temperatureUnit";
    case undefined:
    default:
      return undefined;
  }
}
type DisarmDetail = {
  prefix: string;
  firmware: string;
  hardware: string;
  manualMode: boolean;
  disarmReason: number | undefined;
  simulatedValue: number;
  requestId?: number;
  message: string;
  description: string;
  complete: boolean;
};
type IndexStatus = {
  prefix: string;
  firmware: string;
  hardware: string;
  manualMode: boolean;
  state: "waiting" | "found" | "missing" | "error";
  detail: string;
};
type DriveFaultInfo = {
  activeErrors: unknown;
  missingEstimate: boolean;
  disarmReason: number | undefined;
  indexState: IndexStatus["state"];
  indexDetail: string;
  detail: DisarmDetail | undefined;
  bannerState: ReturnType<typeof odriveBannerState>;
  rows: FaultRow[];
};
const controllerFields = [
  "pos_estimate",
  "vel_estimate",
  "torque_target",
  "torque_estimate",
  "iq_setpoint",
  "iq_measured",
  "active_errors",
  "axis_state",
  "procedure_result",
];
const odriveFields = [
  "bus_voltage",
  "bus_current",
  "fet_temperature",
  "motor_temperature",
  "active_errors",
  "disarm_reason",
  "electrical_power",
  "mechanical_power",
];

function initialConfig(initialState: unknown): PanelConfig {
  const saved = (initialState ?? {}) as Partial<PanelConfig> & {
    topics?: Partial<Record<DriveKey, string>>;
  };
  const prefixes = { ...defaultPrefixes, ...saved.prefixes };
  if (!saved.prefixes && saved.topics) {
    for (const key of driveKeys) {
      const oldTopic = saved.topics[key];
      if (typeof oldTopic === "string") {
        const migrated = migrateLegacyTopic(oldTopic);
        prefixes[key] = migrated.prefix;
      }
    }
  }
  const scenarios: Record<DriveKey, Scenario> = {
    pitch1: "running",
    pitch2: "running",
    roll1: "running",
    roll2: "running",
    ...saved.scenarios,
  };
  return {
    prefixes,
    pages: {
      pitch1: "controller",
      pitch2: "controller",
      roll1: "controller",
      roll2: "controller",
      ...saved.pages,
    },
    scenarios,
    manualErrors: {
      pitch1: scenarios.pitch1 === "error" ? 1 : 0,
      pitch2: scenarios.pitch2 === "error" ? 1 : 0,
      roll1: scenarios.roll1 === "error" ? 1 : 0,
      roll2: scenarios.roll2 === "error" ? 1 : 0,
      ...saved.manualErrors,
    },
    manualDetails: {
      pitch1: 9,
      pitch2: 9,
      roll1: 9,
      roll2: 9,
      ...saved.manualDetails,
    },
    indexCheckEnabled: {
      pitch1: saved.indexCheckEnabled?.pitch1 ?? false,
      pitch2: saved.indexCheckEnabled?.pitch2 ?? false,
      roll1: saved.indexCheckEnabled?.roll1 ?? false,
      roll2: saved.indexCheckEnabled?.roll2 ?? false,
    },
    manualIndexFound: {
      pitch1: saved.manualIndexFound?.pitch1 ?? false,
      pitch2: saved.manualIndexFound?.pitch2 ?? false,
      roll1: saved.manualIndexFound?.roll1 ?? false,
      roll2: saved.manualIndexFound?.roll2 ?? false,
    },
    useNasalization: saved.useNasalization ?? true,
    fontSize: saved.fontSize ?? 26,
    velocityUnit: saved.velocityUnit === "rpm" ? "rpm" : "rps",
    positionUnit:
      saved.positionUnit === "rad" || saved.positionUnit === "deg" ? saved.positionUnit : "rev",
    temperatureUnit: saved.temperatureUnit === "\u00b0F" ? "\u00b0F" : "\u00b0C",
    manualMode: saved.manualMode ?? false,
    simulate: false,
    simulateConnectionLost: {
      pitch1: saved.simulateConnectionLost?.pitch1 ?? false,
      pitch2: saved.simulateConnectionLost?.pitch2 ?? false,
      roll1: saved.simulateConnectionLost?.roll1 ?? false,
      roll2: saved.simulateConnectionLost?.roll2 ?? false,
    },
    firmware: {
      pitch1: "0.6.12-1",
      pitch2: "0.6.12-1",
      roll1: "0.6.12-1",
      roll2: "0.6.12-1",
      ...saved.firmware,
    },
    hardware: {
      pitch1: savedHardware(saved.hardware?.pitch1),
      pitch2: savedHardware(saved.hardware?.pitch2),
      roll1: savedHardware(saved.hardware?.roll1),
      roll2: savedHardware(saved.hardware?.roll2),
    },
  };
}

function readStatus(message: unknown, fields: string[], statusFields: string[]): Status {
  let value = message;
  for (const field of fields) {
    if (typeof value !== "object" || value == null || !(field in value)) {
      return "invalid";
    }
    value = (value as Record<string, unknown>)[field];
  }
  if (
    typeof value !== "object" ||
    value == null ||
    Array.isArray(value) ||
    !statusFields.some((field) => field in value)
  ) {
    return "invalid";
  }
  return value as Record<string, unknown>;
}

function statusPath(
  config: TopicConfig,
  key: DriveKey,
): { topic: string; fields: string[] } | "unconfigured" | "invalidPrefix" {
  const topic = statusTopic(config.prefixes[key], "odrive_status_advanced");
  return topic === "unconfigured" || topic === "invalidPrefix" ? topic : { topic, fields: [] };
}

function faultHistorySource(config: PanelConfig, key: DriveKey): string {
  return JSON.stringify([config.manualMode, config.prefixes[key]]);
}

function driveFaultInfo(
  key: DriveKey,
  config: PanelConfig,
  controller: Status,
  odrive: Status,
  indexStatuses: Partial<Record<DriveKey, IndexStatus>>,
  disarmDetails: Partial<Record<DriveKey, DisarmDetail>>,
): DriveFaultInfo {
  const activeErrors = typeof odrive === "string" ? undefined : odrive.active_errors;
  const missingEstimate = hasMissingEstimate(activeErrors);
  const rawDisarm = typeof odrive === "string" ? undefined : odrive.disarm_reason;
  const disarmReason =
    typeof rawDisarm === "number" &&
    Number.isInteger(rawDisarm) &&
    rawDisarm >= 0 &&
    rawDisarm <= 0xffffffff
      ? rawDisarm
      : undefined;
  const savedIndexStatus = indexStatuses[key];
  const currentIndexStatus =
    savedIndexStatus?.prefix === config.prefixes[key] &&
    savedIndexStatus.firmware === config.firmware[key] &&
    savedIndexStatus.hardware === config.hardware[key] &&
    savedIndexStatus.manualMode === config.manualMode
      ? savedIndexStatus
      : undefined;
  const indexState = config.manualMode
    ? config.manualIndexFound[key]
      ? "found"
      : "missing"
    : (currentIndexStatus?.state ?? "waiting");
  const indexDetail = config.manualMode
    ? `Simulated index status: ${config.manualIndexFound[key] ? "found" : "missing"}.`
    : (currentIndexStatus?.detail ?? "Waiting for the first index status reading.");
  const savedDetail = disarmDetails[key];
  const detail =
    missingEstimate &&
    typeof odrive !== "string" &&
    savedDetail?.prefix === config.prefixes[key] &&
    savedDetail.firmware === config.firmware[key] &&
    savedDetail.hardware === config.hardware[key] &&
    savedDetail.manualMode === config.manualMode &&
    savedDetail.disarmReason === disarmReason &&
    (!config.manualMode || savedDetail.simulatedValue === config.manualDetails[key])
      ? savedDetail
      : undefined;
  const bannerState = odriveBannerState(
    typeof controller === "string" ? undefined : controller.axis_state,
    activeErrors,
  );
  const indexRows: FaultRow[] =
    !config.indexCheckEnabled[key] || indexState === "found"
      ? []
      : indexState === "missing"
        ? [
            {
              faultKey: "index:missing",
              label: "",
              value: "MISSING INDEX",
              description: indexDetail,
              fullWidth: true,
              caution: true,
            },
          ]
        : indexState === "error"
          ? [
              {
                faultKey: "index:unavailable",
                label: "",
                value: "INDEX STATUS UNAVAILABLE",
                description: indexDetail,
                fullWidth: true,
                alert: true,
              },
            ]
          : [];
  const status = config.pages[key] === "controller" ? controller : odrive;
  const statusErrorRows: FaultRow[] =
    activeErrors === 0
      ? []
      : typeof odrive === "string"
        ? typeof status === "string"
          ? []
          : [
              {
                faultKey: `odrive-status:${odrive}`,
                label: "",
                value:
                  odrive === "waiting"
                    ? "NO DATA"
                    : odrive === "invalid"
                      ? "INVALID DATA"
                      : odrive === "invalidPrefix"
                        ? "INVALID PREFIX"
                        : "NOT CONFIGURED",
                fullWidth: true,
              },
            ]
        : describeODriveErrors(activeErrors).flatMap((error) => [
            {
              faultKey: `odrive:${error}`,
              label: "",
              value: error,
              fullWidth: true,
              alert: bannerState === "error",
            },
            ...(error === "MISSING ESTIMATE"
              ? [
                  {
                    faultKey: "odrive-detail:MISSING ESTIMATE",
                    label: "",
                    value: detail?.message ?? "WAITING",
                    description: detail?.description,
                    fullWidth: true,
                    suberror: true,
                  },
                ]
              : []),
          ]);

  return {
    activeErrors,
    missingEstimate,
    disarmReason,
    indexState,
    indexDetail,
    detail,
    bannerState,
    rows: [...indexRows, ...statusErrorRows],
  };
}

function emptyStatuses(config: TopicConfig): StatusMap {
  return Object.fromEntries(
    driveKeys.map((key) => [
      key,
      Object.fromEntries(
        (["controller", "odrive"] as const).map((page) => {
          const path = statusPath(config, key);
          return [page, typeof path === "string" ? path : "waiting"];
        }),
      ),
    ]),
  ) as StatusMap;
}

function DisarmDetailProbe({
  drive,
  active,
  prefix,
  firmware,
  hardware,
  manualMode,
  simulatedValue,
  disarmReason,
  requestId,
  duplicate,
  context,
  controlLocks,
  onDetail,
}: {
  drive: DriveKey;
  active: boolean;
  prefix: string;
  firmware: string;
  hardware: string;
  manualMode: boolean;
  simulatedValue: number;
  disarmReason: number | undefined;
  requestId: number | undefined;
  duplicate: boolean;
  context: PanelExtensionContext;
  controlLocks: Set<string>;
  onDetail: (drive: DriveKey, detail: DisarmDetail | undefined) => void;
}): null {
  useEffect(() => {
    if (!active) {
      onDetail(drive, undefined);
      return;
    }
    let cancelled = false;
    let finished = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const report = (
      message: string,
      description = message,
      state: "waiting" | "complete" = "complete",
    ): void => {
      if (!cancelled && !finished) {
        if (state === "complete") {
          finished = true;
          clearTimeout(timeoutTimer);
        }
        onDetail(drive, {
          prefix,
          firmware,
          hardware,
          manualMode,
          disarmReason,
          simulatedValue,
          requestId,
          message,
          description,
          complete: state === "complete",
        });
      }
    };
    const service = statusTopic(prefix, "access_value");
    const start = (): void => {
      if (cancelled || finished) {
        return;
      }
      if (manualMode) {
        report(
          describeDetailedDisarm(simulatedValue, "short"),
          describeDetailedDisarm(simulatedValue),
        );
        return;
      }
      if (disarmReason == undefined) {
        report("UNAVAILABLE - LAST DISARM UNKNOWN");
        return;
      }
      if (!hasMissingEstimate(disarmReason)) {
        report("UNAVAILABLE - LAST DISARM UNRELATED");
        return;
      }
      if (service === "unconfigured" || service === "invalidPrefix") {
        report("ERROR - CONFIGURE DRIVE PREFIX");
        return;
      }
      if (duplicate) {
        report("ERROR - DUPLICATE DRIVE PREFIX");
        return;
      }
      if (!context.callService) {
        report("ERROR - SERVICE UNAVAILABLE");
        return;
      }
      const endpoint = firmwareEndpoint(firmware, hardware, "axis0.detailed_disarm_reason");
      if (
        hardware !== proHardware ||
        endpoint?.type !== "uint32" ||
        endpoint.access?.includes("r") !== true
      ) {
        report("ERROR - CHECK FIRMWARE AND HARDWARE");
        return;
      }
      if (controlLocks.has(service)) {
        report("WAITING FOR DRIVE", "Waiting for another ODrive service request", "waiting");
        retryTimer = setTimeout(start, 1000);
        return;
      }
      controlLocks.add(service);
      report("WAITING FOR RESPONSE", "Waiting for the ODrive service response", "waiting");
      void (async () => {
        try {
          const response = await context.callService!(
            service,
            valueRequest(endpoint.id, "uint32", "read", ""),
          );
          const value = Number(valueResponse(response, endpoint.id, "uint32", "read"));
          report(describeDetailedDisarm(value, "short"), describeDetailedDisarm(value));
        } catch (error) {
          report(`ERROR - ${error instanceof Error ? error.message : String(error)}`);
        } finally {
          controlLocks.delete(service);
        }
      })();
    };
    const timeoutTimer = setTimeout(() => {
      report("ERROR - DETAIL TIMEOUT", "The last disarm detail did not arrive within ten seconds");
    }, 10000);
    start();
    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      clearTimeout(timeoutTimer);
    };
  }, [
    active,
    context,
    controlLocks,
    disarmReason,
    drive,
    duplicate,
    firmware,
    hardware,
    manualMode,
    onDetail,
    prefix,
    requestId,
    simulatedValue,
  ]);
  return null;
}

function IndexStatusProbe({
  drive,
  enabled,
  prefix,
  firmware,
  hardware,
  manualMode,
  manualFound,
  duplicate,
  context,
  controlLocks,
  onStatus,
}: {
  drive: DriveKey;
  enabled: boolean;
  prefix: string;
  firmware: string;
  hardware: string;
  manualMode: boolean;
  manualFound: boolean;
  duplicate: boolean;
  context: PanelExtensionContext;
  controlLocks: Set<string>;
  onStatus: (drive: DriveKey, status: IndexStatus | undefined) => void;
}): null {
  useEffect(() => {
    if (!enabled) {
      onStatus(drive, undefined);
      return;
    }

    let cancelled = false;
    const report = (state: IndexStatus["state"], detail: string): void => {
      if (!cancelled) {
        onStatus(drive, { prefix, firmware, hardware, manualMode, state, detail });
      }
    };

    if (manualMode) {
      report(
        manualFound ? "found" : "missing",
        `Simulated index status: ${manualFound ? "found" : "missing"}.`,
      );
      return () => {
        cancelled = true;
      };
    }

    const service = statusTopic(prefix, "access_value");
    if (service === "unconfigured" || service === "invalidPrefix") {
      report("error", "Configure a valid drive prefix to check the encoder index.");
      return () => {
        cancelled = true;
      };
    }
    if (duplicate) {
      report("error", "Another drive uses the same access_value service.");
      return () => {
        cancelled = true;
      };
    }
    if (!context.callService) {
      report("error", "Index checking requires service-call support.");
      return () => {
        cancelled = true;
      };
    }
    const stop = startIndexPolling({
      service,
      readCount: async () =>
        await readConfiguredIndexCounters(async (name, type) => {
          if (cancelled) {
            throw new Error("Index status query cancelled.");
          }
          const endpoint = firmwareEndpoint(firmware, hardware, name);
          if (endpoint?.type !== type || endpoint.access?.includes("r") !== true) {
            throw new Error(
              `${name} is unavailable for firmware ${firmware} and hardware ${hardware}.`,
            );
          }
          const response = await context.callService!(
            service,
            valueRequest(endpoint.id, type, "read", ""),
          );
          const value = valueResponse(response, endpoint.id, type, "read");
          return type === "bool" ? value === "true" : BigInt(value);
        }),
      controlLocks,
      onStatus: report,
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, [
    context,
    controlLocks,
    drive,
    duplicate,
    enabled,
    firmware,
    hardware,
    manualFound,
    manualMode,
    onStatus,
    prefix,
  ]);
  return null;
}

function ODrivePanel({ context }: { context: PanelExtensionContext }): ReactElement {
  const [config, setConfig] = useState<PanelConfig>(() => initialConfig(context.initialState));
  const panelRef = useRef<HTMLElement>(null);
  const measurementSizingRef = useRef<HTMLDivElement>(null);
  const measurementRowsRef = useRef(new Set<Element>());
  const measurementObserverRef = useRef<ResizeObserver>();
  const [measurementFontSize, setMeasurementFontSize] = useState(() =>
    Math.round(config.fontSize * 0.75),
  );
  const cycleMeasurementUnit = useCallback((setting: UnitSetting) => {
    setConfig((current) => {
      switch (setting) {
        case "positionUnit":
          return {
            ...current,
            positionUnit:
              current.positionUnit === "rev"
                ? "rad"
                : current.positionUnit === "rad"
                  ? "deg"
                  : "rev",
          };
        case "temperatureUnit":
          return {
            ...current,
            temperatureUnit: current.temperatureUnit === "\u00b0C" ? "\u00b0F" : "\u00b0C",
          };
        case "velocityUnit":
          return { ...current, velocityUnit: current.velocityUnit === "rps" ? "rpm" : "rps" };
      }
    });
  }, []);
  const simulateConnectionLostRef = useRef(config.simulateConnectionLost);
  simulateConnectionLostRef.current = config.simulateConnectionLost;
  const [statuses, setStatuses] = useState<StatusMap>(() => emptyStatuses(config));
  const [smoothedManualStatuses, setSmoothedManualStatuses] =
    useState<Record<StatusPage, Status>[]>();
  const [elapsed, setElapsed] = useState(0);
  const [accessTarget, setAccessTarget] = useState<{
    owner: DriveKey;
    scope: Exclude<TargetScope, "none">;
    running: boolean;
  }>();
  const [firmwareStatus, setFirmwareStatus] = useState<
    Record<string, { prefix: string; label: string; detail: string }>
  >({});
  const [readDisplays, setReadDisplays] = useState<Record<string, ConfigurationReadDisplay>>({});
  const [disarmDetails, setDisarmDetails] = useState<Partial<Record<DriveKey, DisarmDetail>>>({});
  const [indexStatuses, setIndexStatuses] = useState<Partial<Record<DriveKey, IndexStatus>>>({});
  const [faultHistory, setFaultHistory] = useState<Partial<Record<DriveKey, FaultHistory>>>({});
  const [focusedMetrics, setFocusedMetrics] = useState<Partial<Record<DriveKey, FocusedMetric>>>(
    {},
  );
  const graphHistory = useRef<Record<DriveKey, GraphSample[]>>({
    pitch1: [],
    pitch2: [],
    roll1: [],
    roll2: [],
  });
  const measurementHistory = useRef<Record<DriveKey, MeasurementHistory>>({
    pitch1: newMeasurementHistory(),
    pitch2: newMeasurementHistory(),
    roll1: newMeasurementHistory(),
    roll2: newMeasurementHistory(),
  });
  const [graphTime, setGraphTime] = useState(0);
  const [pausedGraphTime, setPausedGraphTime] = useState<number>();
  const [renderVersion, setRenderVersion] = useState(0);
  const nextRenderVersion = useRef(0);
  const pendingRenderDone = useRef<{ version: number; done: () => void }[]>([]);
  const pausedGraphTimeRef = useRef<number>();
  const pendingGraphBreaks = useRef<Partial<Record<DriveKey, boolean>>>({});
  const recordGraphSample = useCallback((key: DriveKey, sample: GraphSample) => {
    if (pausedGraphTimeRef.current != undefined) {
      return;
    }
    const previous = graphHistory.current[key];
    const next = appendGraphSample(previous, {
      ...sample,
      breakBefore: pendingGraphBreaks.current[key],
    });
    if (next !== previous) {
      graphHistory.current[key] = next;
      delete pendingGraphBreaks.current[key];
    }
  }, []);
  const staleStatusTimers = useMemo(() => new Map<string, number>(), []);
  const saveAdvertisements = useMemo(() => new Map<string, number>(), []);
  const controlLocks = useMemo(() => new Set<string>(), []);
  const simulatedConfiguration = useMemo<SimulatedConfiguration>(() => new Map(), []);
  const clearStaleStatusTimers = useCallback(() => {
    staleStatusTimers.forEach((timer) => {
      window.clearTimeout(timer);
    });
    staleStatusTimers.clear();
  }, [staleStatusTimers]);
  const resetStatusStaleTimer = useCallback(
    (key: DriveKey, page: StatusPage) => {
      const timerKey = `${key}:${page}`;
      const previous = staleStatusTimers.get(timerKey);
      if (previous != undefined) {
        window.clearTimeout(previous);
      }
      const timer = window.setTimeout(() => {
        staleStatusTimers.delete(timerKey);
        setStatuses((current) => {
          if (current[key][page] === "waiting") {
            return current;
          }
          return {
            ...current,
            [key]: { ...current[key], [page]: "waiting" },
          };
        });
      }, STATUS_STALE_TIMEOUT_MS);
      staleStatusTimers.set(timerKey, timer);
    },
    [staleStatusTimers],
  );
  const onFirmwareStatus = useCallback(
    (drive: string, prefix: string, label: string, detail: string) => {
      setFirmwareStatus((current) => ({ ...current, [drive]: { prefix, label, detail } }));
    },
    [],
  );
  const onReadUpdate = useCallback((result: ConfigurationReadDisplay) => {
    setReadDisplays((current) => ({ ...current, [result.drive]: result }));
  }, []);
  const onDisarmDetail = useCallback((key: DriveKey, detail: DisarmDetail | undefined) => {
    if (detail?.requestId != undefined) {
      const source = JSON.stringify([detail.manualMode, detail.prefix]);
      setFaultHistory((current) => {
        const history = current[key];
        if (history?.source !== source) {
          return current;
        }
        const next = updateHistoricalDetail(history, detail.requestId!, detail);
        return next === history ? current : { ...current, [key]: next };
      });
    }
    setDisarmDetails((current) => {
      if (detail) {
        return { ...current, [key]: detail };
      }
      if (!current[key]) {
        return current;
      }
      const next = { ...current };
      delete next[key];
      return next;
    });
  }, []);
  const onIndexStatus = useCallback((key: DriveKey, status: IndexStatus | undefined) => {
    setIndexStatuses((current) => {
      if (status == undefined) {
        if (current[key] == undefined) {
          return current;
        }
        const next = { ...current };
        delete next[key];
        return next;
      }
      const previous = current[key];
      if (
        previous?.prefix === status.prefix &&
        previous.firmware === status.firmware &&
        previous.hardware === status.hardware &&
        previous.manualMode === status.manualMode &&
        previous.state === status.state &&
        previous.detail === status.detail
      ) {
        return current;
      }
      return { ...current, [key]: status };
    });
  }, []);
  const { prefixes } = config;
  const topicConfig = useMemo(() => ({ prefixes }), [prefixes]);

  const actionHandler = useCallback((action: SettingsTreeAction) => {
    if (action.action === "perform-node-action") {
      const [group, section, key] = action.payload.path;
      if (
        group === "developer" &&
        section === "errors" &&
        isDriveKey(key) &&
        (action.payload.id === "previous" || action.payload.id === "next")
      ) {
        const direction = action.payload.id === "next" ? 1 : -1;
        setConfig((current) => {
          const index = odriveErrorOptions.findIndex(
            (option) => option.value === current.manualErrors[key],
          );
          const next =
            index < 0
              ? 0
              : (index + direction + odriveErrorOptions.length) % odriveErrorOptions.length;
          return {
            ...current,
            manualErrors: { ...current.manualErrors, [key]: odriveErrorOptions[next]!.value },
          };
        });
      }
      return;
    }
    const [group, key, drive, field] = action.payload.path;
    const { value } = action.payload;
    if (
      group === "developer" &&
      key === "errors" &&
      isDriveKey(drive) &&
      field === "code" &&
      typeof value === "number" &&
      odriveErrorOptions.some((option) => option.value === value)
    ) {
      setConfig((current) => ({
        ...current,
        manualErrors: { ...current.manualErrors, [drive]: value },
      }));
      return;
    }
    if (
      group === "developer" &&
      key === "errors" &&
      isDriveKey(drive) &&
      field === "detail" &&
      typeof value === "number" &&
      detailedDisarmOptions.some((option) => option.value === value)
    ) {
      setConfig((current) => ({
        ...current,
        manualDetails: { ...current.manualDetails, [drive]: value },
      }));
      return;
    }
    if (
      group === "developer" &&
      key === "index" &&
      isDriveKey(drive) &&
      field === "found" &&
      typeof value === "boolean"
    ) {
      setConfig((current) => ({
        ...current,
        manualIndexFound: { ...current.manualIndexFound, [drive]: value },
      }));
      return;
    }
    if (
      group === "developer" &&
      key === "connectionLoss" &&
      isDriveKey(drive) &&
      field === "enabled" &&
      typeof value === "boolean"
    ) {
      setConfig((current) => ({
        ...current,
        simulateConnectionLost: { ...current.simulateConnectionLost, [drive]: value },
      }));
      return;
    }
    if (typeof key !== "string") {
      return;
    }
    if (group === "indexMonitoring" && isDriveKey(key) && typeof value === "boolean") {
      setConfig((current) => ({
        ...current,
        indexCheckEnabled: { ...current.indexCheckEnabled, [key]: value },
      }));
    } else if (group === "topics" && isDriveKey(key) && typeof value === "string") {
      setConfig((current) => ({ ...current, prefixes: { ...current.prefixes, [key]: value } }));
    } else if (
      group === "developer" &&
      isDriveKey(key) &&
      typeof value === "string" &&
      scenarioOptions.some((option) => option.value === value)
    ) {
      setConfig((current) => ({
        ...current,
        scenarios: { ...current.scenarios, [key]: value },
        manualErrors: {
          ...current.manualErrors,
          [key]: value === "noData" ? current.manualErrors[key] : value === "error" ? 1 : 0,
        },
      }));
    } else if (key === "velocityUnit" && (value === "rps" || value === "rpm")) {
      setConfig((current) => ({ ...current, velocityUnit: value }));
    } else if (key === "positionUnit" && (value === "rev" || value === "rad" || value === "deg")) {
      setConfig((current) => ({ ...current, positionUnit: value }));
    } else if (key === "temperatureUnit" && (value === "\u00b0C" || value === "\u00b0F")) {
      setConfig((current) => ({ ...current, temperatureUnit: value }));
    } else if (
      (key === "manualMode" || key === "simulate" || key === "useNasalization") &&
      typeof value === "boolean"
    ) {
      setConfig((current) => ({ ...current, [key]: value }));
    } else if (
      key === "fontSize" &&
      typeof value === "number" &&
      Number.isFinite(value) &&
      value > 0
    ) {
      setConfig((current) => ({ ...current, fontSize: value }));
    }
  }, []);

  useEffect(() => {
    context.saveState(config);
    const topicFields = Object.fromEntries(
      driveKeys.map((key): [string, SettingsTreeField] => [
        key,
        {
          label: driveLabels[key],
          input: "string",
          value: config.prefixes[key],
          help: "ODrive topic and service prefix. Status is read from <prefix>/odrive_status_advanced.",
        },
      ]),
    );
    const indexFields = Object.fromEntries(
      driveKeys.map((key): [string, SettingsTreeField] => [
        key,
        {
          label: driveLabels[key],
          input: "boolean",
          value: config.indexCheckEnabled[key],
          help: "Polls configured mapper index event counters at least one second apart. Disable when this drive does not use an index.",
        },
      ]),
    );
    const scenarioFields = Object.fromEntries(
      driveKeys.map((key): [string, SettingsTreeField] => [
        key,
        {
          label: driveLabels[key],
          input: "select",
          value: config.scenarios[key],
          options: scenarioOptions,
        },
      ]),
    );
    context.updatePanelSettingsEditor({
      actionHandler,
      nodes: {
        topics: {
          label: "ODrive Topic Prefixes",
          fields: topicFields,
        },
        indexMonitoring: {
          label: "Index Monitoring",
          fields: indexFields,
        },
        measurements: {
          label: "Measurements",
          fields: {
            velocityUnit: {
              label: "Velocity Units",
              input: "select",
              value: config.velocityUnit,
              options: [
                { label: "Revolutions per second (rps)", value: "rps" },
                { label: "Revolutions per minute (rpm)", value: "rpm" },
              ],
              help: "Applies to all four drives. Click a velocity unit in the panel to switch.",
            },
            positionUnit: {
              label: "Position Units",
              input: "select",
              value: config.positionUnit,
              options: [
                { label: "Revolutions (rev)", value: "rev" },
                { label: "Radians (rad)", value: "rad" },
                { label: "Degrees (deg)", value: "deg" },
              ],
              help: "Applies to all four drives. Click a position unit to cycle rev, rad, and deg.",
            },
            temperatureUnit: {
              label: "Temperature Units",
              input: "select",
              value: config.temperatureUnit,
              options: [
                { label: "Celsius (\u00b0C)", value: "\u00b0C" },
                { label: "Fahrenheit (\u00b0F)", value: "\u00b0F" },
              ],
              help: "Applies to FET and motor temperatures on all four drives. Click a temperature unit to switch.",
            },
          },
        },
        appearance: {
          label: "Appearance",
          fields: {
            useNasalization: {
              label: "Use Nasalization Font",
              input: "boolean",
              value: config.useNasalization,
              help: "Uses Nasalization when installed; otherwise falls back to monospace.",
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
              help: "Use sample data instead of ROS messages; never calls services or publishes to the robot.",
            },
            simulate: {
              label: "Animate Sample Data",
              input: "boolean",
              value: config.simulate,
              help: "Animates signed telemetry in manual mode without changing the selected drive scenario or error. Disabled on reload.",
            },
            ...scenarioFields,
          },
          children: {
            errors: {
              label: "Simulated Error Codes",
              children: Object.fromEntries(
                driveKeys.map((key) => [
                  key,
                  {
                    label: driveTitles[key],
                    defaultExpansionState: "expanded",
                    actions: [
                      {
                        type: "action",
                        id: "previous",
                        label: "Previous Error",
                        icon: "MoveUp",
                        display: "inline",
                      },
                      {
                        type: "action",
                        id: "next",
                        label: "Next Error",
                        icon: "MoveDown",
                        display: "inline",
                      },
                    ],
                    fields: {
                      code: {
                        label: "Error Number",
                        input: "select",
                        value: config.manualErrors[key],
                        options: odriveErrorOptions.map((option) => ({
                          value: option.value,
                          label: `${option.value} - ${option.label}`,
                        })),
                        help: "Choose a single error flag for manual mode. Scenarios reset this value except No Data.",
                      },
                      detail: {
                        label: "Simulated Last Disarm Detail",
                        input: "select",
                        value: config.manualDetails[key],
                        options: detailedDisarmOptions.map((option) => ({
                          value: option.value,
                          label: `${option.value} - ${option.label}`,
                        })),
                        help: "Displayed for MISSING ESTIMATE in manual mode; no robot messages are sent.",
                      },
                    },
                  },
                ]),
              ),
            },
            index: {
              label: "Simulated Index Status",
              children: Object.fromEntries(
                driveKeys.map((key) => [
                  key,
                  {
                    label: driveTitles[key],
                    fields: {
                      found: {
                        label: "Index Found",
                        input: "boolean",
                        value: config.manualIndexFound[key],
                        help: "Manual mode only; no robot messages are sent.",
                      },
                    },
                  },
                ]),
              ),
            },
            connectionLoss: {
              label: "Simulated Connection Loss",
              children: Object.fromEntries(
                driveKeys.map((key) => [
                  key,
                  {
                    label: driveTitles[key],
                    fields: {
                      enabled: {
                        label: "Simulate Connection Lost",
                        input: "boolean",
                        value: config.simulateConnectionLost[key],
                        help: "Live mode ignores this drive's status messages and shows NO DATA after three seconds. Manual mode shows NO DATA immediately.",
                      },
                    },
                  },
                ]),
              ),
            },
          },
        },
      },
    });
  }, [actionHandler, config, context]);

  useEffect(() => {
    graphHistory.current = { pitch1: [], pitch2: [], roll1: [], roll2: [] };
    pendingGraphBreaks.current = {};
    pausedGraphTimeRef.current = undefined;
    setPausedGraphTime(undefined);
    setGraphTime(0);
    const topics = [
      ...new Set(
        driveKeys.flatMap((key) => {
          const path = statusPath(topicConfig, key);
          return typeof path === "string" ? [] : [path.topic];
        }),
      ),
    ];
    context.subscribe(config.manualMode ? [] : topics.map((topic) => ({ topic })));
    setStatuses(emptyStatuses(topicConfig));
    return () => {
      clearStaleStatusTimers();
    };
  }, [topicConfig, config.manualMode, context, clearStaleStatusTimers]);

  useEffect(() => {
    measurementHistory.current = {
      pitch1: newMeasurementHistory(),
      pitch2: newMeasurementHistory(),
      roll1: newMeasurementHistory(),
      roll2: newMeasurementHistory(),
    };
  }, [topicConfig, config.manualMode, config.scenarios, config.manualErrors, config.simulate]);

  useLayoutEffect(() => {
    const completed = pendingRenderDone.current.filter(({ version }) => version <= renderVersion);
    pendingRenderDone.current = pendingRenderDone.current.filter(
      ({ version }) => version > renderVersion,
    );
    completed.forEach(({ done }) => {
      done();
    });
  }, [renderVersion]);

  useLayoutEffect(() => {
    const onRender: NonNullable<PanelExtensionContext["onRender"]> = (renderState, done) => {
      if (!config.manualMode) {
        if (renderState.didSeek === true) {
          graphHistory.current = { pitch1: [], pitch2: [], roll1: [], roll2: [] };
          measurementHistory.current = {
            pitch1: newMeasurementHistory(),
            pitch2: newMeasurementHistory(),
            roll1: newMeasurementHistory(),
            roll2: newMeasurementHistory(),
          };
          pendingGraphBreaks.current = {};
          pausedGraphTimeRef.current = undefined;
          setPausedGraphTime(undefined);
        }
        let latestTime: number | undefined;
        const updates: { key: DriveKey; page: StatusPage; status: Status }[] = [];
        const observations: { key: DriveKey; status: Status }[] = [];
        for (const event of renderState.currentFrame ?? []) {
          for (const key of driveKeys) {
            if (simulateConnectionLostRef.current[key]) {
              continue;
            }
            const path = statusPath(topicConfig, key);
            if (typeof path !== "string" && path.topic === event.topic) {
              const time = event.receiveTime.sec * 1000 + event.receiveTime.nsec / 1e6;
              latestTime = latestTime == undefined ? time : Math.max(latestTime, time);
              const graphStatus = readStatus(event.message, path.fields, [
                ...controllerFields,
                ...odriveFields,
              ]);
              const measurements = smoothMeasurements(
                measurementHistory.current[key],
                time,
                typeof graphStatus === "string" ? {} : graphStatus,
              );
              recordGraphSample(key, {
                time,
                values: typeof graphStatus === "string" ? {} : { ...graphStatus, ...measurements },
              });
              for (const page of ["controller", "odrive"] as const) {
                const status = readStatus(
                  event.message,
                  path.fields,
                  page === "controller" ? controllerFields : odriveFields,
                );
                updates.push({
                  key,
                  page,
                  status: typeof status === "string" ? status : { ...status, ...measurements },
                });
                if (page === "odrive") {
                  observations.push({
                    key,
                    status: typeof status === "string" ? status : { ...status, ...measurements },
                  });
                }
              }
            }
          }
        }
        const time = renderState.currentTime
          ? renderState.currentTime.sec * 1000 + renderState.currentTime.nsec / 1e6
          : latestTime;
        if (time != undefined && Number.isFinite(time)) {
          setGraphTime((current) =>
            renderState.didSeek === true || Math.abs(time - current) >= 200 ? time : current,
          );
        } else if (renderState.didSeek === true) {
          setGraphTime(0);
        }
        if (renderState.didSeek === true) {
          clearStaleStatusTimers();
          for (const key of driveKeys) {
            if (simulateConnectionLostRef.current[key]) {
              resetStatusStaleTimer(key, "controller");
              resetStatusStaleTimer(key, "odrive");
            }
          }
        }
        updates.forEach(({ key, page }) => {
          resetStatusStaleTimer(key, page);
        });
        if (observations.length > 0) {
          setFaultHistory((current) => {
            const next = { ...current };
            for (const { key, status } of observations) {
              const source = JSON.stringify([false, topicConfig.prefixes[key]]);
              const previous = next[key]?.source === source ? next[key] : newFaultHistory(source);
              next[key] =
                typeof status === "string"
                  ? previous
                  : observeFaultStatus(previous, status.active_errors, status.disarm_reason);
            }
            return next;
          });
        }
        if (renderState.didSeek === true || updates.length > 0) {
          setStatuses((current) => {
            const next = renderState.didSeek === true ? emptyStatuses(topicConfig) : { ...current };
            for (const update of updates) {
              next[update.key] = {
                ...next[update.key],
                [update.page]: update.status,
              };
            }
            return next;
          });
        }
      }
      const version = ++nextRenderVersion.current;
      pendingRenderDone.current.push({ version, done });
      setRenderVersion(version);
    };
    context.onRender = onRender;
    context.watch("currentFrame");
    context.watch("didSeek");
    context.watch("currentTime");
    return () => {
      if (context.onRender === onRender) {
        context.onRender = undefined;
      }
      clearStaleStatusTimers();
    };
  }, [
    topicConfig,
    config.manualMode,
    context,
    clearStaleStatusTimers,
    resetStatusStaleTimer,
    recordGraphSample,
  ]);

  useLayoutEffect(
    () => () => {
      const pending = pendingRenderDone.current.splice(0);
      pending.forEach(({ done }) => {
        done();
      });
    },
    [],
  );

  useEffect(() => {
    if (config.manualMode) {
      return;
    }
    for (const key of driveKeys) {
      if (config.simulateConnectionLost[key]) {
        resetStatusStaleTimer(key, "controller");
        resetStatusStaleTimer(key, "odrive");
      }
    }
    return () => {
      for (const key of driveKeys) {
        if (config.simulateConnectionLost[key]) {
          for (const page of ["controller", "odrive"] as const) {
            const timerKey = `${key}:${page}`;
            const timer = staleStatusTimers.get(timerKey);
            if (timer != undefined) {
              window.clearTimeout(timer);
              staleStatusTimers.delete(timerKey);
            }
          }
        }
      }
    };
  }, [
    config.manualMode,
    config.simulateConnectionLost,
    resetStatusStaleTimer,
    staleStatusTimers,
    topicConfig,
  ]);

  useEffect(() => {
    if (!config.manualMode || !config.simulate) {
      setElapsed(0);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      setElapsed(Date.now() - start);
    }, 200);
    return () => {
      clearInterval(timer);
    };
  }, [config.manualMode, config.simulate]);

  const fontFamily = config.useNasalization
    ? '"Nasalization", "Cascadia Code", "IBM Plex Mono", monospace'
    : '"Cascadia Code", "IBM Plex Mono", monospace';
  const maxMeasurementFontSize = Math.round(config.fontSize * 0.75);
  const unitActions: Record<UnitSetting, { label: string; onClick: () => void }> = {
    velocityUnit: {
      label: `Velocity units: ${config.velocityUnit}. Switch all drives to ${config.velocityUnit === "rps" ? "rpm" : "rps"}`,
      onClick: () => {
        cycleMeasurementUnit("velocityUnit");
      },
    },
    positionUnit: {
      label: `Position units: ${config.positionUnit}. Cycle all drives through rev, rad, deg`,
      onClick: () => {
        cycleMeasurementUnit("positionUnit");
      },
    },
    temperatureUnit: {
      label: `Temperature units: ${config.temperatureUnit}. Switch all drives to ${config.temperatureUnit === "\u00b0C" ? "\u00b0F" : "\u00b0C"}`,
      onClick: () => {
        cycleMeasurementUnit("temperatureUnit");
      },
    },
  };
  const fitMeasurements = useCallback(() => {
    const sizing = measurementSizingRef.current;
    if (!sizing) {
      return;
    }
    const dimensions = Array.from(sizing.children, (column) =>
      Array.from(column.children, (text) => text.getBoundingClientRect()),
    );
    let size = maxMeasurementFontSize;
    for (const row of measurementRowsRef.current) {
      const bounds = row.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) {
        continue;
      }
      const widths = getComputedStyle(row).gridTemplateColumns.split(" ").map(Number.parseFloat);
      dimensions.forEach((column, index) => {
        for (const text of column) {
          if (text.width > 0) {
            size = Math.min(
              size,
              Math.floor((maxMeasurementFontSize * widths[index]!) / text.width),
            );
          }
          if (text.height > 0) {
            size = Math.min(
              size,
              Math.floor((maxMeasurementFontSize * bounds.height) / text.height),
            );
          }
        }
      });
    }
    setMeasurementFontSize(Math.max(Math.min(10, maxMeasurementFontSize), size));
  }, [maxMeasurementFontSize]);
  useLayoutEffect(() => {
    const sizing = measurementSizingRef.current;
    if (!sizing) {
      return;
    }
    const observer = new ResizeObserver(fitMeasurements);
    measurementObserverRef.current = observer;
    for (const row of measurementRowsRef.current) {
      observer.observe(row);
    }
    for (const column of Array.from(sizing.children)) {
      for (const text of Array.from(column.children)) {
        observer.observe(text);
      }
    }
    fitMeasurements();
    return () => {
      observer.disconnect();
      measurementObserverRef.current = undefined;
    };
  }, [fitMeasurements, fontFamily]);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const observer = measurementObserverRef.current;
    if (!panel || !observer) {
      return;
    }
    const rows = new Set(Array.from(panel.querySelectorAll("[data-odrive-measurement-row]")));
    let changed = false;
    for (const row of measurementRowsRef.current) {
      if (!rows.has(row)) {
        observer.unobserve(row);
        changed = true;
      }
    }
    for (const row of rows) {
      if (!measurementRowsRef.current.has(row)) {
        observer.observe(row);
        changed = true;
      }
    }
    measurementRowsRef.current = rows;
    if (changed) {
      fitMeasurements();
    }
  });
  const rawDisplayedStatuses = useMemo<Record<StatusPage, Status>[]>(
    () =>
      driveKeys.map((key, index) => {
        if (config.manualMode) {
          if (config.simulateConnectionLost[key]) {
            return { controller: "waiting" as const, odrive: "waiting" as const };
          }
          const controller = sampleStatus(
            config.scenarios[key],
            config.manualErrors[key],
            elapsed,
            index,
            config.simulate ? "animated" : "static",
          );
          const odrive = sampleODriveStatus(
            controller,
            elapsed,
            index,
            config.simulate ? "animated" : "static",
          );
          return { controller, odrive };
        }
        return statuses[key];
      }),
    [
      config.manualMode,
      config.manualErrors,
      config.scenarios,
      config.simulate,
      config.simulateConnectionLost,
      elapsed,
      statuses,
    ],
  );
  useEffect(() => {
    if (!config.manualMode) {
      setSmoothedManualStatuses(undefined);
      return;
    }
    setSmoothedManualStatuses(
      driveKeys.map((key, index) => {
        const { controller, odrive } = rawDisplayedStatuses[index]!;
        const measurements = smoothMeasurements(measurementHistory.current[key], elapsed, {
          ...(typeof controller === "string" ? {} : controller),
          ...(typeof odrive === "string" ? {} : odrive),
        });
        return {
          controller:
            typeof controller === "string" ? controller : { ...controller, ...measurements },
          odrive: typeof odrive === "string" ? odrive : { ...odrive, ...measurements },
        };
      }),
    );
  }, [config.manualMode, rawDisplayedStatuses, elapsed]);
  const displayedStatuses =
    config.manualMode && smoothedManualStatuses != undefined
      ? smoothedManualStatuses
      : rawDisplayedStatuses;
  const manualStatusesRef = useRef(displayedStatuses);
  manualStatusesRef.current = displayedStatuses;
  useEffect(() => {
    if (!config.manualMode) {
      return;
    }
    const timer = window.setInterval(() => {
      const time = Date.now();
      driveKeys.forEach((key, index) => {
        const { controller, odrive } = manualStatusesRef.current[index]!;
        recordGraphSample(key, {
          time,
          values: {
            ...(typeof controller === "string" ? {} : controller),
            ...(typeof odrive === "string" ? {} : odrive),
          },
        });
      });
      setGraphTime(time);
    }, 200);
    return () => {
      window.clearInterval(timer);
    };
  }, [config.manualMode, recordGraphSample]);
  useEffect(() => {
    const invalidFocuses = driveKeys.filter((key, index) => {
      const focused = focusedMetrics[key];
      return (
        focused != undefined &&
        (config.pages[key] !== focused.page ||
          (focused.mode === "value" &&
            typeof displayedStatuses[index]?.[focused.page] === "string"))
      );
    });
    if (invalidFocuses.length > 0) {
      setFocusedMetrics((current) => {
        const next = { ...current };
        for (const key of invalidFocuses) {
          delete next[key];
        }
        return next;
      });
    }
  }, [config.pages, displayedStatuses, focusedMetrics]);
  const driveFaultInfos = useMemo(
    () =>
      driveKeys.map((key, index) => {
        const { controller, odrive } = displayedStatuses[index]!;
        return driveFaultInfo(key, config, controller, odrive, indexStatuses, disarmDetails);
      }),
    [config, displayedStatuses, indexStatuses, disarmDetails],
  );
  useEffect(() => {
    setFaultHistory((current) => {
      let next = current;
      driveKeys.forEach((key, index) => {
        const source = faultHistorySource(config, key);
        const previous = current[key]?.source === source ? current[key] : newFaultHistory(source);
        const odrive = displayedStatuses[index]!.odrive;
        const observed =
          config.manualMode && typeof odrive !== "string"
            ? observeFaultStatus(previous, odrive.active_errors, odrive.disarm_reason)
            : previous;
        if (current[key] !== previous || observed !== previous) {
          if (next === current) {
            next = { ...current };
          }
          next[key] = observed;
        }
      });
      return next;
    });
  }, [config, displayedStatuses, driveFaultInfos]);
  const displayedFaultRows = useMemo(
    () =>
      driveKeys.map((key, index) => {
        const source = faultHistorySource(config, key);
        const history = faultHistory[key];
        return orderFaultRowsBySeverity(
          mergeLatchedFaultRows(
            history?.source === source ? history.rows : [],
            driveFaultInfos[index]!.rows,
          ),
        );
      }),
    [config, faultHistory, driveFaultInfos],
  );
  const errorLineHeight = Math.max(12, Math.ceil(config.fontSize * 0.55 * 1.2));
  const rowMinHeight = (start: number): number =>
    Math.max(
      ...displayedFaultRows
        .slice(start, start + 2)
        .map((rows) => 240 + Math.max(0, rows.length - 1) * errorLineHeight),
    );

  return (
    <main
      ref={panelRef}
      style={{
        boxSizing: "border-box",
        width: "100%",
        height: "100%",
        position: "relative",
        padding: "8px",
        background: "#151a1c",
        color: "#ffffff",
        fontFamily,
        overflow: "auto",
      }}
    >
      {config.manualMode ? <DevModeRibbon /> : undefined}
      <div
        ref={measurementSizingRef}
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          overflow: "hidden",
          visibility: "hidden",
          pointerEvents: "none",
          whiteSpace: "nowrap",
          fontSize: maxMeasurementFontSize,
          fontWeight: 700,
          lineHeight: 1.2,
        }}
      >
        {measurementSizingText.map((column, index) => (
          <div
            key={index}
            style={{ fontFamily: index === 1 ? ODRIVE_NUMBER_FONT_FAMILY : fontFamily }}
          >
            {column.map((text) => (
              <span key={text} style={{ display: "inline-block" }}>
                {text}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(240px, 1fr))",
          gridTemplateRows: `minmax(${rowMinHeight(0)}px, 1fr) minmax(${rowMinHeight(2)}px, 1fr)`,
          minWidth: "488px",
          minHeight: "100%",
          height: "100%",
          gap: "8px",
        }}
      >
        {driveKeys.map((key, index) => {
          const { controller, odrive } = displayedStatuses[index]!;
          const page = config.pages[key];
          const targeted =
            accessTarget != undefined &&
            targetIncludes({
              scope: accessTarget.scope,
              isOwner: key === accessTarget.owner,
              sameAxis: key.slice(0, -1) === accessTarget.owner.slice(0, -1),
            });
          const firmware =
            firmwareStatus[driveTitles[key]]?.prefix === config.prefixes[key]
              ? firmwareStatus[driveTitles[key]]
              : undefined;
          const lastRead = readDisplays[driveTitles[key]];
          const readDisplay =
            lastRead?.prefix === config.prefixes[key] &&
            lastRead.firmware === config.firmware[key] &&
            lastRead.hardware === config.hardware[key] &&
            lastRead.simulated === config.manualMode
              ? lastRead
              : undefined;
          const status = page === "controller" ? controller : odrive;
          const faultInfo = driveFaultInfos[index]!;
          const { missingEstimate, disarmReason, bannerState } = faultInfo;
          const errorRows = displayedFaultRows[index]!;
          const faultSource = faultHistorySource(config, key);
          const history = faultHistory[key]?.source === faultSource ? faultHistory[key] : undefined;
          const detailRequest = history?.detailRequest;
          const clearFaultHistory = (): void => {
            setFaultHistory((current) => ({
              ...current,
              [key]: clearFaultHistoryState(
                current[key]?.source === faultSource ? current[key] : newFaultHistory(faultSource),
                [],
              ),
            }));
          };
          const service = statusTopic(config.prefixes[key], "access_value");
          const duplicate = driveKeys.some(
            (other) =>
              other !== key && statusTopic(config.prefixes[other], "access_value") === service,
          );
          const hasWarning = errorRows.some((row) => row.alert === true);
          const hasCaution = errorRows.some((row) => row.caution === true || row.suberror === true);
          const bannerColor =
            status === "waiting"
              ? "#616161"
              : hasWarning
                ? ODRIVE_TITLE_WARNING_RED
                : hasCaution
                  ? WARNING_YELLOW
                  : {
                      idle: AXIS_IDLE_COLOR,
                      closedLoop: AXIS_CLOSED_LOOP_COLOR,
                      error: WARNING_YELLOW,
                      unknown: "#616161",
                    }[bannerState];
          const dataGroups: ReadoutGroup[] =
            typeof status === "string"
              ? [
                  {
                    key: "message",
                    rows: [
                      {
                        label: "",
                        value:
                          status === "waiting"
                            ? "NO DATA"
                            : status === "invalid"
                              ? "INVALID DATA"
                              : status === "invalidPrefix"
                                ? "INVALID PREFIX"
                                : "NOT CONFIGURED",
                        fullWidth: true,
                      },
                    ],
                  },
                ]
              : measurementGroups[page === "controller" ? "controller" : "odrive"].map((group) => ({
                  ...group,
                  rows: group.rows.map((row) => {
                    const raw = status[row.field];
                    const setting = measurementUnitSetting(row.field);
                    const unit = setting ? config[setting] : row.unit;
                    const { scale, offset } = measurementUnitConversion(unit);
                    return {
                      ...row,
                      value: formatMeasurementNumber(
                        typeof raw === "number" ? raw * scale + offset : raw,
                        unit,
                        row.decimalPlaces ?? 2,
                      ),
                      unit,
                    };
                  }),
                }));
          const focusedMetric = focusedMetrics[key];
          const focusedGroup =
            focusedMetric?.page === page
              ? dataGroups.find((group) => group.key === focusedMetric.group)
              : undefined;
          const focusedRow = focusedGroup?.rows.find((row) => row.label === focusedMetric?.label);
          const groups: ReadoutGroup[] = [
            ...(errorRows.length > 0 ? [{ key: "errors", rows: errorRows }] : []),
            ...(focusedGroup && focusedRow
              ? [
                  {
                    key: "focusedMetric",
                    title: `${focusedGroup.title ?? focusedGroup.key} / ${focusedRow.label}`,
                    rows: [focusedRow],
                  },
                ]
              : dataGroups),
          ];
          return (
            <article
              key={key}
              aria-label={driveTitles[key]}
              style={{
                boxSizing: "border-box",
                minWidth: 0,
                minHeight: 0,
                padding: "4px",
                border: targeted ? "2px solid #00ffff" : "1px solid #546e7a",
                borderRadius: "4px",
                background: "#1d2427",
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              <DisarmDetailProbe
                drive={key}
                active={missingEstimate || (detailRequest != undefined && !detailRequest.complete)}
                prefix={config.prefixes[key]}
                firmware={config.firmware[key]}
                hardware={config.hardware[key]}
                manualMode={config.manualMode}
                simulatedValue={config.manualMode ? config.manualDetails[key] : 0}
                disarmReason={detailRequest?.reason ?? disarmReason}
                requestId={detailRequest?.id}
                duplicate={duplicate}
                context={context}
                controlLocks={controlLocks}
                onDetail={onDisarmDetail}
              />
              <IndexStatusProbe
                drive={key}
                enabled={config.indexCheckEnabled[key]}
                prefix={config.prefixes[key]}
                firmware={config.firmware[key]}
                hardware={config.hardware[key]}
                manualMode={config.manualMode}
                manualFound={config.manualIndexFound[key]}
                duplicate={duplicate}
                context={context}
                controlLocks={controlLocks}
                onStatus={onIndexStatus}
              />
              <div
                style={{
                  flex: "0 0 11%",
                  minHeight: 0,
                  borderRadius: "2px",
                  background: bannerColor,
                  display: "flex",
                  alignItems: "stretch",
                }}
              >
                {(["previous", "title", "next"] as const).map((part) =>
                  part === "title" ? (
                    <div
                      key={part}
                      title={
                        config.indexCheckEnabled[key]
                          ? faultInfo.indexDetail
                          : "Index monitoring disabled."
                      }
                      style={{ flex: "1 1 0", minWidth: 0, minHeight: 0 }}
                    >
                      <FitText
                        text={driveTitles[key]}
                        accessibleLabel={`${driveTitles[key]}: ${
                          bannerState === "closedLoop"
                            ? "CLOSED LOOP"
                            : bannerState === "error"
                              ? "ERROR REPORTED"
                              : bannerState === "idle"
                                ? "IDLE"
                                : "STATE UNKNOWN"
                        }`}
                        maxFontSize={config.fontSize}
                        fontFamily={fontFamily}
                        noWrap
                      />
                    </div>
                  ) : (
                    <button
                      key={part}
                      type="button"
                      aria-label={`${driveTitles[key]} ${part} page`}
                      title={`${part === "previous" ? "Previous" : "Next"} ${driveTitles[key]} page`}
                      onClick={() => {
                        setAccessTarget((current) =>
                          current?.owner === key && !current.running ? undefined : current,
                        );
                        setConfig((current) => ({
                          ...current,
                          pages: {
                            ...current.pages,
                            [key]: ((): Page => {
                              const pages: Page[] = ["controller", "odrive", "controls"];
                              const direction = part === "next" ? 1 : -1;
                              return pages[
                                (pages.indexOf(current.pages[key]) + direction + pages.length) %
                                  pages.length
                              ]!;
                            })(),
                          },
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
              </div>
              <div
                style={{
                  flex: "0 0 14px",
                  minHeight: 0,
                  padding: "0 4px",
                  display: "flex",
                  gap: "4px",
                }}
              >
                <button
                  type="button"
                  aria-label={`Show ${driveTitles[key]} page on all drives`}
                  title="Link all drives to this page and clear zoom"
                  onClick={() => {
                    if (page !== "controls") {
                      setAccessTarget((current) =>
                        current?.running === true ? current : undefined,
                      );
                    }
                    setFocusedMetrics({});
                    setConfig((current) => ({
                      ...current,
                      pages: {
                        pitch1: current.pages[key],
                        pitch2: current.pages[key],
                        roll1: current.pages[key],
                        roll2: current.pages[key],
                      },
                    }));
                  }}
                  style={{
                    flex: "1 1 0",
                    minWidth: 0,
                    padding: 0,
                    border: 0,
                    background: "transparent",
                    cursor: "pointer",
                  }}
                >
                  <FitText
                    text={
                      page === "controller"
                        ? "CONTROLLER STATUS"
                        : page === "odrive"
                          ? "ODRIVE STATUS"
                          : "CONTROLS"
                    }
                    accessibleLabel={`${driveTitles[key]} ${page === "controller" ? "controller status" : page === "odrive" ? "ODrive status" : "controls"}`}
                    color="#78d1d6"
                    maxFontSize={Math.round(config.fontSize * 0.45)}
                    fontFamily={fontFamily}
                    noWrap
                    align="left"
                  />
                </button>
                <div
                  title={firmware?.detail ?? "Firmware not yet queried."}
                  style={{ flex: "1 1 0", minWidth: 0 }}
                >
                  <FitText
                    text={firmware?.label ?? "FW ..."}
                    accessibleLabel={`${driveTitles[key]} ${firmware?.detail ?? "Firmware not yet queried."}`}
                    color="#78d1d6"
                    maxFontSize={Math.round(config.fontSize * 0.45)}
                    fontFamily={fontFamily}
                    noWrap
                    align="right"
                  />
                </div>
              </div>
              <div
                style={{
                  display: page === "controls" ? "flex" : "none",
                  flex: "1 1 0",
                  minHeight: 0,
                }}
              >
                <ODriveControls
                  context={context}
                  prefix={config.prefixes[key]}
                  drive={driveTitles[key]}
                  manualMode={config.manualMode}
                  fontFamily={fontFamily}
                  fontSize={config.fontSize}
                  firmware={config.firmware[key]}
                  hardware={config.hardware[key]}
                  active={page === "controls"}
                  saveAdvertisements={saveAdvertisements}
                  controlLocks={controlLocks}
                  onFirmwareStatus={onFirmwareStatus}
                  targetScope={accessTarget?.owner === key ? accessTarget.scope : "none"}
                  targetBusy={accessTarget?.running === true}
                  simulatedConfiguration={simulatedConfiguration}
                  readDisplay={readDisplay}
                  onReadUpdate={onReadUpdate}
                  onTargetScopeChange={(scope, operation) => {
                    if (accessTarget?.running === true) {
                      return;
                    }
                    setAccessTarget((current) => {
                      if (current?.running === true) {
                        return current;
                      }
                      if (scope === "none") {
                        return current?.owner === key ? undefined : current;
                      }
                      return { owner: key, scope, running: false };
                    });
                    if (scope !== "none" && operation === "read") {
                      setConfig((current) => {
                        const pages = { ...current.pages };
                        for (const item of driveKeys) {
                          if (
                            targetIncludes({
                              scope,
                              isOwner: item === key,
                              sameAxis: item.slice(0, -1) === key.slice(0, -1),
                            })
                          ) {
                            pages[item] = "controls";
                          }
                        }
                        return { ...current, pages };
                      });
                    }
                  }}
                  onAccessStart={() => {
                    setAccessTarget((current) =>
                      current?.owner === key ? { ...current, running: true } : current,
                    );
                  }}
                  onAccessFinish={() => {
                    setAccessTarget((current) => (current?.owner === key ? undefined : current));
                  }}
                  targets={[key, ...driveKeys.filter((item) => item !== key)].map((item) => ({
                    drive: driveTitles[item],
                    prefix: config.prefixes[item],
                    firmware: config.firmware[item],
                    hardware: config.hardware[item],
                    sameAxis: item.slice(0, -1) === key.slice(0, -1),
                  }))}
                  onFirmwareChange={(value) => {
                    setConfig((current) => ({
                      ...current,
                      firmware: { ...current.firmware, [key]: value },
                    }));
                  }}
                  onHardwareChange={(value) => {
                    setConfig((current) => ({
                      ...current,
                      hardware: { ...current.hardware, [key]: value },
                    }));
                  }}
                />
              </div>
              {page !== "controls" &&
                groups.map((group) => {
                  const renderedMetric = group.rows[0];
                  const focusedTitle = group.title ?? "focused metric";
                  const focusedValue = renderedMetric?.value ?? "--";
                  const focusedUnit = renderedMetric?.unit;
                  const focusedUnitSetting = measurementUnitSetting(renderedMetric?.field);
                  const focusedUnitAction = focusedUnitSetting
                    ? unitActions[focusedUnitSetting]
                    : undefined;
                  const restoreReadouts = (): void => {
                    setFocusedMetrics((current) => {
                      const next = { ...current };
                      delete next[key];
                      return next;
                    });
                  };
                  const graphTitle =
                    focusedMetric?.group === "motion" || focusedMetric?.group === "current"
                      ? renderedMetric?.label
                      : `${focusedGroup?.title ?? ""} ${renderedMetric?.label ?? ""}`.trim();
                  return (
                    <div
                      key={group.key}
                      role={group.key === "errors" ? "button" : undefined}
                      tabIndex={group.key === "errors" ? 0 : undefined}
                      aria-label={
                        group.key === "errors"
                          ? `Clear historical disarm reasons for ${driveTitles[key]}. Active errors remain visible while present.`
                          : undefined
                      }
                      title={
                        group.key === "errors"
                          ? "Click to clear historical disarm reasons. Active errors clear automatically when no longer present."
                          : undefined
                      }
                      onClick={group.key === "errors" ? clearFaultHistory : undefined}
                      onKeyDown={
                        group.key === "errors"
                          ? (event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                clearFaultHistory();
                              }
                            }
                          : undefined
                      }
                      style={{
                        flex:
                          group.key === "errors"
                            ? "0 0 auto"
                            : group.key === "focusedMetric"
                              ? "1 1 0"
                              : `${group.rows.length + (group.title ? 0.8 : 0)} 1 0`,
                        minHeight: 0,
                        padding: "0 4px",
                        borderRadius: "2px",
                        background: "#151a1c",
                        cursor: group.key === "errors" ? "pointer" : undefined,
                        display: "grid",
                        gridTemplateRows:
                          group.key === "errors"
                            ? `repeat(${group.rows.length}, ${errorLineHeight}px)`
                            : group.key === "focusedMetric"
                              ? "minmax(0, 1fr)"
                              : `${group.title ? "minmax(10px, 0.8fr) " : ""}repeat(${group.rows.length}, minmax(0, 1fr))`,
                        gap: group.key === "errors" || group.key === "focusedMetric" ? 0 : "2px",
                      }}
                    >
                      {group.key === "focusedMetric" ? (
                        <div
                          style={{
                            width: "100%",
                            height: "100%",
                            minWidth: 0,
                            minHeight: 0,
                            padding: focusedMetric?.mode === "graph" ? "4px" : "8px",
                            borderRadius: "2px",
                            background: "transparent",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "stretch",
                            justifyContent: "center",
                          }}
                        >
                          <div
                            style={{
                              flex: focusedMetric?.mode === "graph" ? "0 0 20px" : "0 0 20%",
                              minWidth: 0,
                              minHeight: 0,
                              display: "flex",
                              gap: "4px",
                            }}
                          >
                            {focusedMetric?.mode === "graph" && (
                              <div aria-hidden="true" style={{ flex: "0 1 52px", minWidth: 0 }} />
                            )}
                            <button
                              type="button"
                              aria-label={`${focusedMetric?.mode === "graph" ? "Graph" : "Zoom"} ${focusedTitle} on all drive quadrants`}
                              title="Link all drives to this page and measurement"
                              onClick={() => {
                                if (!focusedMetric) {
                                  return;
                                }
                                const synchronizedMetric: FocusedMetric = {
                                  page,
                                  group: focusedMetric.group,
                                  label: focusedMetric.label,
                                  mode: focusedMetric.mode,
                                };
                                setAccessTarget((current) =>
                                  current?.running === true ? current : undefined,
                                );
                                setConfig((current) => ({
                                  ...current,
                                  pages: {
                                    pitch1: page,
                                    pitch2: page,
                                    roll1: page,
                                    roll2: page,
                                  },
                                }));
                                setFocusedMetrics({
                                  pitch1: synchronizedMetric,
                                  pitch2: synchronizedMetric,
                                  roll1: synchronizedMetric,
                                  roll2: synchronizedMetric,
                                });
                              }}
                              style={{
                                flex: "1 1 0",
                                minWidth: 0,
                                minHeight: 0,
                                padding: 0,
                                border: 0,
                                background: "transparent",
                                color: "#78d1d6",
                                cursor: "pointer",
                              }}
                            >
                              <FitText
                                text={
                                  focusedMetric?.mode === "graph"
                                    ? (graphTitle ?? focusedTitle)
                                    : focusedTitle
                                }
                                accessibleLabel={focusedTitle}
                                color="#78d1d6"
                                maxFontSize={Math.round(
                                  config.fontSize * (focusedMetric?.mode === "graph" ? 0.55 : 0.8),
                                )}
                                fontFamily={fontFamily}
                                noWrap
                                uppercase={false}
                              />
                            </button>
                            {focusedMetric?.mode === "graph" && renderedMetric?.field && (
                              <button
                                type="button"
                                aria-label={`${pausedGraphTime != undefined ? "Resume" : "Pause"} all graphs`}
                                title={
                                  pausedGraphTime != undefined
                                    ? "Resume recording for all graphs"
                                    : "Pause recording for all graphs"
                                }
                                aria-pressed={pausedGraphTime != undefined}
                                onClick={() => {
                                  if (pausedGraphTimeRef.current != undefined) {
                                    for (const drive of driveKeys) {
                                      pendingGraphBreaks.current[drive] = true;
                                    }
                                    pausedGraphTimeRef.current = undefined;
                                    setPausedGraphTime(undefined);
                                  } else {
                                    pausedGraphTimeRef.current = graphTime;
                                    setPausedGraphTime(graphTime);
                                  }
                                }}
                                style={{
                                  flex: "0 1 52px",
                                  minWidth: 0,
                                  padding: 0,
                                  border: 0,
                                  background: "transparent",
                                  color: "#ffffff",
                                  cursor: "pointer",
                                }}
                              >
                                <FitText
                                  text={pausedGraphTime != undefined ? "RESUME" : "PAUSE"}
                                  accessibleLabel={
                                    pausedGraphTime != undefined ? "Resume" : "Pause"
                                  }
                                  maxFontSize={Math.round(config.fontSize * 0.45)}
                                  fontFamily={fontFamily}
                                  align="right"
                                  color="#ffffff"
                                  noWrap
                                />
                              </button>
                            )}
                          </div>
                          {focusedMetric?.mode === "graph" && renderedMetric?.field ? (
                            <ODriveChart
                              samples={graphHistory.current[key]}
                              field={renderedMetric.field}
                              now={pausedGraphTime ?? graphTime}
                              unit={focusedUnit}
                              value={focusedValue}
                              fontFamily={fontFamily}
                              fontSize={config.fontSize}
                              label={`${driveTitles[key]} ${focusedTitle}`}
                              onClose={restoreReadouts}
                              onUnitClick={focusedUnitAction?.onClick}
                              unitActionLabel={focusedUnitAction?.label}
                            />
                          ) : (
                            <div
                              style={{
                                flex: "1 1 0",
                                minWidth: 0,
                                minHeight: 0,
                                padding: 0,
                                border: 0,
                                borderRadius: "2px",
                                background: "transparent",
                                color: "inherit",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "stretch",
                                justifyContent: "center",
                              }}
                            >
                              <button
                                type="button"
                                aria-label={`Restore ${driveTitles[key]} status readouts from ${focusedTitle}`}
                                title="Click to restore the normal status readout"
                                onClick={restoreReadouts}
                                style={{
                                  flex: "1 1 0",
                                  minWidth: 0,
                                  minHeight: 0,
                                  padding: 0,
                                  border: 0,
                                  background: "transparent",
                                  color: "inherit",
                                  cursor: "zoom-out",
                                }}
                              >
                                <FitText
                                  text={focusedValue}
                                  announce={false}
                                  accessibleLabel={`${driveTitles[key]}: ${focusedTitle} ${focusedValue}`}
                                  maxFontSize={Math.round(config.fontSize * 2.7)}
                                  minFontSize={8}
                                  fontFamily={ODRIVE_NUMBER_FONT_FAMILY}
                                  noWrap
                                  uppercase={false}
                                />
                              </button>
                              {focusedUnit && (
                                <button
                                  type="button"
                                  aria-label={
                                    focusedUnitAction
                                      ? focusedUnitAction.label
                                      : `Restore ${driveTitles[key]} status readouts`
                                  }
                                  title={
                                    focusedUnitAction
                                      ? focusedUnitAction.label
                                      : "Click to restore the normal status readout"
                                  }
                                  onClick={focusedUnitAction?.onClick ?? restoreReadouts}
                                  style={{
                                    flex: "0 0 20%",
                                    minWidth: 0,
                                    minHeight: 0,
                                    padding: 0,
                                    border: 0,
                                    background: "transparent",
                                    cursor: focusedUnitAction ? "pointer" : "zoom-out",
                                  }}
                                >
                                  <FitText
                                    text={focusedUnit}
                                    accessibleLabel={`${focusedUnit} units`}
                                    color="#a8c3c6"
                                    maxFontSize={Math.round(config.fontSize * 0.8)}
                                    fontFamily={fontFamily}
                                    noWrap
                                    uppercase={false}
                                  />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
                          {group.title && (
                            <div
                              aria-hidden="true"
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                minHeight: 0,
                              }}
                            >
                              <div
                                style={{ width: "fit-content", maxWidth: "50%", height: "100%" }}
                              >
                                <FitText
                                  text={group.title}
                                  accessibleLabel={group.title}
                                  color="#78d1d6"
                                  maxFontSize={Math.round(config.fontSize * 0.42)}
                                  fontFamily={fontFamily}
                                  noWrap
                                  align="left"
                                />
                              </div>
                              <span style={{ flex: 1, height: "1px", background: "#52777c" }} />
                            </div>
                          )}
                          {group.rows.map((row, rowIndex) => {
                            const value = `${row.value}${row.unit ? ` ${row.unit}` : ""}`;
                            const text = row.label ? `${row.label}: ${value}` : value;
                            const description =
                              row.description != undefined
                                ? row.label
                                  ? `${row.label}: ${row.description}`
                                  : row.description
                                : text;
                            const accessibleLabel = `${driveTitles[key]}: ${
                              group.title ? `${group.title} ` : ""
                            }${description}`;
                            const rowUnitSetting = measurementUnitSetting(row.field);
                            const rowUnitAction = rowUnitSetting
                              ? unitActions[rowUnitSetting]
                              : undefined;
                            const UnitElement = rowUnitAction ? "button" : "div";
                            return row.fullWidth === true ? (
                              <div
                                key={rowIndex}
                                style={{ minWidth: 0, minHeight: 0 }}
                                title={
                                  row.suberror === true &&
                                  !row.value.startsWith("LAST DISARM DETAIL")
                                    ? config.manualMode
                                      ? `${description}. Simulated last disarm detail.`
                                      : `${description}. Historical last disarm detail; it may not explain the current error.`
                                    : row.description
                                }
                              >
                                <FitText
                                  text={text}
                                  accessibleLabel={accessibleLabel}
                                  color={
                                    row.caution === true || row.suberror === true
                                      ? ODRIVE_CAUTION_AMBER
                                      : row.alert === true
                                        ? ODRIVE_WARNING_RED
                                        : undefined
                                  }
                                  maxFontSize={Math.round(config.fontSize * 0.55)}
                                  minFontSize={row.suberror === true ? 5 : undefined}
                                  fontFamily={fontFamily}
                                  noWrap
                                  align={group.key === "errors" || row.label ? "left" : "center"}
                                  uppercase={false}
                                />
                              </div>
                            ) : (
                              <div
                                key={rowIndex}
                                data-odrive-measurement-row=""
                                style={{
                                  display: "grid",
                                  gridTemplateColumns:
                                    "minmax(0, 11fr) minmax(0, 8fr) minmax(0, 3fr)",
                                  gap: "4px",
                                  minHeight: 0,
                                }}
                              >
                                <button
                                  type="button"
                                  aria-label={`Graph ${driveTitles[key]} ${group.title ?? ""} ${row.label}`}
                                  title="Show the last ten seconds for this measurement"
                                  onClick={() => {
                                    setFocusedMetrics((current) => ({
                                      ...current,
                                      [key]: {
                                        page,
                                        group: group.key,
                                        label: row.label,
                                        mode: "graph",
                                      },
                                    }));
                                  }}
                                  style={{
                                    minWidth: 0,
                                    minHeight: 0,
                                    padding: 0,
                                    border: 0,
                                    background: "transparent",
                                    cursor: "pointer",
                                  }}
                                >
                                  <FitText
                                    text={`${row.label}:`}
                                    accessibleLabel={row.label}
                                    color="#a8c3c6"
                                    maxFontSize={measurementFontSize}
                                    minFontSize={measurementFontSize}
                                    fontFamily={fontFamily}
                                    noWrap
                                    align="left"
                                    uppercase={false}
                                  />
                                </button>
                                {row.value !== "--" && row.value !== "INVALID" ? (
                                  <button
                                    type="button"
                                    aria-label={`Expand ${accessibleLabel}`}
                                    title="Click to enlarge this value within its drive quadrant"
                                    onClick={() => {
                                      setFocusedMetrics((current) => ({
                                        ...current,
                                        [key]: {
                                          page,
                                          group: group.key,
                                          label: row.label,
                                          mode: "value",
                                        },
                                      }));
                                    }}
                                    style={{
                                      minWidth: 0,
                                      minHeight: 0,
                                      padding: 0,
                                      border: 0,
                                      background: "transparent",
                                      color: "inherit",
                                      cursor: "zoom-in",
                                      textAlign: "right",
                                    }}
                                  >
                                    <FitText
                                      text={row.value}
                                      announce={false}
                                      accessibleLabel={accessibleLabel}
                                      maxFontSize={measurementFontSize}
                                      minFontSize={measurementFontSize}
                                      fontFamily={ODRIVE_NUMBER_FONT_FAMILY}
                                      noWrap
                                      align="right"
                                      uppercase={false}
                                    />
                                  </button>
                                ) : (
                                  <FitText
                                    text={row.value}
                                    accessibleLabel={accessibleLabel}
                                    maxFontSize={measurementFontSize}
                                    minFontSize={measurementFontSize}
                                    fontFamily={ODRIVE_NUMBER_FONT_FAMILY}
                                    noWrap
                                    align="right"
                                    uppercase={false}
                                  />
                                )}
                                <UnitElement
                                  type={rowUnitAction ? "button" : undefined}
                                  aria-label={rowUnitAction?.label}
                                  title={rowUnitAction?.label}
                                  onClick={rowUnitAction?.onClick}
                                  style={{
                                    minWidth: 0,
                                    minHeight: 0,
                                    padding: 0,
                                    border: 0,
                                    background: "transparent",
                                    cursor: rowUnitAction ? "pointer" : undefined,
                                  }}
                                >
                                  <FitText
                                    text={row.unit ?? ""}
                                    accessibleLabel={`${row.unit ?? ""} units`}
                                    color="#a8c3c6"
                                    maxFontSize={measurementFontSize}
                                    minFontSize={measurementFontSize}
                                    fontFamily={fontFamily}
                                    noWrap
                                    align="left"
                                    uppercase={false}
                                  />
                                </UnitElement>
                              </div>
                            );
                          })}
                        </>
                      )}
                    </div>
                  );
                })}
            </article>
          );
        })}
      </div>
    </main>
  );
}

export function initODrivePanel(context: PanelExtensionContext): () => void {
  const root = createRoot(context.panelElement);
  root.render(<ODrivePanel context={context} />);
  return () => {
    root.unmount();
  };
}
