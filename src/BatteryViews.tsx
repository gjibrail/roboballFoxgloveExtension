import { CSSProperties, ReactElement, useLayoutEffect, useRef, useState } from "react";

import { FitText } from "./ESTOPPanel";
import { formatBmsTime, storedBatteryEventName } from "./batteryHistory";
import { BatteryDiagnostics, BatteryTelemetry } from "./batteryMessages";
import { batterySettings, settingText } from "./batteryRegisters";
import {
  MEASUREMENT_SECONDARY_COLOR,
  TemperatureUnit,
  measurementUnitConversion,
} from "./odriveNumber";
import { BatteryOperations } from "./useBatteryOperations";

export const batteryPageStyle: CSSProperties = {
  display: "grid",
  gap: "8px",
  overflow: "auto",
  minHeight: 0,
  minWidth: 0,
  flex: "1 1 0",
  alignContent: "start",
};
export const batteryCardStyle: CSSProperties = {
  display: "grid",
  gap: "4px",
  padding: "4px",
  background: "#1d2427",
  borderRadius: "4px",
  minWidth: 0,
};
export const batteryControlStyle: CSSProperties = {
  minWidth: 0,
  width: "100%",
  boxSizing: "border-box",
  font: "inherit",
  background: "#283438",
  color: "#fff",
  border: "1px solid #546e7a",
  borderRadius: "2px",
  padding: "4px",
};
const headingStyle: CSSProperties = { color: "#78d1d6", fontWeight: 700 };
const columns = "repeat(auto-fit, minmax(min(100%, 240px), 1fr))";
type Typography = { fontSize: number; fontFamily: string };
type MeasurementTypography = Typography & { numberFontFamily: string };
type TemperatureDisplay = {
  temperatureUnit: TemperatureUnit;
  onToggleTemperatureUnit: () => void;
};

