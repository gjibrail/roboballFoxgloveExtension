import { PanelExtensionContext, SettingsTreeAction, SettingsTreeField } from "@foxglove/extension";
import { ReactElement, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import { DevModeRibbon, FitText, parseMessagePath } from "./ESTOPPanel";

type IndicatorKey = "controller" | "controllerCue" | "autonomyCue" | "autonomyExecute" | "platform";
// Either an uppercase value from the topic, or a lowercase sentinel: waiting, invalid, unconfigured.
type IndicatorStatus = string;

type PanelConfig = {
  topics: Record<IndicatorKey, string>;
  platformCommandTopic: string;
  manual: Record<IndicatorKey, string>;
  options: Record<IndicatorKey, OptionConfig[]>;
  useNasalization: boolean;
  showTitles: boolean;
  fontSize: number;
  manualMode: boolean;
};

const NEUTRAL_COLOR = "#546e7a";
const INVALID_COLOR = "#8a5a00";
const platformMessageType = "std_msgs/String";
const platformMessageDefinitions = new Map([
  [
    platformMessageType,
    { name: platformMessageType, definitions: [{ name: "data", type: "string" }] },
  ],
]);

const indicatorKeys: IndicatorKey[] = [
  "controller",
  "controllerCue",
  "autonomyCue",
  "autonomyExecute",
  "platform",
];

const indicatorTitles: Record<IndicatorKey, string> = {
  controller: "Controller",
  controllerCue: "Controller Cue",
  autonomyCue: "Autonomy Cue",
  autonomyExecute: "Autonomy Execute",
  platform: "Control Platform",
};

const defaultTopics: Record<IndicatorKey, string> = {
  controller: "/joy/controller/current.data",
  controllerCue: "/joy/controller/choice.data",
  autonomyCue: "/joy/auton/mode.data",
  autonomyExecute: "/joy/auton/execute.data",
  platform: "/platform/control.data",
};

type OptionConfig = { match: string; name: string; color: string };

const SPARE_OPTION_COUNT = 3;
const spareColors = ["#3949ab", "#00796b", "#8d6e63"];

const controllerOptions: [string, string][] = [
  ["STANDARD", "#1565c0"],
  ["INVERTED", "#8a4b08"],
  ["WATER", "#0e7490"],
  ["AIRBORNE", "#6b21a8"],
  ["MPC", "#9d174d"],
  ["NONE", NEUTRAL_COLOR],
];

// Spare slots are unused until the user names them; the name is also the value they match.
function buildDefaultOptions(options: [string, string][]): OptionConfig[] {
  return [
    ...options.map(([match, color]) => ({ match, name: match, color })),
    ...Array.from({ length: SPARE_OPTION_COUNT }, (_, i) => ({
      match: "",
      name: "",
      color: spareColors[i] ?? NEUTRAL_COLOR,
    })),
  ];
}

const defaultOptions: Record<IndicatorKey, OptionConfig[]> = {
  controller: buildDefaultOptions(controllerOptions),
  controllerCue: buildDefaultOptions(controllerOptions),
  autonomyCue: buildDefaultOptions([
    ["MANUAL", "#1565c0"],
    ["CRUISE", "#14532d"],
    ["SPEEDTEST", "#b93815"],
    ["FINGERPRINT", "#6b21a8"],
    ["EIGHTS", "#0e7490"],
    ["JUMP", "#9d174d"],
    ["L1", "#756000"],
    ["NONE", NEUTRAL_COLOR],
  ]),
  autonomyExecute: buildDefaultOptions([
    ["TRUE", "#00a83f"],
    ["FALSE", "#c62828"],
    ["NONE", NEUTRAL_COLOR],
  ]),
  platform: buildDefaultOptions([
    ["BALL", "#14532d"],
    ["DRIVESTAND", "#8a4b08"],
    ["FLATSAT", "#0e7490"],
    ["FINGERPRINT", "#6b21a8"],
    ["NONE", NEUTRAL_COLOR],
  ]),
};

function normalizeMatch(value: string): string {
  return value.trim().toUpperCase();
}

function findOption(options: OptionConfig[], status: IndicatorStatus): OptionConfig | undefined {
  return options.find((option) => option.match !== "" && normalizeMatch(option.match) === status);
}

function findPlatformIndex(options: OptionConfig[], value: string): number {
  const exact = options.findIndex((option) => option.name === value);
  if (exact >= 0) {
    return exact;
  }
  const normalized = normalizeMatch(value);
  const name = options.findIndex((option) => normalizeMatch(option.name) === normalized);
  return name >= 0
    ? name
    : options.findIndex((option) => normalizeMatch(option.match) === normalized);
}

function readValue(message: unknown, fields: string[]): unknown {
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
  return value;
}

function toIndicatorText(value: unknown): string | undefined {
  if (typeof value === "boolean") {
    return value ? "TRUE" : "FALSE";
  }
  if (typeof value === "string") {
    return value.trim() === "" ? "NONE" : value.trim().toUpperCase();
  }
  return undefined;
}

function indicatorColor(options: OptionConfig[], status: IndicatorStatus): string {
  if (status === "invalid") {
    return INVALID_COLOR;
  }
  return findOption(options, status)?.color ?? NEUTRAL_COLOR;
}

function indicatorText(options: OptionConfig[], status: IndicatorStatus): string {
  if (status === "invalid") {
    return "INVALID";
  }
  if (status === "waiting") {
    return "NO DATA";
  }
  if (status === "unconfigured") {
    return "NOT CONFIGURED";
  }
  const option = findOption(options, status);
  return option && option.name.trim() !== "" ? option.name : status;
}

// Saved options override name/color; a spare's name and match value are always the same.
function mergeOptions(
  saved: Partial<OptionConfig>[] | undefined,
  key: IndicatorKey,
): OptionConfig[] {
  return defaultOptions[key].map((option, index) => {
    const override = saved?.[index];
    const color = typeof override?.color === "string" ? override.color : option.color;
    if (option.match === "") {
      const spareName = typeof override?.match === "string" ? override.match : "";
      return { match: spareName, name: spareName, color };
    }
    return {
      match: option.match,
      name: typeof override?.name === "string" ? override.name : option.name,
      color,
    };
  });
}

function initialConfig(initialState: Partial<PanelConfig> | undefined): PanelConfig {
  const saved = initialState ?? {};
  return {
    topics: { ...defaultTopics, ...saved.topics },
    platformCommandTopic: saved.platformCommandTopic ?? "/set_control_platform",
    manual: {
      controller: "NONE",
      controllerCue: "NONE",
      autonomyCue: "NONE",
      autonomyExecute: "NONE",
      platform: "NONE",
      ...saved.manual,
    },
    options: Object.fromEntries(
      indicatorKeys.map((key) => [key, mergeOptions(saved.options?.[key], key)]),
    ) as Record<IndicatorKey, OptionConfig[]>,
    useNasalization: saved.useNasalization ?? true,
    showTitles: saved.showTitles ?? true,
    fontSize: saved.fontSize ?? 26,
    manualMode: saved.manualMode ?? false,
  };
}

function isIndicatorKey(key: unknown): key is IndicatorKey {
  return indicatorKeys.includes(key as IndicatorKey);
}

function ControllerPanel({ context }: { context: PanelExtensionContext }): ReactElement {
  const [config, setConfig] = useState<PanelConfig>(() =>
    initialConfig(context.initialState as Partial<PanelConfig> | undefined),
  );
  const [statuses, setStatuses] = useState<Record<IndicatorKey, IndicatorStatus>>({
    controller: "unconfigured",
    controllerCue: "unconfigured",
    autonomyCue: "unconfigured",
    autonomyExecute: "unconfigured",
    platform: "unconfigured",
  });
  const [advertisedTopic, setAdvertisedTopic] = useState<string>();
  const [commandError, setCommandError] = useState<string>();
  const [pendingPlatform, setPendingPlatform] = useState<{ name: string; afterSequence: number }>();
  const [platformFeedback, setPlatformFeedback] = useState<{
    value: string | undefined;
    sequence: number;
  }>({ value: undefined, sequence: 0 });
  const [platformCursor, setPlatformCursor] = useState<{
    index: number;
    name: string;
    match: string;
    manualMode: boolean;
  }>();

  const actionHandler = useCallback((action: SettingsTreeAction) => {
    if (action.action !== "update") {
      return;
    }

    // Paths look like [group, key, field]; option fields are named name<index> / color<index>.
    const [group, key, fieldKey] = action.payload.path;
    const { value } = action.payload;
    if (typeof key !== "string") {
      return;
    }

    if (group === "options" && isIndicatorKey(key) && typeof value === "string") {
      const fieldMatch = /^(name|color)(\d+)$/.exec(String(fieldKey));
      if (!fieldMatch) {
        return;
      }
      const field = fieldMatch[1] as "name" | "color";
      const index = Number(fieldMatch[2]);
      setConfig((current) => ({
        ...current,
        options: {
          ...current.options,
          [key]: current.options[key].map((option, i) => {
            if (i !== index) {
              return option;
            }
            // A spare's name is also the topic value it matches.
            const isSpare = defaultOptions[key][index]?.match === "";
            return field === "name" && isSpare
              ? { ...option, name: value, match: value }
              : { ...option, [field]: value };
          }),
        },
      }));
      return;
    }

    if (group === "topics" && key === "platformCommandTopic" && typeof value === "string") {
      setConfig((current) => ({ ...current, platformCommandTopic: value }));
    } else if (group === "topics" && isIndicatorKey(key) && typeof value === "string") {
      setConfig((current) => ({ ...current, topics: { ...current.topics, [key]: value } }));
    } else if (group === "developer" && isIndicatorKey(key) && typeof value === "string") {
      setConfig((current) => ({ ...current, manual: { ...current.manual, [key]: value } }));
    } else if (
      typeof value === "boolean" &&
      ["useNasalization", "showTitles", "manualMode"].includes(key)
    ) {
      setConfig((current) => ({ ...current, [key]: value }));
    } else if (key === "fontSize" && typeof value === "number" && Number.isInteger(value)) {
      setConfig((current) => ({ ...current, fontSize: value }));
    }
  }, []);

  useEffect(() => {
    context.saveState(config);
    context.updatePanelSettingsEditor({
      actionHandler,
      nodes: {
        topics: {
          label: "Topics",
          fields: {
            ...Object.fromEntries(
              indicatorKeys.map((key) => [
                key,
                { label: indicatorTitles[key], input: "messagepath", value: config.topics[key] },
              ]),
            ),
            platformCommandTopic: {
              label: "Control Platform Command Topic",
              input: "string",
              value: config.platformCommandTopic,
              help: "Absolute ROS topic for platform commands (std_msgs/String).",
            },
          },
        },
        options: {
          label: "Option Names & Colors",
          children: Object.fromEntries(
            indicatorKeys.map((key) => [
              key,
              {
                label: indicatorTitles[key],
                defaultExpansionState: "collapsed",
                fields: Object.fromEntries(
                  config.options[key].flatMap((option, index): [string, SettingsTreeField][] => {
                    const isSpare = defaultOptions[key][index]?.match === "";
                    return [
                      [
                        `name${index}`,
                        {
                          label: `Name ${index + 1}`,
                          input: "string",
                          value: option.name,
                          help:
                            key === "platform"
                              ? "Nonblank names are sent exactly as entered by the carousel."
                              : isSpare
                                ? "Also the topic value this spare matches. Leave empty to keep it unused."
                                : undefined,
                        },
                      ],
                      [
                        `color${index}`,
                        { label: `Color ${index + 1}`, input: "rgb", value: option.color },
                      ],
                    ];
                  }),
                ),
              },
            ]),
          ),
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
            showTitles: {
              label: "Show Titles",
              input: "boolean",
              value: config.showTitles,
              help: "Shows each indicator's name above its value.",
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
            ...Object.fromEntries(
              indicatorKeys.map((key) => [
                key,
                {
                  label: indicatorTitles[key],
                  input: "select",
                  value: config.manual[key],
                  options: config.options[key]
                    .filter((option) => option.match.trim() !== "")
                    .map((option) => ({
                      label: option.name || option.match,
                      value: normalizeMatch(option.match),
                    })),
                },
              ]),
            ),
          },
        },
      },
    });
  }, [actionHandler, config, context]);

  useEffect(() => {
    setAdvertisedTopic(undefined);
    setPendingPlatform(undefined);
    setCommandError(undefined);
    if (config.manualMode) {
      return;
    }
    const topic = config.platformCommandTopic;
    if (!/^\/[A-Za-z_][A-Za-z0-9_]*(\/[A-Za-z_][A-Za-z0-9_]*)*$/.test(topic)) {
      setCommandError("Invalid platform command topic");
      return;
    }
    if (!context.advertise || !context.publish || !context.unadvertise) {
      setCommandError("Publishing unavailable");
      return;
    }
    try {
      context.advertise(topic, platformMessageType, { datatypes: platformMessageDefinitions });
      setAdvertisedTopic(topic);
    } catch (error) {
      setCommandError(
        `Advertise failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }
    return () => {
      context.unadvertise?.(topic);
    };
  }, [config.manualMode, config.platformCommandTopic, context]);

  useEffect(() => {
    if (!pendingPlatform) {
      return;
    }
    if (
      platformFeedback.sequence > pendingPlatform.afterSequence &&
      platformFeedback.value === pendingPlatform.name
    ) {
      setPendingPlatform(undefined);
      return;
    }
    const timeout = window.setTimeout(() => {
      setPendingPlatform(undefined);
      setCommandError(`No confirmation for ${pendingPlatform.name}`);
    }, 3000);
    return () => {
      window.clearTimeout(timeout);
    };
  }, [pendingPlatform, platformFeedback]);

  useEffect(() => {
    const topics = [
      ...new Set(
        indicatorKeys.flatMap((key) => {
          const parsed = parseMessagePath(config.topics[key]);
          return parsed ? [parsed.topic] : [];
        }),
      ),
    ];
    context.subscribe(config.manualMode ? [] : topics.map((topic) => ({ topic })));
    setPlatformFeedback({ value: undefined, sequence: 0 });
    setPlatformCursor(undefined);
    setPendingPlatform(undefined);
    setStatuses(
      Object.fromEntries(
        indicatorKeys.map((key) => [key, config.topics[key] ? "waiting" : "unconfigured"]),
      ) as Record<IndicatorKey, IndicatorStatus>,
    );
  }, [config.manualMode, config.topics, context]);

  useLayoutEffect(() => {
    const parsedPaths = Object.fromEntries(
      indicatorKeys.map((key) => [key, parseMessagePath(config.topics[key])]),
    ) as Record<IndicatorKey, ReturnType<typeof parseMessagePath>>;

    context.onRender = (renderState, done) => {
      const currentFrame = renderState.currentFrame;
      if (currentFrame && currentFrame.length > 0) {
        const platformPath = parsedPaths.platform;
        if (platformPath) {
          for (const event of currentFrame) {
            if (event.topic === platformPath.topic) {
              const value = readValue(event.message, platformPath.fields);
              setPlatformFeedback((current) => ({
                value: typeof value === "string" && value.trim() !== "" ? value : undefined,
                sequence: current.sequence + 1,
              }));
            }
          }
        }
        setStatuses((current) => {
          const next = { ...current };
          for (const event of currentFrame) {
            for (const key of indicatorKeys) {
              const parsed = parsedPaths[key];
              if (parsed?.topic === event.topic) {
                next[key] = toIndicatorText(readValue(event.message, parsed.fields)) ?? "invalid";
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
  }, [config.topics, context]);

  const panelFontFamily = config.useNasalization
    ? '"Nasalization", "Cascadia Code", "IBM Plex Mono", monospace'
    : '"Cascadia Code", "IBM Plex Mono", monospace';

  const platformOptions = config.options.platform.filter((option) => option.name.trim() !== "");
  const currentPlatform = config.manualMode ? config.manual.platform : platformFeedback.value;
  const cursorOption = platformCursor && platformOptions[platformCursor.index];
  const cursorMatches =
    cursorOption &&
    platformCursor.manualMode === config.manualMode &&
    cursorOption.name === platformCursor.name &&
    cursorOption.match === platformCursor.match &&
    (config.manualMode
      ? normalizeMatch(cursorOption.match) === currentPlatform
      : cursorOption.name === currentPlatform);
  const platformIndex =
    currentPlatform == undefined
      ? -1
      : cursorMatches === true
        ? platformCursor.index
        : findPlatformIndex(platformOptions, currentPlatform);

  const changePlatform = (direction: -1 | 1) => {
    if (platformOptions.length === 0 || (!config.manualMode && currentPlatform == undefined)) {
      return;
    }
    const nextIndex =
      platformIndex < 0
        ? direction === 1
          ? 0
          : platformOptions.length - 1
        : (platformIndex + direction + platformOptions.length) % platformOptions.length;
    const next = platformOptions[nextIndex];
    if (!next) {
      return;
    }
    setCommandError(undefined);
    if (config.manualMode) {
      setPlatformCursor({ index: nextIndex, name: next.name, match: next.match, manualMode: true });
      setConfig((currentConfig) => ({
        ...currentConfig,
        manual: { ...currentConfig.manual, platform: normalizeMatch(next.match) },
      }));
      return;
    }
    if (advertisedTopic !== config.platformCommandTopic || !context.publish || pendingPlatform) {
      return;
    }
    try {
      context.publish(config.platformCommandTopic, { data: next.name });
      setPlatformCursor({
        index: nextIndex,
        name: next.name,
        match: next.match,
        manualMode: false,
      });
      setPendingPlatform({ name: next.name, afterSequence: platformFeedback.sequence });
    } catch (error) {
      setCommandError(`Publish failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const renderIndicator = (key: IndicatorKey): ReactElement => {
    const status = config.manualMode ? config.manual[key] : statuses[key];
    const platformOption = key === "platform" ? platformOptions[platformIndex] : undefined;
    const color = platformOption?.color ?? indicatorColor(config.options[key], status);
    const text = platformOption?.name ?? indicatorText(config.options[key], status);
    const platformDisabled =
      platformOptions.length === 0 ||
      (!config.manualMode &&
        (advertisedTopic !== config.platformCommandTopic ||
          !!pendingPlatform ||
          currentPlatform == undefined));
    const platformHelp =
      platformOptions.length === 0
        ? "Configure at least one control platform name"
        : pendingPlatform
          ? `Waiting for ${pendingPlatform.name} confirmation`
          : !config.manualMode && currentPlatform == undefined
            ? "Waiting for control platform feedback"
            : undefined;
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
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {key === "platform" ? (
          <div
            style={{
              display: "flex",
              width: "100%",
              height: "100%",
              minHeight: 0,
              alignItems: "stretch",
            }}
          >
            <button
              type="button"
              aria-label="Previous control platform"
              title={platformHelp ?? "Previous control platform"}
              disabled={platformDisabled}
              onClick={() => {
                changePlatform(-1);
              }}
              style={{
                padding: "0 2px",
                minWidth: 0,
                color: "inherit",
                background: "transparent",
                border: 0,
                cursor: platformDisabled ? "not-allowed" : "pointer",
                opacity: platformDisabled ? 0.45 : 1,
                fontSize: config.fontSize,
              }}
            >
              &#8249;
            </button>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                flex: "1 1 0",
                minWidth: 0,
                minHeight: 0,
              }}
            >
              {config.showTitles ? (
                <div style={{ width: "100%", flex: "1 1 0", minHeight: 0, opacity: 0.8 }}>
                  <FitText
                    text={indicatorTitles[key]}
                    accessibleLabel={`${indicatorTitles[key]} title`}
                    maxFontSize={Math.round(config.fontSize * 0.6)}
                    fontFamily={panelFontFamily}
                  />
                </div>
              ) : undefined}
              <div style={{ width: "100%", flex: "2 1 0", minHeight: 0 }}>
                <FitText
                  text={text}
                  accessibleLabel={`${indicatorTitles[key].toUpperCase()}: ${text}`}
                  maxFontSize={config.fontSize}
                  fontFamily={panelFontFamily}
                />
              </div>
              {platformOptions.length === 0 || (commandError && !config.manualMode) ? (
                <div
                  role="alert"
                  style={{ fontSize: "10px", overflow: "hidden", textAlign: "center" }}
                  title={platformOptions.length === 0 ? platformHelp : commandError}
                >
                  {platformOptions.length === 0 ? platformHelp : commandError}
                </div>
              ) : undefined}
            </div>
            <button
              type="button"
              aria-label="Next control platform"
              title={platformHelp ?? "Next control platform"}
              disabled={platformDisabled}
              onClick={() => {
                changePlatform(1);
              }}
              style={{
                padding: "0 2px",
                minWidth: 0,
                color: "inherit",
                background: "transparent",
                border: 0,
                cursor: platformDisabled ? "not-allowed" : "pointer",
                opacity: platformDisabled ? 0.45 : 1,
                fontSize: config.fontSize,
              }}
            >
              &#8250;
            </button>
          </div>
        ) : config.showTitles ? (
          <div style={{ width: "100%", flex: "1 1 0", minHeight: 0, opacity: 0.8 }}>
            <FitText
              text={indicatorTitles[key]}
              accessibleLabel={`${indicatorTitles[key]} title`}
              maxFontSize={Math.round(config.fontSize * 0.6)}
              fontFamily={panelFontFamily}
            />
          </div>
        ) : undefined}
        {key !== "platform" ? (
          <div style={{ width: "100%", flex: "2 1 0", minHeight: 0 }}>
            <FitText
              text={text}
              accessibleLabel={`${indicatorTitles[key].toUpperCase()}: ${text}`}
              maxFontSize={config.fontSize}
              fontFamily={panelFontFamily}
            />
          </div>
        ) : undefined}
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
        style={{
          flex: "1 1 0",
          minHeight: 0,
          display: "grid",
          gridTemplateColumns: `repeat(${indicatorKeys.length}, minmax(0, 1fr))`,
          gridTemplateRows: "minmax(0, 1fr)",
          columnGap: "8px",
        }}
      >
        {indicatorKeys.map(renderIndicator)}
      </section>
    </main>
  );
}

export function initControllerPanel(context: PanelExtensionContext): () => void {
  const root = createRoot(context.panelElement);
  root.render(<ControllerPanel context={context} />);

  return () => {
    root.unmount();
  };
}
