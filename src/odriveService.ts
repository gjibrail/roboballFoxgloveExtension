export type ValueType = "bool" | "float" | "int32" | "uint32" | "uint16" | "uint8";
export type ValueOperation = "read" | "write";
export type TargetScope = "none" | "drive" | "axis" | "all";

export function targetIncludes({
  scope,
  isOwner,
  sameAxis,
}: {
  scope: TargetScope;
  isOwner: boolean;
  sameAxis: boolean;
}): boolean {
  return scope === "all" || (scope === "axis" && sameAxis) || (scope === "drive" && isOwner);
}

export const axisStateOptions = [
  { value: 0, label: "UNDEFINED (falls through to idle)" },
  { value: 1, label: "IDLE" },
  { value: 2, label: "STARTUP SEQUENCE" },
  { value: 3, label: "FULL CALIBRATION SEQUENCE" },
  { value: 4, label: "MOTOR CALIBRATION" },
  { value: 6, label: "ENCODER INDEX SEARCH" },
  { value: 7, label: "ENCODER OFFSET CALIBRATION" },
  { value: 8, label: "CLOSED LOOP CONTROL" },
  { value: 9, label: "LOCKIN SPIN" },
  { value: 10, label: "ENCODER DIRECTION FIND" },
  { value: 11, label: "HOMING" },
  { value: 12, label: "ENCODER HALL POLARITY CALIBRATION" },
  { value: 13, label: "ENCODER HALL PHASE CALIBRATION" },
  { value: 14, label: "ANTICOGGING CALIBRATION" },
  { value: 15, label: "HARMONIC CALIBRATION (experimental)" },
  { value: 16, label: "HARMONIC CALIBRATION COMMUTATION (experimental)" },
];

const typeCodes: Record<ValueType, number> = {
  bool: 0,
  float: 1,
  int32: 2,
  uint32: 4,
  uint16: 5,
  uint8: 6,
};

export function isValueType(value: string): value is ValueType {
  return Object.prototype.hasOwnProperty.call(typeCodes, value);
}

export function valueRequest(
  id: number,
  type: ValueType,
  operation: ValueOperation,
  value: string,
): {
  opcode: number;
  endpoint_id: number;
  data_type_specifier: number;
  bool_value: boolean;
  float_value: number;
  uint_value: number;
} {
  if (!Number.isInteger(id) || id < 0 || id > 65535) {
    throw new Error("Invalid endpoint ID");
  }
  const request = {
    opcode: operation === "write" ? 1 : 0,
    endpoint_id: id,
    data_type_specifier: typeCodes[type],
    bool_value: false,
    float_value: 0,
    uint_value: 0,
  };
  if (operation === "read") {
    return request;
  }
  if (type === "bool") {
    if (value !== "true" && value !== "false") {
      throw new Error("Choose true or false");
    }
    request.bool_value = value === "true";
    return request;
  }
  if (value.trim() === "") {
    throw new Error("Enter a value");
  }
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new Error("Enter a finite number");
  }
  if (type === "float") {
    if (!Number.isFinite(Math.fround(number))) {
      throw new Error("Value is outside the float32 range");
    }
    request.float_value = Math.fround(number);
    return request;
  }
  const ranges = {
    int32: [-2147483648, 2147483647],
    uint32: [0, 4294967295],
    uint16: [0, 65535],
    uint8: [0, 255],
  };
  const [min, max] = ranges[type];
  if (!Number.isInteger(number) || number < min! || number > max!) {
    throw new Error(`Value is outside the ${type} range`);
  }
  request.uint_value = number < 0 ? number + 4294967296 : number;
  return request;
}

export function valueResponse(
  response: unknown,
  id: number,
  type: ValueType,
  operation: ValueOperation,
): string {
  if (typeof response !== "object" || response == undefined) {
    throw new Error("Invalid service response");
  }
  const result = response as Record<string, unknown>;
  if (result.endpoint_id !== id || result.opcode !== (operation === "write" ? 1 : 0)) {
    throw new Error("Service response does not match the request");
  }
  if (type === "bool") {
    if (typeof result.bool_value !== "boolean") {
      throw new Error("Invalid boolean response");
    }
    return String(result.bool_value);
  }
  if (type === "float") {
    if (typeof result.float_value !== "number" || !Number.isFinite(result.float_value)) {
      throw new Error("Invalid float response");
    }
    return String(result.float_value);
  }
  const raw = result.uint_value;
  if (
    !(
      (typeof raw === "number" && Number.isSafeInteger(raw) && raw >= 0) ||
      typeof raw === "bigint" ||
      (typeof raw === "string" && /^\d+$/.test(raw))
    )
  ) {
    throw new Error("Invalid or imprecise integer response");
  }
  const number = BigInt(raw);
  if (number < 0n || number > 0xffffffffffffffffn) {
    throw new Error("Integer response is out of range");
  }
  if (type === "int32") {
    return String(BigInt.asIntN(32, number));
  }
  const max = { uint8: 255n, uint16: 65535n, uint32: 4294967295n }[type];
  if (number > max) {
    throw new Error("Integer response is out of range");
  }
  return String(number);
}

export const firmwareVersionEndpoints = [10, 11, 12, 14] as const;

