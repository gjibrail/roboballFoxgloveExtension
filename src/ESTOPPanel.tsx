import { PanelExtensionContext, SettingsTreeAction } from "@foxglove/extension";
import { ReactElement, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

type EnableKey = "masterEnable" | "steerEnable" | "driveEnable";
type AxisKey = "roll1" | "roll2" | "pitch1" | "pitch2";
type TopicKey = EnableKey | AxisKey;
type TopicConfig = Record<TopicKey, string>;

type PanelConfig = TopicConfig & {
  masterLabel: string;
  steerLabel: string;
  driveLabel: string;
  useNasalization: boolean;
  fontSize: number;
  manualMode: boolean;
  manualMasterEnable: boolean;
  manualSteerEnable: boolean;
  manualDriveEnable: boolean;
  manualRoll1: number;
  manualRoll2: number;
  manualPitch1: number;
  manualPitch2: number;
};

type LabelKey = "masterLabel" | "steerLabel" | "driveLabel";
type ManualEnableKey = "manualMasterEnable" | "manualSteerEnable" | "manualDriveEnable";
type ManualAxisKey = "manualRoll1" | "manualRoll2" | "manualPitch1" | "manualPitch2";
type EnableStatus = boolean | "waiting" | "invalid" | "unconfigured";
type AxisStatus = number | "waiting" | "invalid" | "unconfigured";
type EnableStatusMap = Record<EnableKey, EnableStatus>;
type AxisStatusMap = Record<AxisKey, AxisStatus>;

const stateLabels: Record<EnableKey, string> = {
  masterEnable: "ESTOP",
  steerEnable: "STEER",
  driveEnable: "DRIVE",
};
const axisLabels: Record<AxisKey, string> = {
  roll1: "ROLL 1",
  roll2: "ROLL 2",
  pitch1: "PITCH 1",
  pitch2: "PITCH 2",
};

const defaultTopics: TopicConfig = {
  masterEnable: "/enabled.enabled",
  driveEnable: "/enabled.drive_enabled",
  steerEnable: "/enabled.steer_enabled",
  pitch1: "/pitch/odrv1/controller_status.axis_state",
  pitch2: "/pitch/odrv2/controller_status.axis_state",
  roll1: "/roll/odrv1/controller_status.axis_state",
  roll2: "/roll/odrv2/controller_status.axis_state",
};

const enableKeys = Object.keys(stateLabels) as EnableKey[];
const axisKeys = Object.keys(axisLabels) as AxisKey[];
const topicKeys: TopicKey[] = [...enableKeys, ...axisKeys];
const labelKeys: Record<EnableKey, LabelKey> = {
  masterEnable: "masterLabel",
  steerEnable: "steerLabel",
  driveEnable: "driveLabel",
};
const stringConfigKeys = [...topicKeys, ...Object.values(labelKeys)];
const manualEnableKeys: Record<EnableKey, ManualEnableKey> = {
  masterEnable: "manualMasterEnable",
  steerEnable: "manualSteerEnable",
  driveEnable: "manualDriveEnable",
};
const manualAxisKeys: Record<AxisKey, ManualAxisKey> = {
  roll1: "manualRoll1",
  roll2: "manualRoll2",
  pitch1: "manualPitch1",
  pitch2: "manualPitch2",
};
const booleanConfigKeys = [
  "useNasalization",
  "manualMode",
  "manualMasterEnable",
  "manualSteerEnable",
  "manualDriveEnable",
] as const;
const numberConfigKeys = [...Object.values(manualAxisKeys), "fontSize"] as const;

const axisStateNames: Record<number, string> = {
  0: "UNDEF",
  1: "IDLE",
  2: "STARTUP",
  3: "FULL CAL",
  4: "MOTOR CAL",
  6: "IDX SEARCH",
  7: "OFFSET CAL",
  8: "CLSD LOOP",
  9: "LOCK-IN",
  10: "DIR FIND",
  11: "HOMING",
  12: "HALL POL",
  13: "HALL PHASE",
};
export const AXIS_IDLE_COLOR = "#1565c0";
export const AXIS_CLOSED_LOOP_COLOR = "#14532d";

const axisStateColors: Record<number, string> = {
  0: "#546e7a",
  1: AXIS_IDLE_COLOR,
  2: "#0f766e",
  3: "#8a4b08",
  4: "#b93815",
  6: "#6b21a8",
  7: "#4338ca",
  8: AXIS_CLOSED_LOOP_COLOR,
  9: "#9d174d",
  10: "#075985",
  11: "#6b4f1d",
  12: "#756000",
  13: "#7e22ce",
};

export function parseMessagePath(path: string): { topic: string; fields: string[] } | undefined {
  const [topic, ...fields] = path.split(".");
  return topic ? { topic, fields } : undefined;
}

function readBoolean(message: unknown, fields: string[]): boolean | undefined {
  let value = message;
  for (const field of fields) {
    if (typeof value !== "object" || value == null || !(field in value)) {
      return undefined;
    }
    value = (value as Record<string, unknown>)[field];
  }

  if (fields.length === 0 && typeof value === "object" && value != null && "data" in value) {
    value = (value as Record<string, unknown>).data;
  }

  return typeof value === "boolean" ? value : undefined;
}

function readAxisState(message: unknown, fields: string[]): number | undefined {
  let value = message;
  for (const field of fields) {
    if (typeof value !== "object" || value == null || !(field in value)) {
      return undefined;
    }
    value = (value as Record<string, unknown>)[field];
  }

  if (fields.length === 0 && typeof value === "object" && value != null && "data" in value) {
    value = (value as Record<string, unknown>).data;
  }

  return typeof value === "number" && Number.isInteger(value) ? value : undefined;
}

function statusLabel(status: EnableStatus): string {
  if (status === true) {
    return "ENABLED";
  }
  if (status === false) {
    return "DISABLED";
  }
  if (status === "invalid") {
    return "INVALID BOOL";
  }
  return status === "waiting" ? "NO DATA" : "NOT CONFIGURED";
}

function enableStatusColor(status: EnableStatus): string {
  if (status === true) {
    return "#00a83f";
  }
  if (status === false) {
    return "#c62828";
  }
  if (status === "invalid") {
    return "#8a5a00";
  }
  return "#546e7a";
}

function axisStatusColor(status: AxisStatus): string {
  if (typeof status === "number") {
    return axisStateColors[status] ?? "#546e7a";
  }
  return "#546e7a";
}

function axisStatusLabel(status: AxisStatus): string {
  if (typeof status === "number") {
    return axisStateNames[status] ?? "UNKNOWN";
  }
  if (status === "invalid") {
    return "INVALID STATE";
  }
  return status === "waiting" ? "NO DATA" : "NOT CONFIGURED";
}

export const WARNING_YELLOW = "#b58900";

export function DevModeRibbon(): ReactElement {
  return (
    <div
      role="status"
      aria-label="Developer mode"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "44px",
        height: "44px",
        zIndex: 1,
        clipPath: "polygon(0 0, 100% 0, 0 100%)",
        background: WARNING_YELLOW,
        color: "#ffffff",
        fontSize: "10px",
        fontWeight: 700,
        lineHeight: 1,
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "30px",
          height: "30px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: "rotate(-45deg)",
        }}
      >
        DEV
      </span>
    </div>
  );
}