export function batteryTitleCase(text: string): string {
  return text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

export function batteryStateAppearance(status?: string): {
  banner: string;
  text: string;
  bannerText: string;
} {
  switch (status?.trim().toLowerCase()) {
    case "charging":
      return { banner: "#0097a7", text: "#78d1d6", bannerText: "#fff" };
    case "regeneration":
      return { banner: "#b000b0", text: "#ff80ff", bannerText: "#fff" };
    case "idle":
      return { banner: "#1565c0", text: "#64b5f6", bannerText: "#fff" };
    case "fully charged":
      return { banner: "#146b32", text: "#00c853", bannerText: "#fff" };
    case "discharging":
      return { banner: "#b58900", text: "#ffbf00", bannerText: "#fff" };
    case "fault":
      return { banner: "#c62828", text: "#ff5252", bannerText: "#fff" };
    case undefined:
    default:
      return { banner: "#546e7a", text: "#b0bec5", bannerText: "#fff" };
  }
}

export function batteryOperationText({
  pending,
  progress,
  message,
}: Pick<BatteryOperations, "pending" | "progress" | "message">): string {
  if (!pending) {
    return message?.label ?? "";
  }
  if (progress.startsWith("Writing ")) {
    return "Writing settings";
  }
  if (progress.startsWith("Verifying ")) {
    return "Verifying settings";
  }
  if (progress === "Re-reading review baseline") {
    return "Checking settings";
  }
  return progress || "Working";
}

type ReadoutProps = {
  name: string;
  label?: string;
  value?: number | string;
  unit?: string;
  invalid?: boolean;
  decimalPlaces?: number;
  color?: string;
  uniform?: boolean;
  useNumericFont?: boolean;
  rowHeight?: number;
  unitWidth?: number;
  description?: string;
  temperatureUnit?: TemperatureUnit;
  onToggleTemperatureUnit?: () => void;
  onExpand?: (button: HTMLButtonElement) => void;
} & MeasurementTypography;

function readoutDisplay({
  value,
  unit = "",
  invalid = false,
  decimalPlaces,
  temperatureUnit = "\u00b0C",
}: Pick<ReadoutProps, "value" | "unit" | "invalid" | "decimalPlaces" | "temperatureUnit">): {
  numeric: boolean;
  text: string;
  unit: string;
} {
  const conversion = measurementUnitConversion(unit === "C" ? temperatureUnit : undefined);
  const displayedValue =
    typeof value === "number" ? value * conversion.scale + conversion.offset : value;
  const precision =
    decimalPlaces ?? (unit === "V" || unit === "A" ? 2 : unit === "C" ? 1 : undefined);
  const numeric = typeof displayedValue === "number" && !invalid;
  return {
    numeric,
    text: invalid
      ? "INVALID"
      : value === "disconnected"
        ? "N/A"
        : typeof displayedValue === "number"
          ? precision == undefined
            ? String(Number(displayedValue.toFixed(3)))
            : Number(displayedValue.toFixed(precision)).toFixed(precision)
          : batteryTitleCase(displayedValue ?? "--"),
    unit: numeric ? (unit === "C" ? temperatureUnit : unit) : "",
  };
}

function Readout({
  name,
  label = name,
  value,
  unit = "",
  invalid = false,
  decimalPlaces,
  color = "#fff",
  uniform = false,
  useNumericFont = false,
  rowHeight,
  unitWidth = 24,
  description,
  temperatureUnit = "\u00b0C",
  onToggleTemperatureUnit,
  onExpand,
  fontSize,
  fontFamily,
  numberFontFamily,
}: ReadoutProps): ReactElement {
  const isTemperature = unit === "C";
  const {
    numeric,
    text,
    unit: displayedUnit,
  } = readoutDisplay({
    value,
    unit,
    invalid,
    decimalPlaces,
    temperatureUnit,
  });
  const valueText = (
    <FitText
      text={text}
      accessibleLabel={`${name}: ${text}`}
      announce={false}
      maxFontSize={fontSize}
      minFontSize={uniform ? fontSize : undefined}
      fontFamily={numeric || useNumericFont ? numberFontFamily : fontFamily}
      align="right"
      color={color}
      uppercase={false}
      noWrap={numeric || uniform}
    />
  );
  const unitText = (
    <FitText
      text={displayedUnit}
      accessibleLabel={`${name} unit: ${displayedUnit}`}
      announce={false}
      maxFontSize={fontSize}
      minFontSize={uniform ? fontSize : undefined}
      fontFamily={fontFamily}
      color={MEASUREMENT_SECONDARY_COLOR}
      uppercase={false}
      noWrap={uniform}
    />
  );
  return (
    <div
      data-battery-statistic={uniform ? "" : undefined}
      style={{
        display: "grid",
        gridTemplateColumns: `minmax(0, 1fr) minmax(0, 1.2fr) ${unitWidth}px`,
        gap: "4px",
        height: `${rowHeight ?? fontSize * 1.5}px`,
      }}
      title={description ?? `${name}: ${text} ${numeric ? displayedUnit : ""}`}
    >
      <FitText
        text={batteryTitleCase(label)}
        accessibleLabel={name}
        announce={false}
        maxFontSize={fontSize}
        minFontSize={uniform ? fontSize : undefined}
        fontFamily={fontFamily}
        color={MEASUREMENT_SECONDARY_COLOR}
        align="left"
        uppercase={false}
        noWrap={uniform}
      />
      {numeric && onExpand ? (
        <button
          type="button"
          aria-label={`Expand ${name}`}
          title={`Enlarge ${name} within this section`}
          onClick={(event) => {
            onExpand(event.currentTarget);
          }}
          style={{
            minWidth: 0,
            minHeight: 0,
            padding: 0,
            border: 0,
            background: "transparent",
            cursor: "zoom-in",
          }}
        >
          {valueText}
        </button>
      ) : (
        <div style={{ minWidth: 0, minHeight: 0 }}>{valueText}</div>
      )}
      {numeric && isTemperature ? (
        <button
          type="button"
          aria-label={`${name} units: ${temperatureUnit}. Switch temperature units`}
          title="Switch all temperature indications"
          onClick={onToggleTemperatureUnit}
          style={{
            border: 0,
            background: "transparent",
            padding: 0,
            minWidth: 0,
            cursor: "pointer",
          }}
        >
          {unitText}
        </button>
      ) : numeric ? (
        unitText
      ) : undefined}
    </div>
  );
}

type LiveReading = Pick<
  ReadoutProps,
  "name" | "value" | "unit" | "invalid" | "color" | "decimalPlaces"
>;

function LiveReadoutCard({
  title,
  readings,
  fontSize,
  fontFamily,
  numberFontFamily,
  temperatureUnit,
  onToggleTemperatureUnit,
}: { title: string; readings: LiveReading[] } & MeasurementTypography &
  TemperatureDisplay): ReactElement {
  const [focused, setFocused] = useState<string>();
  const cardRef = useRef<HTMLElement>(null);
  const focusedButtonRef = useRef<HTMLButtonElement>(null);
  const returnButtonRef = useRef<HTMLButtonElement>();
  const reading = readings.find((item) => item.name === focused);
  const display = reading ? readoutDisplay({ ...reading, temperatureUnit }) : undefined;
  useLayoutEffect(() => {
    if (focused != undefined) {
      focusedButtonRef.current?.focus();
    } else if (returnButtonRef.current?.isConnected === true) {
      returnButtonRef.current.focus();
    } else if (returnButtonRef.current != undefined) {
      cardRef.current?.focus();
    }
  }, [focused]);
  return (
    <section
      ref={cardRef}
      aria-label={title}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape" && focused != undefined) {
          event.stopPropagation();
          setFocused(undefined);
        }
      }}
      style={{ ...batteryCardStyle, position: "relative" }}
    >
      <div
        style={{
          display: "grid",
          gap: "4px",
          visibility: reading ? "hidden" : undefined,
        }}
      >
        <strong style={headingStyle}>{title}</strong>
        {readings.map((item) => (
          <Readout
            key={item.name}
            {...item}
            fontSize={fontSize}
            fontFamily={fontFamily}
            numberFontFamily={numberFontFamily}
            temperatureUnit={temperatureUnit}
            onToggleTemperatureUnit={onToggleTemperatureUnit}
            onExpand={(button) => {
              returnButtonRef.current = button;
              setFocused(item.name);
            }}
          />
        ))}
      </div>
      {reading && display ? (
        <div
          style={{
            position: "absolute",
            inset: "4px",
            display: "grid",
            gridTemplateRows: "24px minmax(0, 1fr) 24px",
            gap: "4px",
            minWidth: 0,
            minHeight: 0,
          }}
        >
          <FitText
            text={reading.name}
            accessibleLabel={`Expanded ${reading.name}`}
            announce={false}
            maxFontSize={fontSize}
            fontFamily={fontFamily}
            color="#78d1d6"
            uppercase={false}
            noWrap
          />
          <button
            ref={focusedButtonRef}
            type="button"
            aria-label={`Restore ${title} readouts from ${reading.name}`}
            title="Click or press Escape to restore readouts"
            onClick={() => {
              setFocused(undefined);
            }}
            style={{
              minWidth: 0,
              minHeight: 0,
              padding: 0,
              border: 0,
              background: "transparent",
              cursor: "zoom-out",
            }}
          >
            <FitText
              text={display.text}
              accessibleLabel={`${reading.name}: ${display.text}`}
              announce={false}
              maxFontSize={fontSize * 6}
              minFontSize={8}
              fontFamily={display.numeric ? numberFontFamily : fontFamily}
              uppercase={false}
              noWrap
            />
          </button>
          {display.unit ? (
            <button
              type="button"
              aria-label={
                reading.unit === "C"
                  ? `${reading.name} units: ${temperatureUnit}. Switch temperature units`
                  : `Restore ${title} readouts`
              }
              onClick={
                reading.unit === "C"
                  ? onToggleTemperatureUnit
                  : () => {
                      setFocused(undefined);
                    }
              }
              style={{
                minWidth: 0,
                minHeight: 0,
                padding: 0,
                border: 0,
                background: "transparent",
                cursor: reading.unit === "C" ? "pointer" : "zoom-out",
              }}
            >
              <FitText
                text={display.unit}
                accessibleLabel={`${reading.name} unit: ${display.unit}`}
                announce={false}
                maxFontSize={fontSize}
                fontFamily={fontFamily}
                color="#78d1d6"
                uppercase={false}
              />
            </button>
          ) : undefined}
        </div>
      ) : undefined}
    </section>
  );
}

