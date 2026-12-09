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
