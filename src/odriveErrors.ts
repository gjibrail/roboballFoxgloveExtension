export const odriveErrors = [
  { value: 1, label: "INITIALIZING" },
  { value: 2, label: "SYSTEM LEVEL" },
  { value: 4, label: "TIMING ERROR" },
  { value: 8, label: "MISSING ESTIMATE" },
  { value: 16, label: "BAD CONFIG" },
  { value: 32, label: "DRV FAULT" },
  { value: 64, label: "MISSING INPUT" },
  { value: 256, label: "DC BUS OVER VOLTAGE" },
  { value: 512, label: "DC BUS UNDER VOLTAGE" },
  { value: 1024, label: "DC BUS OVER CURRENT" },
  { value: 2048, label: "DC BUS OVER REGEN CURRENT" },
  { value: 4096, label: "CURRENT LIMIT VIOLATION" },
  { value: 8192, label: "MOTOR OVER TEMP" },
  { value: 16384, label: "INVERTER OVER TEMP" },
  { value: 32768, label: "VELOCITY LIMIT VIOLATION" },
  { value: 65536, label: "POSITION LIMIT VIOLATION" },
  { value: 131072, label: "REQUESTED CURRENT TOO HIGH" },
  { value: 16777216, label: "WATCHDOG TIMER EXPIRED" },
  { value: 33554432, label: "ESTOP REQUESTED" },
  { value: 67108864, label: "SPINOUT DETECTED" },
  { value: 134217728, label: "BRAKE RESISTOR DISARMED" },
  { value: 268435456, label: "THERMISTOR DISCONNECTED" },
  { value: 1073741824, label: "CALIBRATION ERROR" },
];

export const odriveErrorOptions = [{ value: 0, label: "NONE" }, ...odriveErrors];

export const detailedDisarmOptions = [
  { value: 0, label: "NO DETAIL", shortLabel: "NO DETAIL" },
  { value: 1, label: "MISSING CURRENT MEASUREMENT FOR FOC", shortLabel: "NO CURR MEAS / FOC" },
  {
    value: 2,
    label: "MISSING CURRENT MEASUREMENT FOR SENSORLESS",
    shortLabel: "NO CURR MEAS SENSORLESS",
  },
  { value: 3, label: "MISSING PHASE FOR CURRENT CONTROL", shortLabel: "NO PHASE / CURR CTRL" },
  { value: 4, label: "MISSING PHASE VELOCITY FOR WLFF", shortLabel: "NO PHASE VEL / WLFF" },
  { value: 5, label: "MISSING PHASE VELOCITY FOR EMFFF", shortLabel: "NO PHASE VEL / EMFFF" },
  { value: 6, label: "MISSING PHASE VELOCITY FOR FW", shortLabel: "NO PHASE VEL / FW" },
  {
    value: 7,
    label: "MISSING ENCODER RAW FOR HARMONIC CALIBRATION",
    shortLabel: "NO ENC RAW / HARM CAL",
  },
  {
    value: 8,
    label: "MISSING VELOCITY ESTIMATE FOR HARD VELOCITY LIMIT (UNUSED)",
    shortLabel: "VEL EST/HARD LIM UNUSED",
  },
  { value: 9, label: "MISSING VELOCITY ESTIMATE FOR CONTROLLER", shortLabel: "NO VEL EST / CTRL" },
  {
    value: 10,
    label: "MISSING VELOCITY ESTIMATE FOR SOFT VELOCITY LIMIT (UNUSED)",
    shortLabel: "VEL EST/SOFT LIM UNUSED",
  },
  {
    value: 11,
    label: "MISSING POSITION ESTIMATE FOR POSITION CONTROL",
    shortLabel: "NO POS EST / POS CTRL",
  },
  {
    value: 12,
    label: "MISSING POSITION ESTIMATE FOR ANTICOGGING TORQUE",
    shortLabel: "NO POS EST / ANTICOG TRQ",
  },
  {
    value: 13,
    label: "MISSING ESTIMATE FOR ANTICOGGING CALIBRATION",
    shortLabel: "NO EST / ANTICOG CAL",
  },
  { value: 14, label: "MISSING ROTOR FLUX FOR ACIM", shortLabel: "NO ROTOR FLUX / ACIM" },
  {
    value: 15,
    label: "CURRENT SENSE DC CALIBRATION OUT OF RANGE",
    shortLabel: "DC CURR CAL OUT OF RANGE",
  },
  { value: 16, label: "CURRENT SENSE SATURATION", shortLabel: "CURR SENSE SATURATION" },
  {
    value: 17,
    label: "CURRENT SENSE DC CALIBRATION IN PROGRESS",
    shortLabel: "CURR SENSE DC CAL IN PROG",
  },
  { value: 18, label: "OPAMP UNAVAILABLE", shortLabel: "OPAMP UNAVAILABLE" },
  { value: 19, label: "LOCKIN SPIN VELOCITY TOO HIGH", shortLabel: "LOCKIN SPIN VEL TOO HIGH" },
];

function isErrorMask(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}

export function hasMissingEstimate(value: unknown): boolean {
  return isErrorMask(value) && Math.floor(value / 8) % 2 === 1;
}

export function describeDetailedDisarm(value: unknown, format: "full" | "short" = "full"): string {
  if (!isErrorMask(value)) {
    return "INVALID";
  }
  const option = detailedDisarmOptions.find((item) => item.value === value);
  return option ? (format === "short" ? option.shortLabel : option.label) : `UNKNOWN (${value})`;
}

export function odriveBannerState(
  axisState: unknown,
  errors: unknown,
): "idle" | "closedLoop" | "error" | "unknown" {
  if (!isErrorMask(errors)) {
    return "unknown";
  }
  if (errors !== 0) {
    return "error";
  }
  if (axisState === 1) {
    return "idle";
  }
  if (axisState === 8) {
    return "closedLoop";
  }
  return "unknown";
}

export function describeODriveErrors(value: unknown): string[] {
  if (value == undefined) {
    return ["--"];
  }
  if (!isErrorMask(value)) {
    return ["INVALID"];
  }
  if (value === 0) {
    return ["NONE"];
  }

  let remaining = value;
  const descriptions: string[] = [];
  for (const error of odriveErrors) {
    if (Math.floor(remaining / error.value) % 2 === 1) {
      descriptions.push(error.label);
      remaining -= error.value;
    }
  }
  if (remaining !== 0) {
    descriptions.push(`UNKNOWN: 0x${remaining.toString(16).toUpperCase()}`);
  }
  return descriptions;
}