export function BatteryLiveReadouts({
  telemetry,
  diagnostics,
  fontSize,
  fontFamily,
  numberFontFamily,
  temperatureUnit,
  onToggleTemperatureUnit,
}: { telemetry?: BatteryTelemetry; diagnostics?: BatteryDiagnostics } & MeasurementTypography &
  TemperatureDisplay): ReactElement {
  const invalid = (name: string): boolean => telemetry?.invalidFields?.includes(name) === true;
  const groups: { title: string; readings: LiveReading[] }[] = [
    {
      title: "Status",
      readings: [
        {
          name: "Current State",
          value: telemetry?.status,
          invalid: invalid("status"),
          color: batteryStateAppearance(invalid("status") ? undefined : telemetry?.status).text,
        },
        {
          name: "Last Event",
          value:
            diagnostics?.lastEvent === "No event received during this run"
              ? "None"
              : diagnostics?.lastEvent,
        },
        {
          name: "SOC",
          value: telemetry?.soc,
          unit: "%",
          decimalPlaces: 0,
          invalid: invalid("soc"),
        },
        {
          name: "Pack Voltage",
          value: telemetry?.packVoltage,
          unit: "V",
          invalid: invalid("pack_voltage"),
        },
        {
          name: "Pack Current",
          value: telemetry?.packCurrent,
          unit: "A",
          invalid: invalid("pack_current"),
        },
      ],
    },
    {
      title: "Temperature & Voltage",
      readings: [
        {
          name: "Min Cell V",
          value: telemetry?.minCellVoltage,
          unit: "V",
          invalid: invalid("min_cell_voltage"),
        },
        {
          name: "Max Cell V",
          value: telemetry?.maxCellVoltage,
          unit: "V",
          invalid: invalid("max_cell_voltage"),
        },
        {
          name: "Onboard Temp",
          value: telemetry?.bmsTemp,
          unit: "C",
          invalid: invalid("bms_temp"),
        },
        {
          name: "EXT Temp 1",
          value: telemetry?.packTemp1,
          unit: "C",
          invalid: invalid("pack_temp1"),
        },
        {
          name: "EXT Temp 2",
          value: telemetry?.packTemp2,
          unit: "C",
          invalid: invalid("pack_temp2"),
        },
      ],
    },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: columns, gap: "8px", minWidth: 0 }}>
      {groups.map((group) => (
        <LiveReadoutCard
          key={group.title}
          {...group}
          fontSize={fontSize}
          fontFamily={fontFamily}
          numberFontFamily={numberFontFamily}
          temperatureUnit={temperatureUnit}
          onToggleTemperatureUnit={onToggleTemperatureUnit}
        />
      ))}
    </div>
  );
}