export async function readFirmwareVersion(
  service: string,
  callService: (service: string, request: ReturnType<typeof valueRequest>) => Promise<unknown>,
  shouldContinue: () => boolean,
): Promise<{ version: string; unreleased: number }> {
  const values: string[] = [];
  for (const id of firmwareVersionEndpoints) {
    if (!shouldContinue()) {
      throw new Error("Firmware query cancelled before the next request");
    }
    const response = await callService(service, valueRequest(id, "uint8", "read", ""));
    values.push(valueResponse(response, id, "uint8", "read"));
  }
  if (!shouldContinue()) {
    throw new Error("Firmware query cancelled");
  }
  const [major, minor, revision, unreleased] = values;
  if (
    major == undefined ||
    minor == undefined ||
    revision == undefined ||
    unreleased == undefined
  ) {
    throw new Error("Incomplete firmware version response");
  }
  return { version: `${major}.${minor}.${revision}`, unreleased: Number(unreleased) };
}

export type ConfigurationTarget = {
  drive: string;
  service: string;
  firmware: string;
  hardware: string;
  endpoint?: { id: number; type: string; access?: string };
};

export function planConfigurationAccess(
  targets: ConfigurationTarget[],
  endpointName: string,
  type: ValueType,
  operation: ValueOperation,
  value: string,
  supportedHardware: string,
): { target: ConfigurationTarget; request: ReturnType<typeof valueRequest> }[] {
  const services = new Set<string>();
  return targets.map((target) => {
    if (target.service === "invalidPrefix" || target.service === "unconfigured") {
      throw new Error(`${target.drive}: configure a valid drive prefix.`);
    }
    if (services.has(target.service)) {
      throw new Error(`${target.drive}: multiple selected drives use ${target.service}.`);
    }
    services.add(target.service);
    if (target.hardware !== supportedHardware) {
      throw new Error(`${target.drive}: confirm ODrive Pro hardware first.`);
    }
    const access = operation === "write" ? "w" : "r";
    if (target.endpoint?.type !== type || target.endpoint.access?.includes(access) !== true) {
      throw new Error(
        `${target.drive}: ${endpointName} is unavailable, ${operation === "write" ? "read-only" : "not readable"}, or has a different type in firmware ${target.firmware}.`,
      );
    }
    return { target, request: valueRequest(target.endpoint.id, type, operation, value) };
  });
}

export function planConfigurationWrites(
  targets: ConfigurationTarget[],
  endpointName: string,
  type: ValueType,
  value: string,
  supportedHardware: string,
): ReturnType<typeof planConfigurationAccess> {
  return planConfigurationAccess(targets, endpointName, type, "write", value, supportedHardware);
}

export type SimulatedConfiguration = Map<string, Map<string, { type: ValueType; value: string }>>;

export function simulateConfigurationAccess(
  state: SimulatedConfiguration,
  drive: string,
  endpointName: string,
  type: ValueType,
  operation: ValueOperation,
  value: string,
): string {
  const entries = state.get(drive);
  if (operation === "write") {
    const request = valueRequest(0, type, "write", value);
    const result = valueResponse(request, 0, type, "write");
    const updated = entries ?? new Map<string, { type: ValueType; value: string }>();
    updated.set(endpointName, { type, value: result });
    state.set(drive, updated);
    return result;
  }
  const existing = entries?.get(endpointName);
  if (existing?.type === type) {
    return existing.value;
  }
  let seed = 0;
  for (const character of drive) {
    seed += character.charCodeAt(0);
  }
  switch (type) {
    case "bool":
      return String(seed % 2 === 0);
    case "float":
      return String(Math.fround((seed % 10) + 0.25));
    case "int32":
      return String(-1 - (seed % 20));
    case "uint32":
      return String(1000 + (seed % 100));
    case "uint16":
      return String(100 + (seed % 100));
    case "uint8":
      return String(seed % 200);
  }
}

export async function executeConfigurationWrites(
  plan: ReturnType<typeof planConfigurationWrites>,
  type: ValueType,
  callService: (service: string, request: ReturnType<typeof valueRequest>) => Promise<unknown>,
  beforeWrite: (target: ConfigurationTarget) => void,
  onProgress: (completed: string[], current: ConfigurationTarget) => void,
): Promise<string> {
  const completed: string[] = [];
  for (const { target, request } of plan) {
    try {
      beforeWrite(target);
    } catch (error) {
      return `${completed.length > 0 ? `Completed: ${completed.join(", ")}. ` : ""}${target.drive}: ${error instanceof Error ? error.message : String(error)}. Remaining drives were not sent.`;
    }
    onProgress(completed, target);
    try {
      const response = await callService(target.service, request);
      const readback = valueResponse(response, request.endpoint_id, type, "write");
      const expected =
        type === "bool"
          ? String(request.bool_value)
          : type === "float"
            ? String(request.float_value)
            : type === "int32"
              ? String(BigInt.asIntN(32, BigInt(request.uint_value)))
              : String(request.uint_value);
      if (readback !== expected) {
        throw new Error(`readback ${readback} does not match ${expected}`);
      }
      completed.push(`${target.drive}: ${readback}`);
    } catch (error) {
      return `${completed.length > 0 ? `Completed: ${completed.join(", ")}. ` : ""}${target.drive}: ${error instanceof Error ? error.message : String(error)}. Its write may have taken effect; remaining drives were not sent. Verify before retrying.`;
    }
  }
  return `Write readback: ${completed.join(", ")}. Verify independently.`;
}
