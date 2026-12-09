export function liveNumberPrecision(value: number): 0 | 1 | 2 {
  const magnitude = Math.abs(value);
  const decimals = magnitude < 10 ? 2 : magnitude < 100 ? 1 : 0;
  const rounded = Math.abs(Number(value.toFixed(decimals)));
  return rounded >= 100 ? 0 : rounded >= 10 ? 1 : 2;
}

export function formatLiveNumber(value: unknown): string {
  if (value == undefined) {
    return "--";
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "INVALID";
  }
  const magnitude = Math.abs(value);
  if (magnitude !== 0 && magnitude < 0.01) {
    return "UND";
  }
  if (magnitude >= 999.5) {
    return "OVR";
  }
  return value.toFixed(liveNumberPrecision(value));
}