function Refresh({
  operations,
  target,
}: {
  operations: BatteryOperations;
  target: "Cell" | "System" | "events" | "statistics";
}): ReactElement {
  const label = {
    Cell: "Cell Settings",
    System: "System Settings",
    events: "Events",
    statistics: "Statistics",
  }[target];
  return (
    <button
      aria-label={`Refresh ${label}`}
      title={`Refresh ${label}`}
      disabled={operations.pending}
      onClick={() => {
        operations.refresh(target);
      }}
      style={{ ...batteryControlStyle, width: "28px", height: "28px", flexShrink: 0, padding: 0 }}
    >
      {"\u21bb"}
    </button>
  );
}

function ActionButton({
  label,
  disabled,
  onClick,
  fontSize,
  fontFamily,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
} & Typography): ReactElement {
  return (
    <button
      style={{ ...batteryControlStyle, height: `${Math.max(32, fontSize * 2.2)}px` }}
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
    >
      <FitText
        text={label}
        accessibleLabel={label}
        announce={false}
        maxFontSize={fontSize}
        fontFamily={fontFamily}
        uppercase={false}
        noWrap
      />
    </button>
  );
}

const settingLabels: Partial<Record<number, string>> = {
  300: "Full Chg V",
  304: "Chg End Current",
  301: "Full Dchg V",
  303: "Early Bal V",
  308: "Max Imbal",
  307: "Cell Count",
  317: "Dchg OC Cutoff",
  318: "Chg OC Cutoff",
  319: "Over T Cutoff",
  320: "Under T Cutoff",
  332: "Auto Recovery",
};

