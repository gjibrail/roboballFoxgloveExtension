import { ReactElement, ReactNode, useLayoutEffect, useRef, useState } from "react";

import { mfdAnglePrecision } from "./mfdMessages";
import { MEASUREMENT_SECONDARY_COLOR } from "./odriveNumber";

export type MFDGaugeKey =
  | "cpuTemp"
  | "gear"
  | "temp"
  | "angle"
  | "speed"
  | "pressure"
  | "voltage"
  | "current";
export type MFDGaugeDatum = {
  value: number | undefined;
  displayValue?: number;
  commandValue?: number;
  commandDisplayValue?: number;
  commandStatus?: "unconfigured" | "waiting" | "invalid" | "stale";
  unit: string;
  min: number;
  max: number;
  tickCount?: number;
  status?: "unconfigured" | "waiting" | "invalid" | "stale";
};

export type MFDGaugeChoice =
  | "speed"
  | "drive"
  | "steer"
  | "temp"
  | "pressure"
  | "truePressure"
  | "voltage"
  | "current";
export const MFD_GAUGE_CHOICES: { value: MFDGaugeChoice; label: string }[] = [
  { value: "speed", label: "Speed" },
  { value: "drive", label: "Drive Angle" },
  { value: "steer", label: "Steer Angle" },
  { value: "temp", label: "Temperature" },
  { value: "pressure", label: "Pressure" },
  { value: "voltage", label: "Voltage" },
  { value: "current", label: "Current" },
];

export const MAX_MFD_TICKS = 40;
export function validMFDTickCount(
  value: unknown,
  key: Exclude<MFDGaugeKey, "gear">,
): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= (key === "cpuTemp" ? 0 : 2) &&
    value <= MAX_MFD_TICKS
  );
}

const gauges: { key: MFDGaugeKey; label: string }[] = [
  { key: "speed", label: "SPEED" },
  { key: "angle", label: "ANGLE" },
  { key: "temp", label: "TEMP" },
  { key: "pressure", label: "PRESSURE" },
  { key: "voltage", label: "VOLTAGE" },
  { key: "current", label: "CURRENT" },
];
const CENTER_X = 72;
const CENTER_Y = 74;
const RADIUS = 49;
const GAUGE_STROKE_WIDTH = 2;
const NEEDLE_RADIUS = RADIUS - GAUGE_STROKE_WIDTH;
const END_X = CENTER_X - RADIUS / Math.sqrt(2);
const ARC_END_ANGLE = Math.PI * 1.25 + 1 / RADIUS;
const READOUT_WIDTH = 59.5;
const READOUT_HEIGHT = 27;
const READOUT_CENTER_X = CENTER_X + READOUT_WIDTH / 2;
const READOUT_CENTER_Y = CENTER_Y - READOUT_HEIGHT / 2;
const VERTICAL_ENDPOINT_X = 33;
const VERTICAL_UNIT_X = 67;

function fittedText(
  text: string,
  size: number,
  width: number,
): {
  fontSize: number;
  textLength?: number;
  lengthAdjust?: "spacingAndGlyphs";
} {
  return text.length * size * 0.9 > width
    ? { fontSize: size, textLength: width, lengthAdjust: "spacingAndGlyphs" }
    : { fontSize: size };
}

function formatValue(value: number): string {
  if (Number.isInteger(value) && Math.abs(value) < 10000) {
    return String(value);
  }
  return Math.abs(value) >= 10000 || (value !== 0 && Math.abs(value) < 0.01)
    ? value.toExponential(2)
    : String(Number(value.toFixed(2)));
}

