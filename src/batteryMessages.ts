export type CellReading = number | undefined;
export type BatteryTelemetry = {
  status: string;
  soc: number | undefined;
  packVoltage: number | undefined;
  packCurrent: number | undefined;
  bmsTemp: number | undefined;
  timeRemaining?: number;
  maxCellVoltage?: number;
  minCellVoltage?: number;
  packTemp1?: number | "disconnected";
  packTemp2?: number | "disconnected";
  invalidFields?: string[];
};
export type BatteryDiagnostics = {
  cells: CellReading[];
  detectedCells?: number;
  lifetime?: number;
  balancingRequested?: number;
  balancingActive?: number;
  maxDischargeCurrent?: number;
  maxChargeCurrent?: number;
  maxVoltageDifference?: number;
  lastEvent?: string;
  invalidFields?: string[];
};

function fieldsOf(message: unknown): Record<string, unknown> | undefined {
  return typeof message === "object" && message != undefined
    ? (message as Record<string, unknown>)
    : undefined;
}
function fieldNumber(
  fields: Record<string, unknown>,
  name: string,
  invalid: string[],
  maximum?: number,
): number | undefined {
  const value = fields[name];
  if (value == undefined) {
    return undefined;
  }
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    (maximum != undefined && (!Number.isInteger(value) || value < 0 || value > maximum))
  ) {
    invalid.push(name);
    return undefined;
  }
  return value;
}

export function parseBatteryTelemetry(message: unknown): BatteryTelemetry | undefined {
  const fields = fieldsOf(message);
  if (!fields) {
    return undefined;
  }
  const invalid: string[] = [];
  if (fields.status != undefined && typeof fields.status !== "string") {
    invalid.push("status");
  }
  const number = (name: string): number | undefined => fieldNumber(fields, name, invalid);
  const sensor = (name: string): number | "disconnected" | undefined =>
    typeof fields[name] === "number" && Number.isNaN(fields[name]) ? "disconnected" : number(name);
  return {
    status: typeof fields.status === "string" ? fields.status : "Unknown",
    soc: number("soc"),
    packVoltage: number("pack_voltage"),
    packCurrent: number("pack_current"),
    bmsTemp: number("bms_temp"),
    timeRemaining: fieldNumber(fields, "time_remaining", invalid, 0xffffffff),
    maxCellVoltage: number("max_cell_voltage"),
    minCellVoltage: number("min_cell_voltage"),
    packTemp1: sensor("pack_temp1"),
    packTemp2: sensor("pack_temp2"),
    invalidFields: invalid,
  };
}

export function parseBatteryDiagnostics(message: unknown): BatteryDiagnostics | undefined {
  const fields = fieldsOf(message);
  if (!fields) {
    return undefined;
  }
  const value = fields.cell_voltages;
  let cells: unknown[];
  if (Array.isArray(value)) {
    cells = value;
  } else if (
    value instanceof Float32Array ||
    value instanceof Float64Array ||
    value instanceof Int8Array ||
    value instanceof Uint8Array ||
    value instanceof Uint8ClampedArray ||
    value instanceof Int16Array ||
    value instanceof Uint16Array ||
    value instanceof Int32Array ||
    value instanceof Uint32Array
  ) {
    cells = Array.from(value);
  } else {
    return undefined;
  }
  const invalid: string[] = [];
  const number = (name: string): number | undefined => fieldNumber(fields, name, invalid);
  const word = (name: string): number | undefined => fieldNumber(fields, name, invalid, 65535);
  return {
    cells: Array.from({ length: 16 }, (_, index) => {
      const cell = cells[index];
      return typeof cell === "number" && Number.isFinite(cell) && cell > 0 ? cell : undefined;
    }),
    detectedCells: fieldNumber(fields, "detected_cells", invalid, 16),
    lifetime: fieldNumber(fields, "lifetime_counts", invalid, 0xffffffff),
    balancingRequested: word("balancing_decision"),
    balancingActive: word("balancing_status"),
    maxDischargeCurrent: number("max_discharge_current"),
    maxChargeCurrent: number("max_charge_current"),
    maxVoltageDifference: number("max_voltage_diff"),
    lastEvent: typeof fields.last_event === "string" ? fields.last_event : undefined,
    invalidFields: invalid,
  };
}

const faultEvents = new Set([
  "Under-Voltage Cutoff Occurred",
  "Over-Voltage Cutoff Occurred",
  "Over-Temperature Cutoff Occurred",
  "Discharging Over-Current Cutoff Occurred",
  "Charging Over-Current Cutoff Occurred",
  "Regeneration Over-Current Cutoff Occurred",
  "Low Temperature Cutoff Occurred",
  "Charger Switch Error Detected",
  "Load Switch Error Detected",
  "Single Port Switch Error Detected",
  "External Current Sensor Disconnected (BMS restart required)",
  "External Current Sensor Connected (BMS restart required)",
]);
const warningEvents = new Set([
  "Fully Discharged Cutoff Occurred",
  "Low Temperature Charging Cutoff Occurred",
  "Charging Done (Charger voltage too high)",
  "Charging Done (Charger voltage too low)",
]);
const informationEvents = new Set([
  "System Started",
  "Charging Started",
  "Charging Done",
  "Charger Connected",
  "Charger Disconnected",
  "Dual Port Operation Mode Activated",
  "Single Port Operation Mode Activated",
  "Recovered From Over-Temperature Fault Condition",
  "Recovered From Low Temperature Warning Condition",
  "Recovered From Low Temperature Fault Condition",
  "Recovered From Charging Over-Current Fault Condition",
  "Recovered From Discharging Over-Current Fault Condition",
  "Recovered From Regeneration Over-Current Fault Condition",
  "Recovered From Over-Voltage Fault Condition",
  "Recovered From Fully Discharged Voltage Warning Condition",
  "Recovered From Under-Voltage Fault Condition",
  "External Current Sensor Connected",
  "External Current Sensor Disconnected",
]);
export function batteryEventSeverity(
  event: string | undefined,
): "fault" | "warning" | "info" | "unknown" | "none" {
  if (event == undefined || event === "No event received during this run") {
    return "none";
  }
  if (faultEvents.has(event)) {
    return "fault";
  }
  if (warningEvents.has(event)) {
    return "warning";
  }
  if (informationEvents.has(event)) {
    return "info";
  }
  return "unknown";
}