export function BatterySettingsView({
  operations: ops,
  serviceAvailable,
  fontSize,
  fontFamily,
}: { operations: BatteryOperations; serviceAvailable: boolean } & Typography): ReactElement {
  return (
    <div
      style={{
        ...batteryPageStyle,
        gridTemplateRows: "minmax(min-content, 1fr) auto",
        alignContent: "stretch",
      }}
    >
      <div style={{ display: "grid", gridTemplateColumns: columns, gap: "8px" }}>
        {(["Cell", "System"] as const).map((group) => (
          <section key={group} style={{ ...batteryCardStyle, alignContent: "start" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                paddingBottom: "8px",
              }}
            >
              <strong style={headingStyle}>{group} Settings</strong>
              {serviceAvailable ? <Refresh operations={ops} target={group} /> : undefined}
            </div>
            {batterySettings
              .filter((setting) => setting.group === group)
              .map((setting) => {
                const reading = ops.snapshot[setting.address];
                const draftError = ops.draftErrors[setting.address];
                const error = draftError ?? ops.errors[setting.address];
                const result = ops.results.find((item) => item.setting.address === setting.address);
                const changed = ops.changes.some(
                  (item) => item.setting.address === setting.address,
                );
                return (
                  <div key={setting.address}>
                    <label
                      style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0, 1fr) minmax(54px, 90px) 24px",
                        gap: "4px",
                        alignItems: "center",
                        minHeight: `${fontSize * 2}px`,
                      }}
                      title={`${setting.name}: ${error ?? `${setting.minimum} - ${setting.maximum} ${setting.unit}`}`}
                    >
                      <div style={{ height: `${fontSize * 2}px`, minWidth: 0 }}>
                        <FitText
                          text={settingLabels[setting.address] ?? batteryTitleCase(setting.name)}
                          accessibleLabel={setting.name}
                          announce={false}
                          maxFontSize={fontSize}
                          fontFamily={fontFamily}
                          align="left"
                          uppercase={false}
                        />
                      </div>
                      <input
                        aria-label={setting.name}
                        aria-invalid={error != undefined}
                        style={{
                          ...batteryControlStyle,
                          borderColor: error ? "#ff0000" : changed ? "#ffbf00" : "#546e7a",
                        }}
                        disabled={ops.pending || !reading}
                        value={
                          ops.drafts[setting.address] ??
                          (reading ? settingText(setting, reading.raw) : "")
                        }
                        onChange={(event) => {
                          ops.editDraft(setting.address, event.target.value);
                        }}
                        placeholder={ops.errors[setting.address] ? "ERR" : "--"}
                      />
                      <span style={{ color: "#78d1d6" }}>
                        {setting.unit === "C" ? "\u00b0C" : setting.unit}
                      </span>
                    </label>
                    {draftError ? (
                      <small role="alert" style={{ color: "#ffbf00" }}>
                        {draftError}
                      </small>
                    ) : result && result.state !== "verified" ? (
                      <small title={result.detail} style={{ color: "#ffbf00" }}>
                        {result.state.toUpperCase()}
                      </small>
                    ) : undefined}
                  </div>
                );
              })}
          </section>
        ))}
      </div>
      <div
        style={{
          display: "grid",
          gap: "8px",
        }}
      >
        <ActionButton
          label="Upload To BMS"
          fontSize={fontSize}
          fontFamily={fontFamily}
          disabled={
            ops.pending ||
            !serviceAvailable ||
            ops.changes.length === 0 ||
            Object.keys(ops.draftErrors).length > 0
          }
          onClick={ops.upload}
        />
        <ActionButton
          label="Restart BMS"
          fontSize={fontSize}
          fontFamily={fontFamily}
          disabled={ops.pending || !serviceAvailable}
          onClick={() => {
            ops.runCommand("reset");
          }}
        />
      </div>
    </div>
  );
}