function formatReading(value: number, key: MFDGaugeKey, unit?: string): string {
  const decimals =
    key === "gear"
      ? 0
      : key === "angle"
        ? mfdAnglePrecision(value, unit ?? "deg")
        : key === "pressure"
          ? 2
          : 1;
  return Math.abs(value) < 1e21
    ? value.toFixed(decimals)
    : value.toLocaleString("en-US", {
        useGrouping: false,
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
}

function Gauge({
  datum,
  gaugeKey,
  label,
  fontSize,
  numberFontFamily,
  expanded = false,
  compactFocused = false,
  onToggle,
  onToggleTemperature,
  onToggleSpeed,
  onToggleAngle,
  onToggleGaugeMode,
  showCommand = false,
  onToggleCommand,
  showTruePressure = false,
  onTogglePressure,
}: {
  datum: MFDGaugeDatum;
  gaugeKey: MFDGaugeKey;
  label: string;
  fontSize: number;
  numberFontFamily: string;
  expanded?: boolean;
  compactFocused?: boolean;
  onToggle?: () => void;
  onToggleTemperature?: () => void;
  onToggleSpeed?: () => void;
  onToggleAngle?: () => void;
  onToggleGaugeMode?: (key: "angle" | "pressure") => void;
  showCommand?: boolean;
  onToggleCommand?: () => void;
  showTruePressure?: boolean;
  onTogglePressure?: () => void;
}): ReactElement {
  const { value, min, max, unit } = datum;
  const valid = value != undefined && Number.isFinite(value);
  const hasRange =
    Number.isFinite(min) && Number.isFinite(max) && Number.isFinite(max - min) && min < max;
  const aboveRange = valid && hasRange && value > max;
  const isAngle = gaugeKey === "angle";
  const angleWarning =
    isAngle && valid && hasRange && Math.abs(value) >= (unit === "rad" ? (75 * Math.PI) / 180 : 75);
  const warning = aboveRange || angleWarning;
  const status = !hasRange
    ? "INVALID RANGE"
    : valid
      ? value > max
        ? "ABOVE RANGE"
        : angleWarning
          ? "WARNING"
          : ""
      : datum.status === "invalid"
        ? "INVALID"
        : datum.status === "unconfigured"
          ? "NOT SET"
          : "NO DATA";
  const commandValid = datum.commandValue != undefined && Number.isFinite(datum.commandValue);
  const display =
    showCommand && isAngle
      ? !hasRange
        ? "INVALID RANGE"
        : commandValid
          ? formatReading(datum.commandDisplayValue ?? datum.commandValue!, gaugeKey, unit)
          : datum.commandStatus === "invalid"
            ? "INVALID"
            : datum.commandStatus === "unconfigured"
              ? "NOT SET"
              : "NO DATA"
      : valid && hasRange
        ? formatReading(datum.displayValue ?? value, gaugeKey, unit)
        : status;
  const ratio = valid && hasRange ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const angle = ratio * Math.PI * 1.25;
  const cx = CENTER_X;
  const cy = CENTER_Y;
  const radius = RADIUS;
  const x = cx + radius * Math.cos(angle);
  const y = cy + radius * Math.sin(angle);
  const end = END_X;
  const size = Number.isFinite(fontSize) ? Math.max(8, Math.min(18, fontSize)) : 14;
  const tickCount =
    gaugeKey !== "gear" && validMFDTickCount(datum.tickCount, gaugeKey) ? datum.tickCount : 6;
  const commandAngle =
    isAngle && hasRange && datum.commandValue != undefined && Number.isFinite(datum.commandValue)
      ? Math.max(0, Math.min(1, (datum.commandValue - min) / (max - min))) * Math.PI * 1.25
      : undefined;
  const commandX = commandAngle != undefined ? cx + radius * Math.cos(commandAngle) : undefined;
  const commandY = commandAngle != undefined ? cy + radius * Math.sin(commandAngle) : undefined;
  const accessible = `${label}: ${showCommand && isAngle ? "command " : showTruePressure ? "true pressure " : ""}${display}${unit ? ` ${unit}` : ""}${
    valid && hasRange && status ? `, ${status}` : ""
  }${!showCommand && commandAngle != undefined && datum.commandValue != undefined ? `, command ${formatReading(datum.commandValue, gaugeKey, unit)} ${unit}` : ""}, range ${isAngle && unit === "rad" ? formatValue(min) : min} to ${isAngle && unit === "rad" ? formatValue(max) : max}`;

  return (
    <div
      data-mfd-gauge
      aria-label={accessible}
      style={{
        minWidth: 0,
        minHeight: 0,
        position: "relative",
        transform: expanded ? undefined : "scale(1.1)",
      }}
    >
      <button
        type="button"
        aria-label={`${expanded ? "Restore" : "Expand"} ${accessible}`}
        title={expanded ? "Restore all gauges" : "Enlarge gauge"}
        onClick={onToggle}
        style={{
          minWidth: 0,
          minHeight: 0,
          width: "100%",
          height: "100%",
          padding: 4,
          overflow: "visible",
          border: 0,
          background: "transparent",
          color: "inherit",
          fontFamily: "inherit",
          cursor: expanded ? "zoom-out" : "zoom-in",
        }}
      >
        <svg
          viewBox={expanded && compactFocused ? "-28 0 200 150" : "0 0 144 150"}
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          style={{ display: "block", overflow: "visible" }}
        >
          {valid && hasRange && (isAngle ? value !== 0 : ratio > 0) && (
            <path
              d={
                isAngle
                  ? `M ${cx} ${cy} L ${cx} ${cy + radius} A ${radius} ${radius} 0 0 ${value > 0 ? 1 : 0} ${x} ${y} Z`
                  : `M ${cx} ${cy} L ${cx + radius} ${cy} A ${radius} ${radius} 0 ${angle > Math.PI ? 1 : 0} 1 ${x} ${y} Z`
              }
              fill={warning ? "#ffbf00" : "#6d7376"}
            />
          )}
          {showCommand &&
            valid &&
            hasRange &&
            commandAngle != undefined &&
            commandX != undefined &&
            commandY != undefined &&
            angle !== commandAngle && (
              <path
                data-mfd-command-difference
                d={`M ${cx} ${cy} L ${x} ${y} A ${radius} ${radius} 0 ${Math.abs(commandAngle - angle) > Math.PI ? 1 : 0} ${commandAngle > angle ? 1 : 0} ${commandX} ${commandY} Z`}
                fill="#c000c0"
              />
            )}
          <path
            d={`M ${cx + radius} ${cy} A ${radius} ${radius} 0 1 1 ${cx + radius * Math.cos(ARC_END_ANGLE)} ${cy + radius * Math.sin(ARC_END_ANGLE)}`}
            fill="none"
            stroke="#eaf5f6"
            strokeWidth={GAUGE_STROKE_WIDTH}
            data-mfd-ring
          />
          {hasRange &&
            Array.from({ length: tickCount }, (_, index) => {
              const tickAngle = (index / (tickCount - 1)) * Math.PI * 1.25;
              const inner = radius - (index === 0 || index === tickCount - 1 ? 7 : 5);
              return (
                <line
                  key={index}
                  x1={cx + inner * Math.cos(tickAngle)}
                  y1={cy + inner * Math.sin(tickAngle)}
                  x2={cx + (radius - 1) * Math.cos(tickAngle)}
                  y2={cy + (radius - 1) * Math.sin(tickAngle)}
                  stroke="#eaf5f6"
                  strokeWidth={GAUGE_STROKE_WIDTH}
                />
              );
            })}
          <text x="72" y="19" fill="#78d1d6" textAnchor="middle" data-mfd-title fontSize={size}>
            {label}
          </text>
          <path
            d={`M ${cx} ${cy} V ${cy - READOUT_HEIGHT + 4} Q ${cx} ${cy - READOUT_HEIGHT} ${cx + 4} ${cy - READOUT_HEIGHT} H ${cx + READOUT_WIDTH - 4} Q ${cx + READOUT_WIDTH} ${cy - READOUT_HEIGHT} ${cx + READOUT_WIDTH} ${cy - READOUT_HEIGHT + 4} V ${cy - 4} Q ${cx + READOUT_WIDTH} ${cy} ${cx + READOUT_WIDTH - 4} ${cy} Z`}
            data-mfd-box
            fill="#151a1c"
            stroke="#fff"
            strokeWidth={GAUGE_STROKE_WIDTH}
          />
          {unit && (
            <text
              x={cx + READOUT_WIDTH - 2}
              y={cy - READOUT_HEIGHT - 6}
              textAnchor="end"
              fill={MEASUREMENT_SECONDARY_COLOR}
              data-mfd-unit
              {...fittedText(unit, 13.5, READOUT_WIDTH - 4)}
            >
              {unit}
            </text>
          )}
          {showCommand && isAngle && (
            <text
              x={cx + 2}
              y={cy - READOUT_HEIGHT - 2}
              fill="#ff00ff"
              fontSize="7"
              data-mfd-command-label
            >
              CMD
            </text>
          )}
          {showTruePressure && (
            <text
              x={cx + 2}
              y={cy - READOUT_HEIGHT - 2}
              fill="#00ffff"
              fontSize="7"
              data-mfd-true-label
            >
              TRUE
            </text>
          )}
          <text
            x={READOUT_CENTER_X}
            y={READOUT_CENTER_Y}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={showCommand && isAngle ? "#ff00ff" : warning ? "#ffbf00" : "#fff"}
            fontFamily={
              (showCommand && isAngle ? commandValid : valid) && hasRange
                ? numberFontFamily
                : undefined
            }
            fontSize={Number.isFinite(fontSize) ? Math.min(26, Math.max(12, fontSize)) : 14}
            data-mfd-readout
            data-mfd-numeric={
              (showCommand && isAngle ? commandValid : valid) && hasRange ? "true" : "false"
            }
          >
            {display}
          </text>
          {hasRange && isAngle && (
            <text
              x="72"
              y="142"
              textAnchor="middle"
              fill="#eaf5f6"
              fontSize="13.5"
              fontFamily={numberFontFamily}
              data-mfd-zero
            >
              0
            </text>
          )}
          {hasRange && (
            <>
              <text
                x={cx + radius + 5}
                y={cy + 15}
                fill="#eaf5f6"
                textAnchor="start"
                fontSize="13.5"
                fontFamily={numberFontFamily}
                data-mfd-endpoint="min"
              >
                {formatValue(min)}
              </text>
              <text
                x={end - 7}
                y={cy - radius / Math.sqrt(2) - 1}
                fill="#eaf5f6"
                textAnchor="end"
                fontSize="13.5"
                fontFamily={numberFontFamily}
                data-mfd-endpoint="max"
              >
                {formatValue(max)}
              </text>
            </>
          )}
          {showCommand && commandAngle != undefined && (
            <line
              data-mfd-command-needle
              x1={cx}
              y1={cy}
              x2={cx + NEEDLE_RADIUS * Math.cos(commandAngle)}
              y2={cy + NEEDLE_RADIUS * Math.sin(commandAngle)}
              stroke="#ff00ff"
              strokeWidth={GAUGE_STROKE_WIDTH}
              strokeLinecap="round"
            />
          )}
          {valid && hasRange && (
            <line
              data-mfd-needle
              x1={cx}
              y1={cy}
              x2={cx + NEEDLE_RADIUS * Math.cos(angle)}
              y2={cy + NEEDLE_RADIUS * Math.sin(angle)}
              stroke="#ffffff"
              strokeWidth={GAUGE_STROKE_WIDTH}
              strokeLinecap="round"
            />
          )}
          {hasRange && (valid || (showCommand && commandAngle != undefined)) && (
            <circle cx={cx} cy={cy} r={GAUGE_STROKE_WIDTH / 2} fill="#ffffff" />
          )}
        </svg>
      </button>
      {isAngle && (
        <button
          type="button"
          data-mfd-control="box"
          aria-label={`${label} readout: ${showCommand ? "command" : "measured"}. Switch to ${showCommand ? "measured" : "command"} value`}
          title={`Show ${showCommand ? "measured" : "command"} value`}
          onClick={onToggleCommand}
          style={{
            position: "absolute",
            padding: 0,
            border: 0,
            background: "transparent",
            cursor: "pointer",
            zIndex: 1,
          }}
        />
      )}
      {gaugeKey === "pressure" && onTogglePressure && (
        <button
          type="button"
          data-mfd-control="box"
          aria-label={`PRESSURE readout: ${showTruePressure ? "true" : "measured"}. Switch to ${showTruePressure ? "measured" : "true"} pressure`}
          title={`Show ${showTruePressure ? "measured" : "true"} pressure`}
          onClick={onTogglePressure}
          style={{
            position: "absolute",
            padding: 0,
            border: 0,
            background: "transparent",
            cursor: "pointer",
            zIndex: 1,
          }}
        />
      )}
      {gaugeKey === "temp" && unit && onToggleTemperature && (
        <button
          type="button"
          data-mfd-temperature-toggle
          data-mfd-control="unit"
          aria-label={`TEMP units ${unit}. Switch temperature units`}
          title="Switch all MFD temperature units"
          onClick={onToggleTemperature}
          style={{
            position: "absolute",
            padding: 0,
            border: 0,
            background: "transparent",
            cursor: "pointer",
            zIndex: 1,
          }}
        />
      )}
      {gaugeKey === "speed" && unit && onToggleSpeed && (
        <button
          type="button"
          data-mfd-control="unit"
          aria-label={`SPEED units ${unit}. Switch speed units`}
          title="Switch speed units"
          onClick={onToggleSpeed}
          style={{
            position: "absolute",
            padding: 0,
            border: 0,
            background: "transparent",
            cursor: "pointer",
            zIndex: 1,
          }}
        />
      )}
      {isAngle && unit && onToggleAngle && (
        <button
          type="button"
          data-mfd-control="unit"
          aria-label={`${label} units ${unit}. Switch angle units`}
          title="Switch all MFD angle units"
          onClick={onToggleAngle}
          style={{
            position: "absolute",
            padding: 0,
            border: 0,
            background: "transparent",
            cursor: "pointer",
            zIndex: 1,
          }}
        />
      )}
      {gaugeKey === "angle" && onToggleGaugeMode && (
        <button
          type="button"
          data-mfd-control="title"
          aria-label={`${label}. Switch ${gaugeKey} mode`}
          title={`Switch ${gaugeKey} mode`}
          onClick={() => {
            onToggleGaugeMode(gaugeKey);
          }}
          style={{
            position: "absolute",
            padding: 0,
            border: 0,
            background: "transparent",
            cursor: "pointer",
            zIndex: 1,
          }}
        />
      )}
    </div>
  );
}

function VerticalGauge({
  datum,
  gaugeKey,
  label,
  fontSize,
  numberFontFamily,
  expanded = false,
  onToggle,
  onToggleTemperature,
}: {
  datum: MFDGaugeDatum;
  gaugeKey: "cpuTemp" | "gear";
  label: string;
  fontSize: number;
  numberFontFamily: string;
  expanded?: boolean;
  onToggle?: () => void;
  onToggleTemperature?: () => void;
}): ReactElement {
  const { value, min, max, unit } = datum;
  const valid = value != undefined && Number.isFinite(value);
  const hasRange =
    Number.isFinite(min) && Number.isFinite(max) && Number.isFinite(max - min) && min < max;
  const aboveRange = valid && hasRange && value > max;
  const status = !hasRange
    ? "INVALID RANGE"
    : valid
      ? aboveRange
        ? "ABOVE RANGE"
        : ""
      : datum.status === "invalid"
        ? "INVALID"
        : datum.status === "unconfigured"
          ? "NOT SET"
          : "NO DATA";
  const display = valid && hasRange ? formatReading(datum.displayValue ?? value, gaugeKey) : status;
  const ratio = valid && hasRange ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const top = 40 + (1 - ratio) * 120;
  const tickCount = validMFDTickCount(datum.tickCount, "cpuTemp") ? datum.tickCount : 4;
  return (
    <div
      data-mfd-gauge
      aria-label={`${label}: ${display}${unit ? ` ${unit}` : ""}${valid && hasRange && status ? `, ${status}` : ""}, range ${min} to ${max}`}
      style={{
        minWidth: 0,
        minHeight: 0,
        position: "relative",
        transform: expanded ? undefined : "scale(1.1)",
      }}
    >
      <button
        type="button"
        aria-label={`${expanded ? "Restore" : "Expand"} ${label}: ${display}${unit ? ` ${unit}` : ""}${valid && hasRange && status ? `, ${status}` : ""}, range ${min} to ${max}`}
        title={expanded ? "Restore all gauges" : "Enlarge gauge"}
        onClick={onToggle}
        style={{
          minWidth: 0,
          minHeight: 0,
          width: "100%",
          height: "100%",
          padding: 0,
          border: 0,
          background: "transparent",
          color: "inherit",
          fontFamily: "inherit",
          cursor: expanded ? "zoom-out" : "zoom-in",
        }}
      >
        <svg
          viewBox="0 0 100 200"
          width="100%"
          height="100%"
          aria-hidden="true"
          style={{ pointerEvents: "none", overflow: "visible" }}
        >
          <g style={{ pointerEvents: "visiblePainted" }}>
            <text
              x="50"
              y="15"
              textAnchor="middle"
              fill="#78d1d6"
              data-mfd-vertical-title
              fontSize={Math.max(8, Math.min(14, fontSize * 0.55))}
            >
              {label}
            </text>
            <rect x="37.5" y="40" width="25" height="120" fill="#151a1c" />
            {valid && hasRange && (
              <>
                <rect
                  x="37.5"
                  y={top}
                  width="25"
                  height={160 - top}
                  fill={aboveRange ? "#ffbf00" : "#6d7376"}
                />
                {value > min && (
                  <path
                    d={`M66.5 ${top} l10 -5 v10 Z`}
                    fill={aboveRange ? "#ffbf00" : "#fff"}
                    data-mfd-vertical-marker
                  />
                )}
              </>
            )}
            <rect
              x="37.5"
              y="40"
              width="25"
              height="120"
              fill="none"
              stroke="#eaf5f6"
              strokeWidth="2"
              data-mfd-vertical-stroke
              data-mfd-vertical-bar
            />
            {hasRange && (
              <>
                {(gaugeKey === "gear"
                  ? Array.from({ length: 8 }, (_, index) => index + 1)
                      .filter((gear) => gear > min && gear < max)
                      .map((gear) => 40 + ((max - gear) / (max - min)) * 120)
                  : Array.from(
                      { length: tickCount },
                      (_, index) => 40 + ((index + 1) / (tickCount + 1)) * 120,
                    )
                ).map((tickY) => (
                  <line
                    key={tickY}
                    x1="37.5"
                    x2="41.5"
                    y1={tickY}
                    y2={tickY}
                    stroke="#eaf5f6"
                    strokeWidth="2"
                    data-mfd-vertical-stroke
                    data-mfd-vertical-tick
                  />
                ))}
                <text
                  x={VERTICAL_ENDPOINT_X}
                  y="44"
                  textAnchor="end"
                  fill="#eaf5f6"
                  fontFamily={numberFontFamily}
                  data-mfd-vertical-endpoint
                  fontSize="9"
                >
                  {formatValue(max)}
                </text>
                <text
                  x={VERTICAL_ENDPOINT_X}
                  y="159"
                  textAnchor="end"
                  fill="#eaf5f6"
                  fontFamily={numberFontFamily}
                  data-mfd-vertical-endpoint
                  fontSize="9"
                >
                  {formatValue(min)}
                </text>
              </>
            )}
            {unit && (
              <text
                x={VERTICAL_UNIT_X}
                y="159"
                textAnchor="start"
                fill={MEASUREMENT_SECONDARY_COLOR}
                fontSize="11"
                data-mfd-vertical-unit
              >
                {unit}
              </text>
            )}
            <rect
              x="16"
              y="160"
              width="68"
              height="20"
              data-mfd-vertical-box
              rx="3"
              fill="#151a1c"
              stroke="#fff"
              strokeWidth="2"
              data-mfd-vertical-stroke
            />
            <text
              x="50"
              y="170"
              textAnchor="middle"
              dominantBaseline="middle"
              fill={aboveRange ? "#ffbf00" : "#fff"}
              fontFamily={valid && hasRange ? numberFontFamily : undefined}
              fontSize="9"
              data-mfd-vertical-readout
              data-mfd-numeric={valid && hasRange ? "true" : "false"}
            >
              {display}
            </text>
          </g>
        </svg>
      </button>
      {gaugeKey === "cpuTemp" && unit && onToggleTemperature && (
        <button
          type="button"
          data-mfd-temperature-toggle
          data-mfd-control="vertical-unit"
          aria-label={`CPU TEMP units ${unit}. Switch temperature units`}
          title="Switch all MFD temperature units"
          onClick={onToggleTemperature}
          style={{
            position: "absolute",
            padding: 0,
            border: 0,
            background: "transparent",
            cursor: "pointer",
            pointerEvents: "auto",
            zIndex: 1,
          }}
        />
      )}
    </div>
  );
}

export function MFDVerticalGauges({
  values,
  fontFamily,
  fontSize,
  numberFontFamily,
  focused,
  sideLayout = false,
  onToggle,
  onToggleTemperature,
}: {
  values: Record<MFDGaugeKey, MFDGaugeDatum>;
  fontFamily: string;
  fontSize: number;
  numberFontFamily: string;
  focused?: MFDGaugeKey;
  sideLayout?: boolean;
  onToggle?: (key: MFDGaugeKey) => void;
  onToggleTemperature?: () => void;
}): ReactElement {
  return (
    <div
      role="group"
      aria-label="CPU temperature and gear vertical gauges"
      style={{
        flex: "1 1 0",
        minWidth: 0,
        minHeight: 0,
        display: "grid",
        gridTemplateColumns: focused || sideLayout ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))",
        gridTemplateRows: sideLayout ? "repeat(2, minmax(0, 1fr))" : undefined,
        gap: 8,
        padding: "0 8px 8px",
        pointerEvents: "none",
        fontFamily,
      }}
    >
      {(!focused || focused === "cpuTemp") && (
        <VerticalGauge
          datum={values.cpuTemp}
          gaugeKey="cpuTemp"
          label="CPU TEMP"
          fontSize={fontSize}
          numberFontFamily={numberFontFamily}
          expanded={focused === "cpuTemp"}
          onToggle={() => onToggle?.("cpuTemp")}
          onToggleTemperature={onToggleTemperature}
        />
      )}
      {(!focused || focused === "gear") && (
        <VerticalGauge
          datum={values.gear}
          gaugeKey="gear"
          label="GEAR"
          fontSize={fontSize}
          numberFontFamily={numberFontFamily}
          expanded={focused === "gear"}
          onToggle={() => onToggle?.("gear")}
        />
      )}
    </div>
  );
}

