import { PanelExtensionContext, SettingsTreeAction, SettingsTreeField } from "@foxglove/extension";
import { ReactElement, useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

import {
  AXIS_CLOSED_LOOP_COLOR,
  AXIS_IDLE_COLOR,
  DevModeRibbon,
  FitText,
  WARNING_YELLOW,
  parseMessagePath,
} from "./ESTOPPanel";
import { ConfigurationReadDisplay, ODriveControls } from "./ODriveControls";
import {
  describeDetailedDisarm,
  describeODriveErrors,
  detailedDisarmOptions,
  hasMissingEstimate,
  odriveBannerState,
  odriveErrorOptions,
} from "./odriveErrors";
import { firmwareEndpoint, proHardware } from "./odriveFirmware";
import {
  SimulatedConfiguration,
  TargetScope,
  targetIncludes,
  valueRequest,
  valueResponse,
} from "./odriveService";
import { migrateLegacyTopic, statusTopic } from "./odriveTopics";

const driveKeys = ["pitch1", "pitch2", "roll1", "roll2"] as const;
type DriveKey = (typeof driveKeys)[number];
type Scenario = "running" | "idle" | "error" | "noData";
type StatusPage = "controller" | "odrive";
type Page = StatusPage | "controls";
type PanelConfig = {
  prefixes: Record<DriveKey, string>;
  legacyControllerPaths: Partial<Record<DriveKey, string>>;
  pages: Record<DriveKey, Page>;
  scenarios: Record<DriveKey, Scenario>;
  manualErrors: Record<DriveKey, number>;
  manualDetails: Record<DriveKey, number>;
  useNasalization: boolean;
  fontSize: number;
  manualMode: boolean;
  simulate: boolean;
  statusSource: "advanced" | "standard";
  firmware: Record<DriveKey, string>;
  hardware: Record<DriveKey, string>;
};
type TopicConfig = Pick<PanelConfig, "prefixes" | "legacyControllerPaths" | "statusSource">;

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

type ControllerStatus = {
  pos_estimate: number;
  vel_estimate: number;
  torque_target: number;
  torque_estimate: number;
  iq_setpoint: number;
  iq_measured: number;
  active_errors: number;
  axis_state: number;
  procedure_result: number;
};
type Status = Record<string, unknown> | "waiting" | "invalid" | "unconfigured" | "invalidPrefix";
type StatusMap = Record<DriveKey, Record<StatusPage, Status>>;
type ReadoutRow = {
  label: string;
  value: string;
  unit?: string;
  fullWidth?: boolean;
  alert?: boolean;
  suberror?: boolean;
  description?: string;
};
type ReadoutGroup = { key: string; title?: string; rows: ReadoutRow[] };
type DisarmDetail = {
  prefix: string;
  firmware: string;
  hardware: string;
  manualMode: boolean;
  disarmReason: number | undefined;
  simulatedValue: number;
  message: string;
  description: string;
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
  const legacyControllerPaths = { ...saved.legacyControllerPaths };
  if (!saved.prefixes && saved.topics) {
    for (const key of driveKeys) {
      const oldTopic = saved.topics[key];
      if (typeof oldTopic === "string") {
        const migrated = migrateLegacyTopic(oldTopic);
        prefixes[key] = migrated.prefix;
        if (migrated.legacyControllerPath != undefined) {
          legacyControllerPaths[key] = migrated.legacyControllerPath;
        }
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
    legacyControllerPaths,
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
    useNasalization: saved.useNasalization ?? true,
    fontSize: saved.fontSize ?? 26,
    manualMode: saved.manualMode ?? false,
    simulate: false,
    statusSource: saved.statusSource === "standard" ? "standard" : "advanced",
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
  page: StatusPage,
): { topic: string; fields: string[] } | "unconfigured" | "invalidPrefix" {
  const legacy =
    config.statusSource === "standard" && page === "controller"
      ? config.legacyControllerPaths[key]
      : undefined;
  if (legacy != undefined) {
    return parseMessagePath(legacy.trim()) ?? "unconfigured";
  }
  const topic = statusTopic(
    config.prefixes[key],
    config.statusSource === "advanced"
      ? "odrive_status_advanced"
      : page === "controller"
        ? "controller_status"
        : "odrive_status",
  );
  return topic === "unconfigured" || topic === "invalidPrefix" ? topic : { topic, fields: [] };
}

function emptyStatuses(config: TopicConfig): StatusMap {
  return Object.fromEntries(
    driveKeys.map((key) => [
      key,
      Object.fromEntries(
        (["controller", "odrive"] as const).map((page) => {
          const path = statusPath(config, key, page);
          return [page, typeof path === "string" ? path : "waiting"];
        }),
      ),
    ]),
  ) as StatusMap;
}

function numberValue(value: unknown): string {
  if (value == undefined) {
    return "--";
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "INVALID";
  }
  return value.toPrecision(3);
}

function sampleStatus(
  scenario: Scenario,
  error: number,
  elapsed: number,
  index: number,
  mode: "animated" | "static",
): Status {
  if (scenario === "noData") {
    return "waiting";
  }
  const animationPhase = (Math.floor(elapsed / 4000) + index) % 3;
  const simulatedScenario =
    mode === "animated"
      ? animationPhase === 0
        ? "idle"
        : animationPhase === 1
          ? "running"
          : "error"
      : scenario;
  const running = simulatedScenario === "running";
  const phase = elapsed / 1000 + index;
  const speed = running ? 2 + Math.sin(phase) * 0.25 : 0;
  const torque = running ? 0.5 + Math.sin(phase) * 0.1 : 0;
  const sample: ControllerStatus = {
    pos_estimate: running ? (elapsed / 1000) * speed : 0,
    vel_estimate: speed,
    torque_target: torque,
    torque_estimate: running ? torque * 0.95 : 0,
    iq_setpoint: running ? 2.5 : 0,
    iq_measured: running ? 2.4 : 0,
    active_errors:
      mode === "animated" ? (simulatedScenario === "error" ? (error !== 0 ? error : 1) : 0) : error,
    axis_state: running ? 8 : 1,
    procedure_result: 0,
  };
  return { ...sample };
}

function sampleODriveStatus(controller: Status, elapsed: number, index: number): Status {
  if (typeof controller === "string") {
    return controller;
  }
  const variation = Math.sin(elapsed / 1000 + index);
  return {
    bus_voltage: 48 + variation * 0.3,
    bus_current: controller.axis_state === 8 ? 4 + variation * 0.5 : 0,
    fet_temperature: 34 + index + variation,
    motor_temperature: 38 + index + variation,
    active_errors: controller.active_errors,
    disarm_reason: 0,
    electrical_power: controller.axis_state === 8 ? 190 + variation : 0,
    mechanical_power: controller.axis_state === 8 ? 175 + variation : 0,
  };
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
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const report = (message: string, description = message): void => {
      if (!cancelled) {
        onDetail(drive, {
          prefix,
          firmware,
          hardware,
          manualMode,
          disarmReason,
          simulatedValue,
          message,
          description,
        });
      }
    };
    const service = statusTopic(prefix, "access_value");
    const start = (): void => {
      if (cancelled) {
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
        report("WAITING FOR DRIVE");
        retryTimer = setTimeout(start, 1000);
        return;
      }
      controlLocks.add(service);
      report("WAITING FOR RESPONSE");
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
    start();
    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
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
    simulatedValue,
  ]);
  return null;
}

function ODrivePanel({ context }: { context: PanelExtensionContext }): ReactElement {
  const [config, setConfig] = useState<PanelConfig>(() => initialConfig(context.initialState));
  const [statuses, setStatuses] = useState<StatusMap>(() => emptyStatuses(config));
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
  const saveAdvertisements = useMemo(() => new Map<string, number>(), []);
  const controlLocks = useMemo(() => new Set<string>(), []);
  const simulatedConfiguration = useMemo<SimulatedConfiguration>(() => new Map(), []);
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
  const { prefixes, legacyControllerPaths, statusSource } = config;
  const topicConfig = useMemo(
    () => ({ prefixes, legacyControllerPaths, statusSource }),
    [prefixes, legacyControllerPaths, statusSource],
  );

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
    if (typeof key !== "string") {
      return;
    }
    if (
      group === "topics" &&
      key === "statusSource" &&
      (value === "advanced" || value === "standard")
    ) {
      setConfig((current) => ({ ...current, statusSource: value }));
    } else if (group === "topics" && isDriveKey(key) && typeof value === "string") {
      setConfig((current) => {
        const remainingLegacyPaths = { ...current.legacyControllerPaths };
        delete remainingLegacyPaths[key];
        return {
          ...current,
          prefixes: { ...current.prefixes, [key]: value },
          legacyControllerPaths: remainingLegacyPaths,
        };
      });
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
          help: config.legacyControllerPaths[key]
            ? `Legacy controller path ${config.legacyControllerPaths[key]} is retained for separate status topics. Set a prefix to replace it.`
            : "ODrive topic and service prefix.",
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
          fields: {
            statusSource: {
              label: "Status Source",
              input: "select",
              value: config.statusSource,
              options: [
                { label: "Advanced status", value: "advanced" },
                { label: "Separate status topics", value: "standard" },
              ],
              help: "Advanced status requires all status CAN messages and power messages to be enabled.",
            },
            ...topicFields,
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
              help: "Cycles idle, closed loop and error every 4 seconds in manual mode; No Data stays unchanged. Disabled on reload.",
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
                        help: "Choose a single error flag for manual mode. Scenarios reset this value except No Data. Animation uses it in the error phase, or 1 when set to 0.",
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
          },
        },
      },
    });
  }, [actionHandler, config, context]);

  useEffect(() => {
    const topics = [
      ...new Set(
        driveKeys.flatMap((key) =>
          (["controller", "odrive"] as const).flatMap((page) => {
            const path = statusPath(topicConfig, key, page);
            return typeof path === "string" ? [] : [path.topic];
          }),
        ),
      ),
    ];
    context.subscribe(config.manualMode ? [] : topics.map((topic) => ({ topic })));
    setStatuses(emptyStatuses(topicConfig));
  }, [topicConfig, config.manualMode, context]);

  useLayoutEffect(() => {
    context.onRender = (renderState, done) => {
      if (
        !config.manualMode &&
        (renderState.didSeek === true || (renderState.currentFrame?.length ?? 0) > 0)
      ) {
        setStatuses((current) => {
          const next = renderState.didSeek === true ? emptyStatuses(topicConfig) : { ...current };
          for (const event of renderState.currentFrame ?? []) {
            for (const key of driveKeys) {
              for (const page of ["controller", "odrive"] as const) {
                const path = statusPath(topicConfig, key, page);
                if (typeof path !== "string" && path.topic === event.topic) {
                  next[key] = {
                    ...next[key],
                    [page]: readStatus(
                      event.message,
                      path.fields,
                      page === "controller" ? controllerFields : odriveFields,
                    ),
                  };
                }
              }
            }
          }
          return next;
        });
      }
      done();
    };
    context.watch("currentFrame");
    context.watch("didSeek");
  }, [topicConfig, config.manualMode, context]);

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
  const displayedStatuses = useMemo(
    () =>
      driveKeys.map((key, index) => {
        if (config.manualMode) {
          const controller = sampleStatus(
            config.scenarios[key],
            config.manualErrors[key],
            elapsed,
            index,
            config.simulate ? "animated" : "static",
          );
          return { controller, odrive: sampleODriveStatus(controller, elapsed, index) };
        }
        return statuses[key];
      }),
    [config.manualMode, config.manualErrors, config.scenarios, config.simulate, elapsed, statuses],
  );
  const rowMinHeight = (start: number): number =>
    Math.max(
      ...displayedStatuses
        .slice(start, start + 2)
        .map(({ odrive }) =>
          typeof odrive === "string"
            ? 240
            : 240 +
              Math.max(0, describeODriveErrors(odrive.active_errors).length - 1) * 18 +
              (hasMissingEstimate(odrive.active_errors) ? 18 : 0),
        ),
    );

  return (
    <main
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
          const service = statusTopic(config.prefixes[key], "access_value");
          const duplicate = driveKeys.some(
            (other) =>
              other !== key && statusTopic(config.prefixes[other], "access_value") === service,
          );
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
          const errorRows: ReadoutRow[] =
            activeErrors === 0
              ? []
              : typeof odrive === "string"
                ? typeof status === "string"
                  ? []
                  : [
                      {
                        label: "ERROR STATUS",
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
                      label: bannerState === "error" ? "ERROR" : "ERROR STATUS",
                      value: error,
                      fullWidth: true,
                      alert: bannerState === "error",
                    },
                    ...(error === "MISSING ESTIMATE"
                      ? [
                          {
                            label: "SUBERROR",
                            value: detail?.message ?? "WAITING",
                            description: detail?.description,
                            fullWidth: true,
                            suberror: true,
                          },
                        ]
                      : []),
                  ]);
          const bannerColor = {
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
              : page === "controller"
                ? [
                    {
                      key: "motion",
                      title: "MOTION",
                      rows: [
                        { label: "POSITION", value: numberValue(status.pos_estimate), unit: "rev" },
                        {
                          label: "VELOCITY",
                          value: numberValue(status.vel_estimate),
                          unit: "rev/s",
                        },
                      ],
                    },
                    {
                      key: "torque",
                      title: "TORQUE",
                      rows: [
                        { label: "TARGET", value: numberValue(status.torque_target), unit: "Nm" },
                        {
                          label: "ESTIMATE",
                          value: numberValue(status.torque_estimate),
                          unit: "Nm",
                        },
                      ],
                    },
                    {
                      key: "current",
                      title: "CURRENT",
                      rows: [
                        { label: "IQ SET", value: numberValue(status.iq_setpoint), unit: "A" },
                        { label: "IQ MEASURED", value: numberValue(status.iq_measured), unit: "A" },
                      ],
                    },
                  ]
                : [
                    {
                      key: "bus",
                      title: "DC BUS",
                      rows: [
                        { label: "VOLTAGE", value: numberValue(status.bus_voltage), unit: "V" },
                        { label: "CURRENT", value: numberValue(status.bus_current), unit: "A" },
                      ],
                    },
                    {
                      key: "temperature",
                      title: "TEMPERATURE",
                      rows: [
                        {
                          label: "FET",
                          value: numberValue(status.fet_temperature),
                          unit: "\u00b0C",
                        },
                        {
                          label: "MOTOR",
                          value: numberValue(status.motor_temperature),
                          unit: "\u00b0C",
                        },
                      ],
                    },
                    ...(config.statusSource === "advanced"
                      ? [
                          {
                            key: "power",
                            title: "POWER",
                            rows: [
                              {
                                label: "ELECTRICAL",
                                value: numberValue(status.electrical_power),
                                unit: "W",
                              },
                              {
                                label: "MECHANICAL",
                                value: numberValue(status.mechanical_power),
                                unit: "W",
                              },
                            ],
                          },
                        ]
                      : []),
                  ];
          const groups: ReadoutGroup[] = [
            ...(errorRows.length > 0 ? [{ key: "errors", rows: errorRows }] : []),
            ...dataGroups,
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
                active={missingEstimate}
                prefix={config.prefixes[key]}
                firmware={config.firmware[key]}
                hardware={config.hardware[key]}
                manualMode={config.manualMode}
                simulatedValue={config.manualMode ? config.manualDetails[key] : 0}
                disarmReason={disarmReason}
                duplicate={duplicate}
                context={context}
                controlLocks={controlLocks}
                onDetail={onDisarmDetail}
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
                    <div key={part} style={{ flex: "1 1 0", minWidth: 0, minHeight: 0 }}>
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
                  title="Show this page on all drives"
                  onClick={() => {
                    if (page !== "controls") {
                      setAccessTarget((current) =>
                        current?.running === true ? current : undefined,
                      );
                    }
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
                groups.map((group) => (
                  <div
                    key={group.key}
                    style={{
                      flex: `${group.rows.length + (group.title ? 0.8 : 0)} 1 0`,
                      minHeight: 0,
                      padding: "0 4px",
                      borderRadius: "2px",
                      background: "#151a1c",
                      display: "grid",
                      gridTemplateRows: `${group.title ? "minmax(10px, 0.8fr) " : ""}repeat(${group.rows.length}, minmax(0, 1fr))`,
                      gap: "2px",
                    }}
                  >
                    {group.title && (
                      <div
                        aria-hidden="true"
                        style={{ display: "flex", alignItems: "center", gap: "6px", minHeight: 0 }}
                      >
                        <div style={{ width: "fit-content", maxWidth: "50%", height: "100%" }}>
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
                        row.description != undefined ? `${row.label}: ${row.description}` : text;
                      const accessibleLabel = `${driveTitles[key]}: ${
                        group.title ? `${group.title} ` : ""
                      }${description}`;
                      return row.fullWidth === true ? (
                        <div
                          key={rowIndex}
                          style={{ minWidth: 0, minHeight: 0 }}
                          title={
                            row.suberror === true
                              ? config.manualMode
                                ? `${description}. Simulated last disarm detail.`
                                : `${description}. Historical last disarm detail; it may not explain the current error.`
                              : undefined
                          }
                        >
                          <FitText
                            text={text}
                            accessibleLabel={accessibleLabel}
                            color={
                              row.suberror === true
                                ? WARNING_YELLOW
                                : row.alert === true
                                  ? "#ff6b6b"
                                  : undefined
                            }
                            maxFontSize={Math.round(config.fontSize * 0.55)}
                            minFontSize={row.suberror === true ? 5 : undefined}
                            fontFamily={fontFamily}
                            noWrap
                            align={row.label ? "left" : "center"}
                            uppercase={false}
                          />
                        </div>
                      ) : (
                        <div
                          key={rowIndex}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
                            gap: "4px",
                            minHeight: 0,
                          }}
                        >
                          <div aria-hidden="true" style={{ minWidth: 0, minHeight: 0 }}>
                            <FitText
                              text={`${row.label}:`}
                              accessibleLabel={row.label}
                              color="#a8c3c6"
                              maxFontSize={Math.round(config.fontSize * 0.55)}
                              fontFamily={fontFamily}
                              noWrap
                              align="left"
                              uppercase={false}
                            />
                          </div>
                          <FitText
                            text={value}
                            accessibleLabel={accessibleLabel}
                            maxFontSize={Math.round(config.fontSize * 0.55)}
                            fontFamily={fontFamily}
                            noWrap
                            align="right"
                            uppercase={false}
                          />
                        </div>
                      );
                    })}
                  </div>
                ))}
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