const statisticLabels: Record<string, string> = {
  "Total Distance": "Distance",
  "Max Discharge Current": "Max Dchg",
  "Max Charge Current": "Max Chg",
  "Max Cell Disbalance": "Max Diff",
  "Under-Voltage Count": "UV Trips",
  "Over-Voltage Count": "OV Trips",
  "Discharge Over-Current Count": "Dchg OC",
  "Charge Over-Current Count": "Chg OC",
  "Over-Temperature Count": "OT Trips",
  "Charging Count": "Charges",
  "Full Charge Count": "Full Chg",
  "Min Pack Temp": "Min Temp",
  "Max Pack Temp": "Max Temp",
  "Last Reset": "Reset",
  "Last Wakeup": "Wakeup",
  "Last Cleared / BMS Time": "Cleared",
};
const resetLabels: Record<string, string> = {
  "Low power": "Low Pwr",
  "Window watchdog": "WWDG",
  "Independent watchdog": "IWDG",
  "Power on": "Pwr On",
  "Option bytes": "Options",
};

function BatteryStatistics({
  statistics,
  fontSize,
  fontFamily,
  numberFontFamily,
  temperatureUnit,
  onToggleTemperatureUnit,
}: { statistics: BatteryOperations["statistics"] } & MeasurementTypography &
  TemperatureDisplay): ReactElement {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [sharedFontSize, setSharedFontSize] = useState(fontSize);
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) {
      return;
    }
    const texts = Array.from(body.querySelectorAll<HTMLElement>("[data-battery-statistic] span"));
    const fit = (): void => {
      let size = fontSize;
      for (const text of texts) {
        const available = text.parentElement?.clientWidth ?? 0;
        if (available > 0 && text.scrollWidth > 0) {
          size = Math.min(
            size,
            Math.floor(
              (Number.parseFloat(getComputedStyle(text).fontSize) * available) / text.scrollWidth,
            ),
          );
        }
      }
      setSharedFontSize(Math.max(10, size));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(body);
    texts.forEach((text) => {
      observer.observe(text);
    });
    fit();
    return () => {
      observer.disconnect();
    };
  }, [fontSize, fontFamily, numberFontFamily, statistics, temperatureUnit]);
  return (
    <div ref={bodyRef} style={{ overflow: "auto", minWidth: 0, minHeight: 0 }}>
      {statistics?.map((statistic) => (
        <Readout
          key={statistic.name}
          name={statistic.name}
          label={statisticLabels[statistic.name] ?? statistic.name}
          value={
            statistic.name === "Last Reset" && typeof statistic.value === "string"
              ? (resetLabels[statistic.value] ?? statistic.value)
              : statistic.value
          }
          unit={statistic.unit}
          fontSize={sharedFontSize}
          rowHeight={fontSize * 1.5}
          unitWidth={Math.max(24, fontSize * 2)}
          description={
            statistic.name === "Last Reset" ? `${statistic.name}: ${statistic.value}` : undefined
          }
          fontFamily={fontFamily}
          numberFontFamily={numberFontFamily}
          useNumericFont={statistic.name === "Last Cleared / BMS Time"}
          temperatureUnit={temperatureUnit}
          onToggleTemperatureUnit={onToggleTemperatureUnit}
          uniform
        />
      ))}
      {statistics == undefined ? <span>--</span> : undefined}
    </div>
  );
}