export function FitText({
  text,
  accessibleLabel,
  announce = true,
  maxFontSize,
  minFontSize = 10,
  fontFamily,
  color = "#ffffff",
  noWrap = false,
  align = "center",
  uppercase = true,
}: {
  text: string;
  accessibleLabel: string;
  announce?: boolean;
  maxFontSize: number;
  minFontSize?: number;
  fontFamily: string;
  color?: string;
  noWrap?: boolean;
  align?: "left" | "center" | "right";
  uppercase?: boolean;
}): ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const textElement = textRef.current;
    if (!container || !textElement) {
      return;
    }

    const fitText = () => {
      if (container.clientWidth === 0 || container.clientHeight === 0) {
        return;
      }

      let size = maxFontSize;
      textElement.style.fontSize = `${size}px`;
      while (
        size > minFontSize &&
        (textElement.scrollWidth > container.clientWidth ||
          textElement.scrollHeight > container.clientHeight)
      ) {
        size -= 1;
        textElement.style.fontSize = `${size}px`;
      }
    };

    const observer = new ResizeObserver(fitText);
    observer.observe(container);
    fitText();
    return () => {
      observer.disconnect();
    };
  }, [fontFamily, maxFontSize, minFontSize, text]);

  return (
    <div
      ref={containerRef}
      role={announce ? "status" : undefined}
      aria-live={announce ? "polite" : undefined}
      aria-label={accessibleLabel}
      style={{
        width: "100%",
        height: "100%",
        minWidth: 0,
        minHeight: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
        overflow: "hidden",
      }}
    >
      <span
        ref={textRef}
        style={{
          display: "block",
          maxWidth: "100%",
          maxHeight: "100%",
          color,
          fontSize: `${maxFontSize}px`,
          fontFamily,
          fontWeight: 700,
          lineHeight: 1.2,
          overflowWrap: "anywhere",
          whiteSpace: noWrap ? "nowrap" : undefined,
          textAlign: align,
          textTransform: uppercase ? "uppercase" : "none",
        }}
      >
        {text}
      </span>
    </div>
  );
}