function GaugeGrid({
  children,
  fontFamily,
  fontSize,
  numberFontFamily,
  readoutSignature,
  focused,
  referenceOnly = false,
  sideLayout = false,
}: {
  children: ReactNode;
  fontFamily: string;
  fontSize: number;
  numberFontFamily: string;
  readoutSignature: string;
  focused?: MFDGaugeKey | number;
  referenceOnly?: boolean;
  sideLayout?: boolean;
}): ReactElement {
  const grid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const container = grid.current;
    if (!container) {
      return;
    }
    const fit = (): void => {
      if (container.clientWidth === 0 || container.clientHeight === 0) {
        return;
      }
      const section = container.parentElement;
      const vertical = section?.querySelector<HTMLElement>(
        '[aria-label="CPU temperature and gear vertical gauges"]',
      );
      container.style.transform = "";
      if (vertical) {
        vertical.style.transform = "";
      }
      const positionGaugeControls = (): void => {
        section?.querySelectorAll<HTMLButtonElement>("[data-mfd-control]").forEach((button) => {
          const wrapper = button.parentElement;
          const text = wrapper?.querySelector<SVGElement>(
            button.dataset.mfdControl === "title"
              ? "[data-mfd-title]"
              : button.dataset.mfdControl === "box"
                ? "[data-mfd-box]"
                : button.dataset.mfdControl === "vertical-unit"
                  ? "[data-mfd-vertical-unit]"
                  : "[data-mfd-unit]",
          );
          if (!wrapper || !text || wrapper.offsetWidth === 0 || wrapper.offsetHeight === 0) {
            return;
          }
          const wrapperBounds = wrapper.getBoundingClientRect();
          const textBounds = text.getBoundingClientRect();
          const scaleX = wrapperBounds.width / wrapper.offsetWidth;
          const scaleY = wrapperBounds.height / wrapper.offsetHeight;
          if (scaleX <= 0 || scaleY <= 0) {
            return;
          }
          const width = Math.max(textBounds.width, 14) / scaleX;
          const height = Math.max(textBounds.height, 14) / scaleY;
          button.style.left = `${(textBounds.left + textBounds.width / 2 - wrapperBounds.left) / scaleX - width / 2}px`;
          button.style.top = `${(textBounds.top + textBounds.height / 2 - wrapperBounds.top) / scaleY - height / 2}px`;
          button.style.width = `${width}px`;
          button.style.height = `${height}px`;
        });
      };
      for (const text of container.querySelectorAll<SVGTextElement>("[data-mfd-unit]")) {
        const right = CENTER_X + READOUT_WIDTH - 2;
        text.setAttribute("x", String(right));
        const bounds = text.getBBox();
        text.setAttribute("x", String(right + right - (bounds.x + bounds.width)));
      }
      for (const text of container.querySelectorAll<SVGTextElement>(
        "[data-mfd-command-label], [data-mfd-true-label]",
      )) {
        const bottom = CENTER_Y - READOUT_HEIGHT - 2;
        text.setAttribute("y", String(bottom));
        const bounds = text.getBBox();
        text.setAttribute("y", String(bottom + bottom - (bounds.y + bounds.height)));
      }
      const circularSvgs = container.querySelectorAll<SVGSVGElement>("svg");
      const readouts = [...container.querySelectorAll<SVGTextElement>("[data-mfd-readout]")];
      const titles = [...container.querySelectorAll<SVGTextElement>("[data-mfd-title]")];
      const titleSize = Number.isFinite(fontSize) ? Math.max(8, Math.min(18, fontSize)) : 14;
      let titleScale = 1;
      for (const text of titles) {
        text.style.fontSize = `${titleSize}px`;
        const bounds = text.getBBox();
        if (bounds.width > 0) {
          titleScale = Math.min(titleScale, 140 / bounds.width);
        }
      }
      titles.forEach((text) => {
        text.style.fontSize = `${titleSize * titleScale}px`;
      });
      const size = Number.isFinite(fontSize) ? Math.max(12, Math.min(26, fontSize)) : 14;
      const fitReadouts = (texts: SVGTextElement[], initialSize = size): void => {
        let fittedSize = initialSize;
        for (let attempt = 0; attempt < 6; attempt++) {
          let scale = 1;
          for (const text of texts) {
            text.style.fontSize = `${fittedSize}px`;
            const bounds = text.getBBox();
            if (bounds.width > 0 && bounds.height > 0) {
              scale = Math.min(
                scale,
                (READOUT_WIDTH - 4) / bounds.width,
                (READOUT_HEIGHT - 4) / bounds.height,
              );
            }
          }
          if (scale >= 1) {
            break;
          }
          fittedSize *= scale * 0.98;
        }
        for (const text of texts) {
          text.style.fontSize = `${fittedSize}px`;
          text.setAttribute("x", String(READOUT_CENTER_X));
          text.setAttribute("y", String(READOUT_CENTER_Y));
          const bounds = text.getBBox();
          text.setAttribute(
            "x",
            String(READOUT_CENTER_X + READOUT_CENTER_X - (bounds.x + bounds.width / 2)),
          );
          text.setAttribute(
            "y",
            String(READOUT_CENTER_Y + READOUT_CENTER_Y - (bounds.y + bounds.height / 2)),
          );
        }
      };
      const numericReadouts = readouts.filter((text) => text.dataset.mfdNumeric === "true");
      fitReadouts(numericReadouts);
      readouts
        .filter((text) => text.dataset.mfdNumeric !== "true")
        .forEach((text) => {
          fitReadouts([text]);
        });
      const sectionScale = section
        ? section.getBoundingClientRect().width / section.offsetWidth
        : 0;
      const gaugeBounds = (
        svg: SVGSVGElement,
      ): { left: number; right: number; top: number; bottom: number } | undefined => {
        const matrix = svg.getScreenCTM();
        if (!matrix) {
          return undefined;
        }
        const bar = svg.querySelector<SVGRectElement>("[data-mfd-vertical-bar]");
        const box = svg.querySelector<SVGRectElement>("[data-mfd-vertical-box]");
        const rects = bar && box ? [bar.getBBox(), box.getBBox()] : [];
        const left =
          rects.length > 0 ? Math.min(...rects.map((rect) => rect.x)) : CENTER_X - RADIUS;
        const right =
          rects.length > 0
            ? Math.max(...rects.map((rect) => rect.x + rect.width))
            : CENTER_X + RADIUS;
        const top = rects.length > 0 ? Math.min(...rects.map((rect) => rect.y)) : CENTER_Y - RADIUS;
        const bottom =
          rects.length > 0
            ? Math.max(...rects.map((rect) => rect.y + rect.height))
            : CENTER_Y + RADIUS;
        const points = [
          new DOMPoint(left, top).matrixTransform(matrix),
          new DOMPoint(right, top).matrixTransform(matrix),
          new DOMPoint(left, bottom).matrixTransform(matrix),
          new DOMPoint(right, bottom).matrixTransform(matrix),
        ];
        return {
          left: Math.min(...points.map((point) => point.x)),
          right: Math.max(...points.map((point) => point.x)),
          top: Math.min(...points.map((point) => point.y)),
          bottom: Math.max(...points.map((point) => point.y)),
        };
      };
      const centerArtwork = (svg: SVGSVGElement | null, group: HTMLElement): void => {
        if (!section || !svg || section.offsetHeight <= 0) {
          return;
        }
        const bounds = gaugeBounds(svg);
        const sectionBounds = section.getBoundingClientRect();
        const scaleY = sectionBounds.height / section.offsetHeight;
        const scaleX = sectionBounds.width / section.offsetWidth;
        if (!bounds || scaleX <= 0 || scaleY <= 0) {
          return;
        }
        const title = svg.querySelector<SVGTextElement>(
          "[data-mfd-vertical-title], [data-mfd-title]",
        );
        const zero = svg.querySelector<SVGTextElement>("[data-mfd-zero]");
        const top = title ? title.getBoundingClientRect().top : bounds.top;
        const bottom = zero
          ? Math.max(bounds.bottom, zero.getBoundingClientRect().bottom)
          : bounds.bottom;
        group.style.transform = `translate(${(sectionBounds.left + sectionBounds.right - bounds.left - bounds.right) / (2 * scaleX)}px, ${(sectionBounds.top + sectionBounds.bottom - top - bottom) / (2 * scaleY)}px)`;
      };
      if (!vertical) {
        if (focused != undefined && !referenceOnly) {
          centerArtwork(circularSvgs[0] ?? null, container);
        }
        positionGaugeControls();
        return;
      }
      const reference = {
        title: container.querySelector<SVGTextElement>("[data-mfd-title]"),
        unit: container.querySelector<SVGTextElement>("[data-mfd-unit]"),
        endpoint: container.querySelector<SVGTextElement>("[data-mfd-endpoint]"),
        readout: readouts.find((text) => text.dataset.mfdNumeric === "true") ?? readouts[0],
        box: container.querySelector<SVGElement>("[data-mfd-box]"),
      };
      const verticalSvgs = vertical.querySelectorAll<SVGSVGElement>("svg");
      const resizeSideGauge = (svg: SVGSVGElement, index: number): void => {
        const group = svg.closest<HTMLElement>("[data-mfd-gauge]");
        const round = circularSvgs[index * 3];
        const ring = round?.querySelector<SVGPathElement>("[data-mfd-ring]");
        const sourceMatrix = round?.getScreenCTM();
        if (!group || !ring || !sourceMatrix) {
          return;
        }
        group.style.transform = "scale(1.1)";
        const targetMatrix = svg.getScreenCTM();
        if (!targetMatrix) {
          return;
        }
        const maxBaseline =
          sourceMatrix.d * (CENTER_Y - RADIUS / Math.sqrt(2) - 1) + sourceMatrix.f;
        const fittedScale = (ring.getBoundingClientRect().bottom - maxBaseline) / (160 - 44);
        const currentScale = Math.hypot(targetMatrix.a, targetMatrix.b);
        if (currentScale > 0 && fittedScale > 0) {
          group.style.transform = `scale(${(1.1 * fittedScale) / currentScale})`;
        }
      };
      verticalSvgs.forEach((svg, index) => {
        const group = svg.closest<HTMLElement>("[data-mfd-gauge]");
        const source = circularSvgs[index]?.getScreenCTM();
        if (!group || !source || !Number.isFinite(sectionScale) || sectionScale <= 0) {
          return;
        }
        const scale = referenceOnly ? 1 : 1.1;
        group.style.transform = `scale(${scale})`;
        if (sideLayout) {
          resizeSideGauge(svg, index);
          return;
        }
        const target = svg.getScreenCTM();
        if (!target) {
          return;
        }
        const sourceX = source.a * CENTER_X + source.c * CENTER_Y + source.e;
        const targetX = target.a * 50 + target.c * 100 + target.e;
        group.style.transform = `translateX(${(sourceX - targetX) / sectionScale}px) scale(${scale})`;
      });
      const setMatchingFont = (
        text: SVGTextElement,
        source: SVGTextElement | undefined | null,
      ): boolean => {
        const sourceMatrix = source?.ownerSVGElement?.getScreenCTM();
        const targetMatrix = text.ownerSVGElement?.getScreenCTM();
        if (!source || !sourceMatrix || !targetMatrix) {
          return false;
        }
        const targetScale = Math.hypot(targetMatrix.a, targetMatrix.b);
        const sourceScale = Math.hypot(sourceMatrix.a, sourceMatrix.b);
        if (targetScale <= 0 || sourceScale <= 0) {
          return false;
        }
        text.style.fontSize = `${(parseFloat(getComputedStyle(source).fontSize) * sourceScale) / targetScale}px`;
        return true;
      };
      const fitCentered = (
        text: SVGTextElement,
        source: SVGTextElement | undefined | null,
        centerY: number,
        width: number,
        height: number,
      ): void => {
        text.removeAttribute("transform");
        text.removeAttribute("textLength");
        text.removeAttribute("lengthAdjust");
        if (!setMatchingFont(text, source)) {
          return;
        }
        const bounds = text.getBBox();
        if (bounds.width <= 0 || bounds.height <= 0) {
          return;
        }
        const scale = Math.min(1, width / bounds.width, height / bounds.height);
        text.setAttribute(
          "transform",
          `translate(50 ${centerY}) scale(${scale}) translate(${-bounds.x - bounds.width / 2} ${-bounds.y - bounds.height / 2})`,
        );
      };
      const verticalTitles = [
        ...vertical.querySelectorAll<SVGTextElement>("[data-mfd-vertical-title]"),
      ];
      for (let attempt = 0; attempt < 6; attempt++) {
        let verticalTitleScale = 1;
        for (const text of verticalTitles) {
          text.removeAttribute("transform");
          if (setMatchingFont(text, reference.title)) {
            const bounds = text.getBBox();
            if (bounds.width > 0 && bounds.height > 0) {
              verticalTitleScale = Math.min(
                verticalTitleScale,
                96 / bounds.width,
                19 / bounds.height,
              );
            }
          }
        }
        if (verticalTitleScale >= 1) {
          break;
        }
        titles.forEach((text) => {
          text.style.fontSize = `${parseFloat(text.style.fontSize) * verticalTitleScale * 0.98}px`;
        });
        if (sideLayout) {
          verticalSvgs.forEach(resizeSideGauge);
        }
      }
      for (const text of verticalTitles) {
        fitCentered(text, reference.title, 21, 96, 19);
      }
      for (const text of vertical.querySelectorAll<SVGTextElement>("[data-mfd-vertical-unit]")) {
        text.removeAttribute("transform");
        text.removeAttribute("textLength");
        text.removeAttribute("lengthAdjust");
        text.setAttribute("x", String(VERTICAL_UNIT_X));
        text.setAttribute("y", "159");
        if (!setMatchingFont(text, reference.unit)) {
          continue;
        }
        let bounds = text.getBBox();
        if (bounds.width > 33) {
          text.setAttribute("lengthAdjust", "spacingAndGlyphs");
          text.setAttribute(
            "textLength",
            String(text.getComputedTextLength() * (33 / bounds.width)),
          );
          bounds = text.getBBox();
        }
        text.setAttribute("x", String(VERTICAL_UNIT_X + VERTICAL_UNIT_X - bounds.x));
        text.setAttribute("y", String(159 + 159 - (bounds.y + bounds.height)));
      }
      verticalSvgs.forEach((svg) => {
        const marker = svg.querySelector<SVGPathElement>("[data-mfd-vertical-marker]");
        const unit = svg.querySelector<SVGTextElement>("[data-mfd-vertical-unit]");
        if (!marker) {
          return;
        }
        marker.style.display = "";
        if (unit) {
          const markerBounds = marker.getBBox();
          const unitBounds = unit.getBBox();
          if (
            markerBounds.x < unitBounds.x + unitBounds.width &&
            markerBounds.x + markerBounds.width > unitBounds.x &&
            markerBounds.y < unitBounds.y + unitBounds.height &&
            markerBounds.y + markerBounds.height > unitBounds.y
          ) {
            marker.style.display = "none";
          }
        }
      });
      const verticalReadouts = [
        ...vertical.querySelectorAll<SVGTextElement>("[data-mfd-vertical-readout]"),
      ];
      const fitVerticalReadout = (text: SVGTextElement): void => {
        const box = text.ownerSVGElement?.querySelector<SVGRectElement>("[data-mfd-vertical-box]");
        const sourceMatrix = reference.box?.ownerSVGElement?.getScreenCTM();
        const targetMatrix = text.ownerSVGElement?.getScreenCTM();
        if (!box || !sourceMatrix || !targetMatrix) {
          return;
        }
        const ratio =
          Math.hypot(sourceMatrix.a, sourceMatrix.b) / Math.hypot(targetMatrix.a, targetMatrix.b);
        if (!Number.isFinite(ratio) || ratio <= 0) {
          return;
        }
        const width = Math.min(96, READOUT_WIDTH * ratio);
        const height = Math.min(38, READOUT_HEIGHT * ratio);
        box.setAttribute("x", String(50 - width / 2));
        box.setAttribute("y", "160");
        box.setAttribute("width", String(width));
        box.setAttribute("height", String(height));
        box.setAttribute("rx", String(4 * ratio));
        text.ownerSVGElement
          ?.querySelectorAll<SVGElement>("[data-mfd-vertical-stroke]")
          .forEach((element) => {
            element.setAttribute("stroke-width", String(2 * ratio));
          });
        text.ownerSVGElement
          ?.querySelectorAll<SVGLineElement>("[data-mfd-vertical-tick]")
          .forEach((tick) => {
            tick.setAttribute("x2", String(Math.min(62.5, 37.5 + 4 * ratio)));
          });
        fitCentered(
          text,
          reference.readout,
          160 + height / 2,
          Math.max(0, width - 4 * ratio),
          Math.max(0, height - 4 * ratio),
        );
      };
      verticalReadouts.forEach(fitVerticalReadout);
      if (numericReadouts.length > 0 && reference.readout) {
        const source = reference.readout;
        const matrix = source.getScreenCTM();
        const sourceSize = matrix
          ? parseFloat(getComputedStyle(source).fontSize) * Math.hypot(matrix.a, matrix.b)
          : 0;
        let scale = 1;
        for (const text of verticalReadouts) {
          if (text.dataset.mfdNumeric !== "true") {
            continue;
          }
          const targetMatrix = text.getScreenCTM();
          if (targetMatrix && sourceSize > 0) {
            const targetSize =
              parseFloat(getComputedStyle(text).fontSize) *
              Math.hypot(targetMatrix.a, targetMatrix.b);
            scale = Math.min(scale, targetSize / sourceSize);
          }
        }
        if (scale < 0.999) {
          fitReadouts(numericReadouts, parseFloat(getComputedStyle(source).fontSize) * scale);
          verticalReadouts.forEach(fitVerticalReadout);
        }
      }
      for (const text of vertical.querySelectorAll<SVGTextElement>(
        "[data-mfd-vertical-endpoint]",
      )) {
        const minimum = text.getAttribute("y") === "159" || text.dataset.mfdMinimum === "true";
        if (minimum) {
          text.dataset.mfdMinimum = "true";
          text.setAttribute("y", "159");
        }
        text.setAttribute("x", String(VERTICAL_ENDPOINT_X));
        text.removeAttribute("textLength");
        text.removeAttribute("lengthAdjust");
        if (!setMatchingFont(text, reference.endpoint)) {
          continue;
        }
        const horizontal = text.getBBox();
        text.setAttribute(
          "x",
          String(VERTICAL_ENDPOINT_X + VERTICAL_ENDPOINT_X - (horizontal.x + horizontal.width)),
        );
        if (minimum) {
          const fitted = text.getBBox();
          text.setAttribute("y", String(159 + 159 - (fitted.y + fitted.height)));
        }
      }
      if (focused == undefined && section && !sideLayout) {
        const sectionBounds = section.getBoundingClientRect();
        const scaleY = section.offsetHeight > 0 ? sectionBounds.height / section.offsetHeight : 0;
        const rings = [...container.querySelectorAll<SVGPathElement>("[data-mfd-ring]")];
        const roundTitles = [...container.querySelectorAll<SVGTextElement>("[data-mfd-title]")];
        const barTitles = [
          ...vertical.querySelectorAll<SVGTextElement>("[data-mfd-vertical-title]"),
        ];
        let verticalOffset = 0;
        if (
          scaleY > 0 &&
          rings.length === 6 &&
          roundTitles.length === 6 &&
          barTitles.length === 2
        ) {
          const shifts = barTitles.map((title, index) => {
            const roundGap =
              roundTitles[index + 2]!.getBoundingClientRect().top -
              rings[index]!.getBoundingClientRect().bottom;
            const barGap =
              title.getBoundingClientRect().top - rings[index + 4]!.getBoundingClientRect().bottom;
            return (roundGap - barGap) / scaleY;
          });
          verticalOffset = (shifts[0]! + shifts[1]!) / 2;
          vertical.style.transform = `translateY(${verticalOffset}px)`;
        }
        const topTitles = [...container.querySelectorAll<SVGTextElement>("[data-mfd-title]")].slice(
          0,
          2,
        );
        const boxes = [...vertical.querySelectorAll<SVGRectElement>("[data-mfd-vertical-box]")];
        if (scaleY > 0 && topTitles.length > 0 && boxes.length > 0) {
          const top = Math.min(...topTitles.map((title) => title.getBoundingClientRect().top));
          const bottom = Math.max(...boxes.map((box) => box.getBoundingClientRect().bottom));
          const offset = (sectionBounds.top + sectionBounds.bottom - top - bottom) / (2 * scaleY);
          container.style.transform = `translateY(${offset}px)`;
          vertical.style.transform = `translateY(${offset + verticalOffset}px)`;
        }
      } else if (focused == undefined && section && sideLayout) {
        const scaleY = section.getBoundingClientRect().height / section.offsetHeight;
        verticalSvgs.forEach((svg, index) => {
          const group = svg.closest<HTMLElement>("[data-mfd-gauge]");
          const roundMatrix = circularSvgs[index * 3]?.getScreenCTM();
          const barMatrix = svg.getScreenCTM();
          if (group && roundMatrix && barMatrix && scaleY > 0) {
            const roundBaseline =
              roundMatrix.d * (CENTER_Y - RADIUS / Math.sqrt(2) - 1) + roundMatrix.f;
            const barBaseline = barMatrix.d * 44 + barMatrix.f;
            const offset = (roundBaseline - barBaseline) / scaleY;
            group.style.transform = `translateY(${offset}px) ${group.style.transform}`;
          }
        });
        verticalTitles.forEach((title, index) => {
          const roundTitle = titles[index * 3];
          const matrix = title.ownerSVGElement?.getScreenCTM();
          if (roundTitle && matrix && matrix.d > 0) {
            const offset =
              (roundTitle.getBoundingClientRect().top - title.getBoundingClientRect().top) /
              matrix.d;
            title.setAttribute(
              "transform",
              `translate(0 ${offset}) ${title.getAttribute("transform") ?? ""}`,
            );
          }
        });
        if (sectionScale > 0) {
          verticalSvgs.forEach((svg, index) => {
            const group = svg.closest<HTMLElement>("[data-mfd-gauge]");
            const rounds = [...circularSvgs].slice(index * 3, index * 3 + 3).map(gaugeBounds);
            const bar = gaugeBounds(svg);
            const [first, second, third] = rounds;
            if (group && first && second && third && bar) {
              const gap = (second.left - first.right + (third.left - second.right)) / 2;
              const offset = (third.right + gap - bar.left) / sectionScale;
              group.style.transform = `translateX(${offset}px) ${group.style.transform}`;
            }
          });
        }
        const bounds = section.getBoundingClientRect();
        const boxes = [...vertical.querySelectorAll<SVGRectElement>("[data-mfd-vertical-box]")];
        if (scaleY > 0 && boxes.length > 0 && titles.length > 0) {
          const overflow = Math.max(
            0,
            Math.max(...boxes.map((box) => box.getBoundingClientRect().bottom)) - bounds.bottom,
          );
          const topSpace = Math.max(
            0,
            Math.min(...titles.map((title) => title.getBoundingClientRect().top)) - bounds.top,
          );
          const shift = Math.min(overflow, topSpace) / scaleY;
          const artwork = [...circularSvgs, ...verticalSvgs]
            .map(gaugeBounds)
            .filter((box): box is NonNullable<typeof box> => box != undefined);
          const horizontal =
            artwork.length > 0 && sectionScale > 0
              ? (bounds.left +
                  bounds.right -
                  Math.min(...artwork.map((box) => box.left)) -
                  Math.max(...artwork.map((box) => box.right))) /
                (2 * sectionScale)
              : 0;
          container.style.transform = `translate(${horizontal}px, ${-shift}px)`;
          vertical.style.transform = `translate(${horizontal}px, ${-shift}px)`;
        }
      } else if (referenceOnly) {
        centerArtwork(verticalSvgs[0] ?? null, vertical);
      }
      positionGaugeControls();
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    if (container.parentElement) {
      observer.observe(container.parentElement);
    }
    return () => {
      observer.disconnect();
    };
  }, [
    fontFamily,
    numberFontFamily,
    fontSize,
    readoutSignature,
    focused,
    referenceOnly,
    sideLayout,
  ]);

  return (
    <div
      ref={grid}
      role="group"
      aria-label="Multifunction display gauges"
      aria-hidden={referenceOnly ? true : undefined}
      style={{
        width: sideLayout ? "75%" : "100%",
        height: focused != undefined || sideLayout ? "100%" : "auto",
        maxHeight: focused != undefined || sideLayout ? "100%" : "60%",
        flex: focused != undefined || sideLayout ? "3 1 0" : "0 1 auto",
        aspectRatio: focused != undefined || sideLayout ? undefined : "2 / 3",
        position: referenceOnly ? "absolute" : undefined,
        inset: referenceOnly ? 0 : undefined,
        visibility: referenceOnly ? "hidden" : undefined,
        pointerEvents: referenceOnly ? "none" : undefined,
        minWidth: 0,
        minHeight: 0,
        boxSizing: "border-box",
        padding: 4,
        gap: 4,
        display: "grid",
        gridTemplateColumns:
          focused != undefined ? "minmax(0, 1fr)" : `repeat(${sideLayout ? 3 : 2}, minmax(0, 1fr))`,
        gridTemplateRows:
          focused != undefined ? "minmax(0, 1fr)" : `repeat(${sideLayout ? 2 : 3}, minmax(0, 1fr))`,
        fontFamily,
      }}
    >
      {children}
    </div>
  );
}

