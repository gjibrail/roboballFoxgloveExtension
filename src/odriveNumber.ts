function digitCount(value: string): number {
  return value.replace(/\D/g, "").length;
}

function compactMantissa(value: string): string {
  return value.includes(".") ? value.replace(/0+$/, "").replace(/\.$/, "") : value;
}

export const MEASUREMENT_SECONDARY_COLOR = "#a8c3c6";

export function measurementBaseFontSize(panelFontSize: number): number {
  return Math.max(12, panelFontSize * 0.6);
}

export function panelSubtitleFontSize(panelFontSize: number): number {
  return Math.round(panelFontSize * 0.45);
}

export function panelFeedbackFontSize(panelFontSize: number): number {
  return Math.max(11, Math.min(16, panelFontSize * 0.55));
}

export type VelocityUnit = "rps" | "rpm";
export type PositionUnit = "rev" | "rad" | "deg";
export type TemperatureUnit = "\u00b0C" | "\u00b0F";

export function measurementUnitConversion(unit: string | undefined): {
  scale: number;
  offset: number;
} {
  switch (unit) {
    case "rpm":
      return { scale: 60, offset: 0 };
    case "rad":
      return { scale: 2 * Math.PI, offset: 0 };
    case "deg":
      return { scale: 360, offset: 0 };
    case "\u00b0F":
      return { scale: 1.8, offset: 32 };
    case undefined:
    default:
      return { scale: 1, offset: 0 };
  }
}

function scientificNumber(value: number, format: "compact" | "fixed" = "compact"): string {
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  const exponentDigits = String(Math.abs(exponent)).length;
  const significantDigits = Math.max(1, 4 - exponentDigits);
  let [mantissa, rawExponent] = value.toExponential(significantDigits - 1).split("e");
  let normalizedExponent = Number(rawExponent);
  if (format === "fixed" && String(Math.abs(normalizedExponent)).length > exponentDigits) {
    [mantissa, rawExponent] = value
      .toExponential(Math.max(0, 3 - String(Math.abs(normalizedExponent)).length))
      .split("e");
    normalizedExponent = Number(rawExponent);
  }
  return `${format === "fixed" ? mantissa! : compactMantissa(mantissa!)}e${normalizedExponent >= 0 ? "+" : ""}${normalizedExponent}`;
}

export function formatStatusNumber(value: unknown, fixedDecimalPlaces?: 1 | 2): string {
  if (value == undefined) {
    return "--";
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "INVALID";
  }
  if (value === 0) {
    return fixedDecimalPlaces == undefined ? "0" : value.toFixed(fixedDecimalPlaces);
  }

  const magnitude = Math.abs(value);
  if (magnitude < 0.001 || magnitude >= 10000) {
    return scientificNumber(value, fixedDecimalPlaces == undefined ? "compact" : "fixed");
  }

  const integerDigits = magnitude >= 1 ? Math.floor(magnitude).toString().length : 1;
  const decimalPlaces = fixedDecimalPlaces ?? (magnitude >= 1 ? Math.max(0, 4 - integerDigits) : 3);
  const rounded = value.toFixed(decimalPlaces);
  if (digitCount(rounded) > 4 || Number(rounded) === 0) {
    return scientificNumber(value, fixedDecimalPlaces == undefined ? "compact" : "fixed");
  }
  return fixedDecimalPlaces == undefined ? compactMantissa(rounded) : rounded;
}

export function formatVelocityNumber(value: unknown, unit: VelocityUnit): string {
  if (unit === "rpm") {
    return formatIntegerNumber(value);
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return formatStatusNumber(value);
  }
  const rounded = Number(value.toFixed(2));
  return formatStatusNumber(rounded === 0 ? 0 : value, 2);
}

function formatIntegerNumber(value: unknown): string {
  return formatStatusNumber(
    typeof value === "number" && Number.isFinite(value) ? Number(value.toFixed(0)) : value,
  );
}

export function formatMeasurementNumber(
  value: unknown,
  unit: string | undefined,
  fixedDecimalPlaces?: 1 | 2,
): string {
  switch (unit) {
    case "rps":
    case "rpm":
      return formatVelocityNumber(value, unit);
    case "deg":
      return formatIntegerNumber(value);
    case "rev":
    case "rad":
      return formatStatusNumber(value, 2);
    case "\u00b0C":
    case "\u00b0F":
      return formatStatusNumber(value, 1);
    case undefined:
    default:
      return formatStatusNumber(value, fixedDecimalPlaces);
  }
}