function ESTOPPanel({ context }: { context: PanelExtensionContext }): ReactElement {
  const [config, setConfig] = useState<PanelConfig>(() => {
    const initialState = context.initialState as Partial<PanelConfig>;
    return {
      masterEnable: initialState.masterEnable ?? defaultTopics.masterEnable,
      steerEnable: initialState.steerEnable ?? defaultTopics.steerEnable,
      driveEnable: initialState.driveEnable ?? defaultTopics.driveEnable,
      roll1: initialState.roll1 ?? defaultTopics.roll1,
      roll2: initialState.roll2 ?? defaultTopics.roll2,
      pitch1: initialState.pitch1 ?? defaultTopics.pitch1,
      pitch2: initialState.pitch2 ?? defaultTopics.pitch2,
      masterLabel:
        initialState.masterLabel === "MASTER ENABLE"
          ? stateLabels.masterEnable
          : (initialState.masterLabel ?? stateLabels.masterEnable),
      steerLabel: initialState.steerLabel ?? stateLabels.steerEnable,
      driveLabel: initialState.driveLabel ?? stateLabels.driveEnable,
      useNasalization: initialState.useNasalization ?? true,
      fontSize: initialState.fontSize ?? 26,
      manualMode: initialState.manualMode ?? false,
      manualMasterEnable: initialState.manualMasterEnable ?? false,
      manualSteerEnable: initialState.manualSteerEnable ?? false,
      manualDriveEnable: initialState.manualDriveEnable ?? false,
      manualRoll1: initialState.manualRoll1 ?? 0,
      manualRoll2: initialState.manualRoll2 ?? 0,
      manualPitch1: initialState.manualPitch1 ?? 0,
      manualPitch2: initialState.manualPitch2 ?? 0,
    };
  });
  const [enableStatuses, setEnableStatuses] = useState<EnableStatusMap>({
    masterEnable: "unconfigured",
    steerEnable: "unconfigured",
    driveEnable: "unconfigured",
  });
  const [axisStatuses, setAxisStatuses] = useState<AxisStatusMap>({
    roll1: "unconfigured",
    roll2: "unconfigured",
    pitch1: "unconfigured",
    pitch2: "unconfigured",
  });

  const actionHandler = useCallback((action: SettingsTreeAction) => {
    if (action.action !== "update") {
      return;
    }

    const key = action.payload.path[1];
    const { value } = action.payload;
    if (typeof key !== "string") {
      return;
    }

    if (
      stringConfigKeys.includes(key as (typeof stringConfigKeys)[number]) &&
      typeof value === "string"
    ) {
      setConfig((current) => ({ ...current, [key]: value }));
    } else if (
      booleanConfigKeys.includes(key as (typeof booleanConfigKeys)[number]) &&
      typeof value === "boolean"
    ) {
      setConfig((current) => ({ ...current, [key]: value }));
    } else if (
      numberConfigKeys.includes(key as (typeof numberConfigKeys)[number]) &&
      typeof value === "number" &&
      Number.isInteger(value)
    ) {
      setConfig((current) => ({ ...current, [key]: value }));
    }
  }, []);

  useEffect(() => {
    context.saveState(config);
    context.updatePanelSettingsEditor({
      actionHandler,
      nodes: {
        topics: {
          label: "Enable Topics",
          fields: {
            masterEnable: {
              label: "Master Enable",
              input: "messagepath",
              value: config.masterEnable,
            },
            driveEnable: {
              label: "Pitch Enable",
              input: "messagepath",
              value: config.driveEnable,
            },
            steerEnable: {
              label: "Roll Enable",
              input: "messagepath",
              value: config.steerEnable,
            },
          },
        },
        axisTopics: {
          label: "Axis State Topics",
          fields: {
            pitch1: { label: "Pitch 1 State", input: "messagepath", value: config.pitch1 },
            pitch2: { label: "Pitch 2 State", input: "messagepath", value: config.pitch2 },
            roll1: { label: "Roll 1 State", input: "messagepath", value: config.roll1 },
            roll2: { label: "Roll 2 State", input: "messagepath", value: config.roll2 },
          },
        },
        displayLabels: {
          label: "Display Labels",
          fields: {
            masterLabel: {
              label: "Master Enable",
              input: "string",
              value: config.masterLabel,
              help: "Displayed in uppercase in the Master Enable box.",
            },
            driveLabel: {
              label: "Pitch Enable",
              input: "string",
              value: config.driveLabel,
              help: "Displayed in uppercase in the Drive box.",
            },
            steerLabel: {
              label: "Roll Enable",
              input: "string",
              value: config.steerLabel,
              help: "Displayed in uppercase in the Steer box.",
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
              help: "Uses the Nasalization font when installed; otherwise falls back to monospace.",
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
              help: "Use the values below instead of the ROS topics.",
            },
            manualMasterEnable: {
              label: "Master Enable",
              input: "boolean",
              value: config.manualMasterEnable,
            },
            manualDriveEnable: {
              label: "Pitch Enable",
              input: "boolean",
              value: config.manualDriveEnable,
            },
            manualPitch1: {
              label: "Pitch 1 State",
              input: "number",
              value: config.manualPitch1,
              step: 1,
              min: 0,
              max: 13,
            },
            manualPitch2: {
              label: "Pitch 2 State",
              input: "number",
              value: config.manualPitch2,
              step: 1,
              min: 0,
              max: 13,
            },
            manualSteerEnable: {
              label: "Roll Enable",
              input: "boolean",
              value: config.manualSteerEnable,
            },
            manualRoll1: {
              label: "Roll 1 State",
              input: "number",
              value: config.manualRoll1,
              step: 1,
              min: 0,
              max: 13,
            },
            manualRoll2: {
              label: "Roll 2 State",
              input: "number",
              value: config.manualRoll2,
              step: 1,
              min: 0,
              max: 13,
            },
          },
        },
      },
    });
  }, [actionHandler, config, context]);

  useEffect(() => {
    const parsedPaths = [
      parseMessagePath(config.masterEnable),
      parseMessagePath(config.steerEnable),
      parseMessagePath(config.driveEnable),
      parseMessagePath(config.roll1),
      parseMessagePath(config.roll2),
      parseMessagePath(config.pitch1),
      parseMessagePath(config.pitch2),
    ];
    const topics = [...new Set(parsedPaths.flatMap((parsed) => (parsed ? [parsed.topic] : [])))];
    context.subscribe(config.manualMode ? [] : topics.map((topic) => ({ topic })));
    setEnableStatuses({
      masterEnable: config.masterEnable ? "waiting" : "unconfigured",
      steerEnable: config.steerEnable ? "waiting" : "unconfigured",
      driveEnable: config.driveEnable ? "waiting" : "unconfigured",
    });
    setAxisStatuses({
      roll1: config.roll1 ? "waiting" : "unconfigured",
      roll2: config.roll2 ? "waiting" : "unconfigured",
      pitch1: config.pitch1 ? "waiting" : "unconfigured",
      pitch2: config.pitch2 ? "waiting" : "unconfigured",
    });
  }, [
    config.driveEnable,
    config.manualMode,
    config.masterEnable,
    config.pitch1,
    config.pitch2,
    config.roll1,
    config.roll2,
    config.steerEnable,
    context,
  ]);

  useLayoutEffect(() => {
    const parsedPaths = Object.fromEntries(
      topicKeys.map((key) => [key, parseMessagePath(config[key])]),
    ) as Record<TopicKey, ReturnType<typeof parseMessagePath>>;

    context.onRender = (renderState, done) => {
      const currentFrame = renderState.currentFrame;
      if (currentFrame && currentFrame.length > 0) {
        setEnableStatuses((current) => {
          const next = { ...current };
          for (const event of currentFrame) {
            for (const key of enableKeys) {
              const parsed = parsedPaths[key];
              if (parsed?.topic === event.topic) {
                const value = readBoolean(event.message, parsed.fields);
                next[key] = value ?? "invalid";
              }
            }
          }
          return next;
        });
        setAxisStatuses((current) => {
          const next = { ...current };
          for (const event of currentFrame) {
            for (const key of axisKeys) {
              const parsed = parsedPaths[key];
              if (parsed?.topic === event.topic) {
                const value = readAxisState(event.message, parsed.fields);
                next[key] = value ?? "invalid";
              }
            }
          }
          return next;
        });
      }
      done();
    };

    context.watch("topics");
    context.watch("currentFrame");
  }, [config, context]);

  const panelFontFamily = config.useNasalization
    ? '"Nasalization", "Cascadia Code", "IBM Plex Mono", monospace'
    : '"Cascadia Code", "IBM Plex Mono", monospace';

  const renderEnableBox = (key: EnableKey): ReactElement => {
    const status = config.manualMode ? config[manualEnableKeys[key]] : enableStatuses[key];
    const color = enableStatusColor(status);
    return (
      <article
        key={key}
        style={{
          boxSizing: "border-box",
          width: "100%",
          minWidth: 0,
          height: "100%",
          minHeight: 0,
          padding: "4px",
          border: `1px solid ${color}`,
          borderRadius: "4px",
          background: color,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <FitText
          text={config[labelKeys[key]]}
          accessibleLabel={`${config[labelKeys[key]].toUpperCase()}: ${statusLabel(status)}`}
          maxFontSize={config.fontSize}
          fontFamily={panelFontFamily}
        />
      </article>
    );
  };

  const renderAxisBox = (key: AxisKey): ReactElement => {
    const status = config.manualMode ? config[manualAxisKeys[key]] : axisStatuses[key];
    const color = axisStatusColor(status);
    const axisLabel = axisLabels[key];
    const stateLabel = axisStatusLabel(status);
    return (
      <article
        key={key}
        style={{
          boxSizing: "border-box",
          width: "100%",
          minWidth: 0,
          height: "100%",
          minHeight: 0,
          padding: "4px",
          border: `1px solid ${color}`,
          borderRadius: "4px",
          background: color,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gridColumn: key === "roll1" || key === "pitch1" ? "1" : "2",
          gridRow: "2",
        }}
      >
        <FitText
          text={stateLabel}
          accessibleLabel={`${axisLabel}: ${stateLabel}`}
          maxFontSize={config.fontSize}
          fontFamily={panelFontFamily}
        />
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
      }}
    >
      {config.manualMode ? <DevModeRibbon /> : undefined}
      <section
        aria-label="Robot enable states"
        style={{
          flex: "1 1 0",
          minHeight: 0,
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gridTemplateRows: "minmax(0, 1fr) minmax(0, 2fr)",
          columnGap: "8px",
          rowGap: "8px",
        }}
      >
        <div style={{ gridColumn: "1 / -1", gridRow: "1", minHeight: 0 }}>
          {renderEnableBox("masterEnable")}
        </div>
        <div
          aria-label="Steer and roll states"
          style={{
            gridColumn: "2",
            gridRow: "2",
            minHeight: 0,
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gridTemplateRows: "minmax(0, 1fr) minmax(0, 1fr)",
            columnGap: "8px",
            rowGap: "8px",
          }}
        >
          <div style={{ gridColumn: "1 / -1", gridRow: "1", minHeight: 0 }}>
            {renderEnableBox("steerEnable")}
          </div>
          {renderAxisBox("roll1")}
          {renderAxisBox("roll2")}
        </div>
        <div
          aria-label="Drive and pitch states"
          style={{
            gridColumn: "1",
            gridRow: "2",
            minHeight: 0,
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gridTemplateRows: "minmax(0, 1fr) minmax(0, 1fr)",
            columnGap: "8px",
            rowGap: "8px",
          }}
        >
          <div style={{ gridColumn: "1 / -1", gridRow: "1", minHeight: 0 }}>
            {renderEnableBox("driveEnable")}
          </div>
          {renderAxisBox("pitch1")}
          {renderAxisBox("pitch2")}
        </div>
      </section>
    </main>
  );
}

export function initESTOPPanel(context: PanelExtensionContext): () => void {
  const root = createRoot(context.panelElement);
  root.render(<ESTOPPanel context={context} />);

  return () => {
    root.unmount();
  };
}