export function MFDGauges({
  values,
  fontFamily,
  numberFontFamily,
  fontSize,
  focused,
  referenceOnly = false,
  sideLayout = false,
  compactFocused = false,
  onToggle,
  onToggleTemperature,
  onToggleSpeed,
  onToggleAngle,
  angleMode = "steer",
  pressureMode = "pressure",
  onToggleGaugeMode,
  slots,
  slotValues,
}: {
  values: Record<MFDGaugeKey, MFDGaugeDatum>;
  fontFamily: string;
  numberFontFamily: string;
  fontSize: number;
  focused?: MFDGaugeKey | number;
  referenceOnly?: boolean;
  sideLayout?: boolean;
  compactFocused?: boolean;
  onToggle?: (key: MFDGaugeKey | number) => void;
  onToggleTemperature?: () => void;
  onToggleSpeed?: () => void;
  onToggleAngle?: () => void;
  angleMode?: "drive" | "steer";
  pressureMode?: "pressure" | "true";
  onToggleGaugeMode?: (key: "angle" | "pressure", slot?: number) => void;
  slots?: MFDGaugeChoice[];
  slotValues?: Record<MFDGaugeChoice, MFDGaugeDatum>;
}): ReactElement {
  const [commandSlots, setCommandSlots] = useState<number[]>([]);
  const displayedGauges = slots
    ? slots.map((choice) => ({
        key:
          choice === "drive" || choice === "steer"
            ? ("angle" as const)
            : choice === "truePressure"
              ? ("pressure" as const)
              : choice,
        label:
          choice === "drive"
            ? "DRIVE θ"
            : choice === "steer"
              ? "STEER φ"
              : choice === "truePressure"
                ? "PRESSURE"
                : MFD_GAUGE_CHOICES.find((item) => item.value === choice)!
                    .label.toUpperCase()
                    .replace("TEMPERATURE", "TEMP"),
        choice,
      }))
    : gauges.map((gauge) => ({ ...gauge, choice: undefined }));
  const readoutSignature = JSON.stringify([
    angleMode,
    pressureMode,
    commandSlots,
    slots,
    slots?.map((choice) => {
      const datum = slotValues?.[choice];
      if (!datum) {
        return undefined;
      }
      const key =
        choice === "drive" || choice === "steer"
          ? "angle"
          : choice === "truePressure"
            ? "pressure"
            : choice;
      return [
        datum.value != undefined
          ? formatReading(datum.displayValue ?? datum.value, key, datum.unit)
          : datum.status,
        datum.commandValue != undefined
          ? formatReading(datum.commandDisplayValue ?? datum.commandValue, key, datum.unit)
          : datum.commandStatus,
        datum.unit,
        datum.min,
        datum.max,
        datum.tickCount,
      ];
    }),
    ...[...gauges.map(({ key }) => key), ...(["cpuTemp", "gear"] as const)].map((key) => {
      const { value, status, unit } = values[key];
      return [
        value != undefined && Number.isFinite(value)
          ? formatReading(values[key].displayValue ?? value, key, unit)
          : status,
        unit,
        values[key].min,
        values[key].max,
        values[key].tickCount,
      ];
    }),
  ]);
  return (
    <GaugeGrid
      fontFamily={fontFamily}
      numberFontFamily={numberFontFamily}
      fontSize={fontSize}
      readoutSignature={readoutSignature}
      focused={focused}
      referenceOnly={referenceOnly}
      sideLayout={sideLayout}
    >
      {displayedGauges
        .map(({ key, label, choice }, index) => ({ key, label, choice, index }))
        .filter(
          ({ key, index }) =>
            focused == undefined ||
            (typeof focused === "number" ? index === focused : key === focused),
        )
        .map(({ key, label, choice, index }) => (
          <Gauge
            key={index}
            gaugeKey={key}
            datum={choice && slotValues ? slotValues[choice] : values[key]}
            label={
              choice
                ? label
                : key === "angle"
                  ? angleMode === "drive"
                    ? "DRIVE θ"
                    : "STEER φ"
                  : label
            }
            fontSize={fontSize}
            numberFontFamily={numberFontFamily}
            expanded={focused != undefined && !referenceOnly}
            compactFocused={compactFocused}
            onToggle={() => onToggle?.(slots ? index : key)}
            onToggleTemperature={onToggleTemperature}
            onToggleSpeed={onToggleSpeed}
            onToggleAngle={onToggleAngle}
            onToggleGaugeMode={(mode) => onToggleGaugeMode?.(mode, slots ? index : undefined)}
            showTruePressure={
              key === "pressure" && (choice ? choice === "truePressure" : pressureMode === "true")
            }
            onTogglePressure={
              onToggleGaugeMode
                ? () => {
                    onToggleGaugeMode("pressure", slots ? index : undefined);
                  }
                : undefined
            }
            showCommand={commandSlots.includes(index)}
            onToggleCommand={() => {
              setCommandSlots((current) =>
                current.includes(index)
                  ? current.filter((item) => item !== index)
                  : [...current, index],
              );
            }}
          />
        ))}
    </GaugeGrid>
  );
}
