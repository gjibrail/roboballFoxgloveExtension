function digitCount(value: string): number {
  return value.replace(/\D/g, "").length;
}

function compactMantissa(value: string): string {
  return value.includes(".") ? value.replace(/0+$/, "").replace(/\.$/, "") : value;
}

function scientificNumber(value: number): string {
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  const exponentDigits = String(Math.abs(exponent)).length;
  const significantDigits = Math.max(1, 4 - exponentDigits);
  const [mantissa, rawExponent] = value.toExponential(significantDigits - 1).split("e");
  const normalizedExponent = Number(rawExponent);
  return `${compactMantissa(mantissa!)}e${normalizedExponent >= 0 ? "+" : ""}${normalizedExponent}`;
}

export function formatStatusNumber(value: unknown): string {
  if (value == undefined) {
    return "--";
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "INVALID";
  }
  if (value === 0) {
    return "0";
  }

  const magnitude = Math.abs(value);
  if (magnitude < 0.001 || magnitude >= 10000) {
    return scientificNumber(value);
  }

  const integerDigits = magnitude >= 1 ? Math.floor(magnitude).toString().length : 1;
  const decimalPlaces = magnitude >= 1 ? Math.max(0, 4 - integerDigits) : 3;
  const rounded = value.toFixed(decimalPlaces);
  if (digitCount(rounded) > 4 || Number(rounded) === 0) {
    return scientificNumber(value);
  }
  return compactMantissa(rounded);
}
