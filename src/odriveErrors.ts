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

export type FaultRow = {
  faultKey: string;
  label: string;
  value: string;
  field?: string;
  unit?: string;
  fullWidth?: boolean;
  alert?: boolean;
  caution?: boolean;
  suberror?: boolean;
  latchable?: boolean;
  description?: string;
};

export type FaultHistory = {
  source: string;
  rows: FaultRow[];
  lastDisarm?: number;
  nextDetailId: number;
  detailRequest?: { id: number; reason: number; complete: boolean };
};

export function newFaultHistory(source: string): FaultHistory {
  return { source, rows: [], nextDetailId: 0 };
}

export function observeFaultStatus(
  history: FaultHistory,
  activeErrors: unknown,
  disarmReason: unknown,
): FaultHistory {
  let { rows, lastDisarm, nextDetailId, detailRequest } = history;
  if (isErrorMask(activeErrors) && activeErrors !== 0) {
    rows = mergeLatchedFaultRows(
      rows,
      describeODriveErrors(activeErrors).map((error) => ({
        faultKey: `odrive:${error}`,
        label: "",
        value: error,
        fullWidth: true,
        alert: true,
      })),
    );
  }
  if (isErrorMask(disarmReason) && disarmReason !== lastDisarm) {
    if (detailRequest && !detailRequest.complete) {
      rows = mergeLatchedFaultRows(rows, [
        {
          faultKey: "disarm-detail:MISSING ESTIMATE",
          label: "",
          value: "LAST DISARM DETAIL UNAVAILABLE",
          description: "The last disarm changed before its detail could be read.",
          fullWidth: true,
          suberror: true,
        },
      ]);
    }
    lastDisarm = disarmReason;
    detailRequest = undefined;
    if (disarmReason !== 0) {
      rows = mergeLatchedFaultRows(
        rows,
        describeODriveErrors(disarmReason).map((error) => ({
          faultKey: `disarm:${error}`,
          label: "",
          value: `LAST DISARM: ${error}`,
          description: "Reported last disarm; not necessarily an active fault.",
          fullWidth: true,
          alert: true,
        })),
      );
      if (hasMissingEstimate(disarmReason)) {
        nextDetailId += 1;
        detailRequest = { id: nextDetailId, reason: disarmReason, complete: false };
        rows = mergeLatchedFaultRows(rows, [
          {
            faultKey: "disarm-detail:MISSING ESTIMATE",
            label: "",
            value: "LAST DISARM DETAIL: WAITING",
            description: "Waiting for the historical disarm detail.",
            fullWidth: true,
            suberror: true,
          },
        ]);
      }
    }
  }
  if (
    rows === history.rows &&
    lastDisarm === history.lastDisarm &&
    nextDetailId === history.nextDetailId &&
    detailRequest === history.detailRequest
  ) {
    return history;
  }
  return { ...history, rows, lastDisarm, nextDetailId, detailRequest };
}

export function clearFaultHistory(history: FaultHistory, activeRows: FaultRow[]): FaultHistory {
  return { ...history, rows: activeRows, detailRequest: undefined };
}

export function updateHistoricalDetail(
  history: FaultHistory,
  id: number,
  detail: { message: string; description: string; complete: boolean },
): FaultHistory {
  if (history.detailRequest?.id !== id) {
    return history;
  }
  return {
    ...history,
    rows: mergeLatchedFaultRows(history.rows, [
      {
        faultKey: "disarm-detail:MISSING ESTIMATE",
        label: "",
        value: `LAST DISARM DETAIL: ${detail.message}`,
        description: `${detail.description}. Historical last disarm detail; it may not explain the current error.`,
        fullWidth: true,
        suberror: true,
      },
    ]),
    detailRequest: { ...history.detailRequest, complete: detail.complete },
  };
}

export function mergeLatchedFaultRows<T extends { faultKey: string }>(
  history: readonly T[],
  active: readonly T[],
): T[] {
  const rows = [...history];
  const indices = new Map(rows.map((row, index) => [row.faultKey, index]));
  for (const row of active) {
    const index = indices.get(row.faultKey);
    if (index == undefined) {
      indices.set(row.faultKey, rows.length);
      rows.push(row);
    } else {
      rows[index] = row;
    }
  }
  return rows;
}

export function latchableFaultRows<T extends { latchable?: boolean }>(rows: readonly T[]): T[] {
  return rows.filter((row) => row.latchable !== false);
}

export function orderFaultRowsBySeverity<
  T extends { alert?: boolean; caution?: boolean; suberror?: boolean },
>(rows: readonly T[]): T[] {
  const priority = (row: T): number =>
    row.alert === true ? 0 : row.caution === true || row.suberror === true ? 2 : 1;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) => {
      const difference = priority(left.row) - priority(right.row);
      return difference === 0 ? left.index - right.index : difference;
    })
    .map(({ row }) => row);
}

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
