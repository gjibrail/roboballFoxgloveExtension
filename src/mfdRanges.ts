import type { MFDGaugeKey } from "./MFDGauges";

export type MFDGaugeRange = { min: number; max: number };
export type MFDRangeKey = Exclude<MFDGaugeKey, "angle">;
export type MFDGaugeRanges = Record<MFDRangeKey, MFDGaugeRange>;

export const defaultMFDRanges: MFDGaugeRanges = {
  cpuTemp: { min: 20, max: 110 },
  gear: { min: 0, max: 9 },
  temp: { min: -20, max: 50 },
  speed: { min: 0, max: 30 },
  pressure: { min: 0, max: 7 },
  voltage: { min: 0, max: 72 },
  current: { min: 0, max: 50 },
};

export function savedMFDRanges(saved: unknown): MFDGaugeRanges {
  const ranges =
    typeof saved === "object" && saved != undefined ? (saved as Record<string, unknown>) : {};
  const resolve = (key: MFDRangeKey): MFDGaugeRange => {
    const candidate = ranges[key];
    const range =
      typeof candidate === "object" && candidate != undefined
        ? (candidate as Record<string, unknown>)
        : {};
    const fallback = defaultMFDRanges[key];
    return {
      min: typeof range.min === "number" && Number.isFinite(range.min) ? range.min : fallback.min,
      max: typeof range.max === "number" && Number.isFinite(range.max) ? range.max : fallback.max,
    };
  };
  return {
    cpuTemp: resolve("cpuTemp"),
    gear: resolve("gear"),
    temp: resolve("temp"),
    speed: resolve("speed"),
    pressure: resolve("pressure"),
    voltage: resolve("voltage"),
    current: resolve("current"),
  };
}

export function mfdRangeError(range: MFDGaugeRange): string | undefined {
  return Number.isFinite(range.min) &&
    Number.isFinite(range.max) &&
    Number.isFinite(range.max - range.min) &&
    range.min < range.max
    ? undefined
    : "Minimum must be less than maximum and the range must be finite.";
}

export function mfdRoundedRange(range: MFDGaugeRange, maxStep: number): MFDGaugeRange {
  const span = range.max - range.min;
  if (mfdRangeError(range) || !Number.isFinite(maxStep) || maxStep <= 0) {
    return range;
  }
  const desired = Math.min(maxStep, span / 2);
  const magnitude = 10 ** Math.floor(Math.log10(desired));
  const factor = desired / magnitude;
  const step = (factor >= 5 ? 5 : factor >= 2 ? 2 : 1) * magnitude;
  if (!Number.isFinite(step) || step <= 0) {
    return range;
  }
  const quotient = (value: number): number => {
    const scaled = value / step;
    const nearest = Math.round(scaled);
    return Math.abs(scaled - nearest) <= Number.EPSILON * 4 * Math.max(1, Math.abs(scaled))
      ? nearest
      : scaled;
  };
  const min = Number((Math.floor(quotient(range.min)) * step).toPrecision(15));
  const max = Number((Math.ceil(quotient(range.max)) * step).toPrecision(15));
  return Number.isFinite(min) && Number.isFinite(max) && min < max ? { min, max } : range;
}