export function BatteryEventsView({
  operations: ops,
  serviceAvailable,
  fontSize,
  fontFamily,
  numberFontFamily,
  temperatureUnit,
  onToggleTemperatureUnit,
}: { operations: BatteryOperations; serviceAvailable: boolean } & MeasurementTypography &
  TemperatureDisplay): ReactElement {
  const sectionStyle: CSSProperties = {
    ...batteryCardStyle,
    gridTemplateRows: "28px minmax(0, 1fr) auto",
    minHeight: 0,
    overflow: "hidden",
  };
  return (
    <div
      style={{
        ...batteryPageStyle,
        gridTemplateColumns: columns,
        gridAutoRows: "minmax(280px, 1fr)",
        alignContent: "stretch",
      }}
    >
      <section style={sectionStyle}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <strong style={headingStyle}>Events</strong>
          {serviceAvailable ? <Refresh operations={ops} target="events" /> : undefined}
        </div>
        <div style={{ overflow: "auto", minWidth: 0, minHeight: 0 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "110px minmax(0, 1fr)",
              gap: "4px",
              color: "#78d1d6",
            }}
          >
            <small>BMS Time</small>
            <small>Event</small>
          </div>
          {ops.events?.map((event) => (
            <div
              key={event.slot}
              style={{
                display: "grid",
                gridTemplateColumns: "110px minmax(0, 1fr)",
                gap: "4px",
                padding: "4px 0",
                borderTop: "1px solid #283438",
                overflowWrap: "anywhere",
              }}
              title={`Event 0x${event.id.toString(16).toUpperCase()}; ${event.timestamp} s`}
            >
              <span style={{ fontFamily: numberFontFamily }}>{formatBmsTime(event.timestamp)}</span>
              <span>{batteryTitleCase(storedBatteryEventName(event.id))}</span>
            </div>
          ))}
          {ops.events == undefined ? (
            <span>--</span>
          ) : ops.events.length === 0 ? (
            <span>No Events</span>
          ) : undefined}
        </div>
        <ActionButton
          label="Clear Events"
          fontSize={fontSize}
          fontFamily={fontFamily}
          disabled={ops.pending || !serviceAvailable}
          onClick={() => {
            ops.runCommand("clear-events");
          }}
        />
      </section>
      <section style={sectionStyle}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <strong style={headingStyle}>Statistics</strong>
          {serviceAvailable ? <Refresh operations={ops} target="statistics" /> : undefined}
        </div>
        <BatteryStatistics
          statistics={ops.statistics}
          fontSize={fontSize}
          fontFamily={fontFamily}
          numberFontFamily={numberFontFamily}
          temperatureUnit={temperatureUnit}
          onToggleTemperatureUnit={onToggleTemperatureUnit}
        />
        <ActionButton
          label="Clear Statistics"
          fontSize={fontSize}
          fontFamily={fontFamily}
          disabled={ops.pending || !serviceAvailable}
          onClick={() => {
            ops.runCommand("clear-statistics");
          }}
        />
      </section>
    </div>
  );
}
