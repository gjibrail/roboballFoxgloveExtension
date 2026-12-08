function readMFDValue(message: unknown, fields: readonly string[]): unknown {
  let value = message;
  for (const field of fields) {
    const match = /^([^[\]]+)((?:\[\d+\])*)$/.exec(field);
    const parts = match
      ? [match[1]!, ...[...match[2]!.matchAll(/\[(\d+)\]/g)].map((item) => item[1]!)]
      : [field];
    for (const part of parts) {
      if (typeof value !== "object" || value == undefined || !(part in value)) {
        return undefined;
      }
      value = (value as Record<string, unknown>)[part];
    }
  }
  if (fields.length === 0 && typeof value === "object" && value != undefined && "data" in value) {
    value = (value as Record<string, unknown>).data;
  }
  return value;
}

export function readMFDNumber(message: unknown, fields: readonly string[]): number | undefined {
  const value = readMFDValue(message, fields);
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function readMFDGaugeNumber(
  message: unknown,
  fields: readonly string[],
  kind: "integer" | "numeric",
): number | undefined {
  const raw = readMFDValue(message, fields);
  if (kind === "integer" && typeof raw === "bigint") {
    const converted = Number(raw);
    return Number.isSafeInteger(converted) ? converted : undefined;
  }
  return typeof raw === "number" &&
    Number.isFinite(raw) &&
    (kind === "numeric" || Number.isSafeInteger(raw))
    ? raw
    : undefined;
}

export function mfdTemperature(value: number, unit: "C" | "F"): number {
  return unit === "F" ? (value * 9) / 5 + 32 : value;
}

export function mfdTruePressure(pressurePsi: number, temperatureC: number): number | undefined {
  const atmospherePsi = 14.6959487755134;
  const absolutePressure = pressurePsi + atmospherePsi;
  const absoluteTemperature = temperatureC + 273.15;
  if (
    !Number.isFinite(absolutePressure) ||
    !Number.isFinite(absoluteTemperature) ||
    absolutePressure < 0 ||
    absoluteTemperature <= 0
  ) {
    return undefined;
  }
  const normalized = absolutePressure * (293.15 / absoluteTemperature) - atmospherePsi;
  return Number.isFinite(normalized) ? normalized : undefined;
}

export function mfdSpeed(valueMph: number, unit: "mph" | "m/s"): number {
  return unit === "m/s" ? valueMph * 0.44704 : valueMph;
}

export function mfdLinearSpeedMph(metersPerSecond: number): number {
  return Math.abs(metersPerSecond) / 0.44704;
}

export function mfdStableReadout(
  value: number,
  previous: number | undefined,
  decimals: number,
): number {
  const step = 10 ** -decimals;
  if (previous != undefined && Math.abs(value - previous) < step * 0.75) {
    return previous;
  }
  return Number(value.toFixed(decimals));
}

export function mfdAnglePrecision(value: number, unit: string): number {
  const decimals = unit === "rad" ? 2 : 1;
  return Math.abs(Number(value.toFixed(decimals))) >= 100 ? 0 : decimals;
}

export function mfdStableAngleReadout(
  value: number,
  previous: number | undefined,
  unit: string,
): number {
  const decimals = mfdAnglePrecision(value, unit);
  if (previous != undefined && mfdAnglePrecision(previous, unit) !== decimals) {
    const step = unit === "rad" ? 0.01 : 0.1;
    if (
      Math.abs(previous) === 100 &&
      Math.sign(previous) === Math.sign(value) &&
      Math.abs(value) >= 100 - step
    ) {
      return previous;
    }
    return mfdStableReadout(value, undefined, decimals);
  }
  return mfdStableReadout(value, previous, decimals);
}
