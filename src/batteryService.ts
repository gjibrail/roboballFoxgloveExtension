export type RegisterRequest = {
  register_address: number;
  write: boolean;
  value: number;
};
export class BmsReportedFailure extends Error {}

export type BatteryRegister = {
  address: number;
  name: string;
  profile: string;
  source: string;
  simulated: boolean;
  writable: boolean;
  minimum: number;
  maximum: number;
};

export function parseRegisterWord(input: string): number {
  const text = input.trim();
  if (!/^(?:\d+|0x[0-9a-f]+)$/i.test(text)) {
    throw new Error("Enter a decimal or 0x hexadecimal integer.");
  }
  const value = Number(text);
  if (!Number.isInteger(value) || value < 0 || value > 65535) {
    throw new Error("Register addresses and raw values must be between 0 and 65535.");
  }
  return value;
}

export function registerServiceName(input: string): string {
  if (!/^\/[A-Za-z_][A-Za-z0-9_]*(?:\/[A-Za-z_][A-Za-z0-9_]*)*$/.test(input)) {
    throw new Error("Configure an absolute ROS service name.");
  }
  return input;
}

export function registerRequest(
  address: number,
  operation: "read" | "write" = "read",
  value = 0,
): RegisterRequest {
  const write = operation === "write";
  for (const word of [address, value]) {
    if (!Number.isInteger(word) || word < 0 || word > 65535) {
      throw new Error("Invalid uint16 register address or value.");
    }
  }
  if (write && (address < 300 || address > 399)) {
    throw new Error("Writes are restricted to configuration registers 0x012C..0x018F.");
  }
  return { register_address: address, write, value: write ? value : 0 };
}

export function registerResponse(response: unknown): number {
  if (typeof response !== "object" || response == undefined) {
    throw new Error("Invalid BMS service response.");
  }
  const result = response as Record<string, unknown>;
  if (typeof result.success !== "boolean" || typeof result.message !== "string") {
    throw new Error("Invalid BMS success/message response.");
  }
  if (!result.success) {
    throw new BmsReportedFailure(`BMS reported failure: ${result.message}`);
  }
  if (
    typeof result.value !== "number" ||
    !Number.isInteger(result.value) ||
    result.value < 0 ||
    result.value > 65535
  ) {
    throw new Error("Invalid BMS uint16 response value.");
  }
  return result.value;
}

export function validateRegisterWrite(
  register: BatteryRegister | undefined,
  value: number,
  environment: "simulation" | "live",
): BatteryRegister {
  if (!register || !register.writable || register.source === "" || register.profile === "") {
    throw new Error("No verified writable register metadata is available.");
  }
  if (register.simulated !== (environment === "simulation")) {
    throw new Error("Simulation metadata cannot authorize a live BMS write.");
  }
  registerRequest(register.address, "write", value);
  if (value < register.minimum || value > register.maximum) {
    throw new Error(`Value must be between ${register.minimum} and ${register.maximum} raw units.`);
  }
  return register;
}

export function formatRegisterWord(value: number): string {
  return `${value} (0x${value.toString(16).toUpperCase().padStart(4, "0")})`;
}

type RegisterCall = (service: string, request: RegisterRequest) => Promise<unknown>;

const transientReadFailure = (message: string): boolean =>
  /\b(?:timed?\s*out|timeout|deadline|temporarily unavailable|transport (?:error|failure)|CAN (?:error|failure))\b/i.test(
    message,
  );

export async function callBatteryServiceWithRetry(
  service: string,
  request: unknown,
  call: (service: string, request: unknown) => Promise<unknown>,
  shouldRetry: () => boolean,
): Promise<unknown> {
  const safeRead =
    typeof request === "object" &&
    request != undefined &&
    "register_address" in request &&
    typeof request.register_address === "number" &&
    "write" in request &&
    request.write === false;
  let response: unknown;
  try {
    response = await call(service, request);
  } catch (error) {
    if (
      safeRead &&
      shouldRetry() &&
      transientReadFailure(error instanceof Error ? error.message : String(error))
    ) {
      return await call(service, request);
    }
    throw error;
  }
  if (
    safeRead &&
    typeof response === "object" &&
    response != undefined &&
    "success" in response &&
    response.success === false &&
    "message" in response &&
    typeof response.message === "string" &&
    transientReadFailure(response.message) &&
    shouldRetry()
  ) {
    return await call(service, request);
  }
  return response;
}

export type WriteResult = {
  state: "cancelled" | "verified" | "mismatch" | "unknown" | "error";
  detail: string;
  oldValue?: number;
  readback?: number;
};

export async function reviewRegisterWrite({
  service,
  register,
  value,
  manualMode,
  call,
  shouldContinue,
  confirm,
  onStage,
}: {
  service: string;
  register: BatteryRegister | undefined;
  value: number;
  manualMode: boolean;
  call: RegisterCall;
  shouldContinue: () => boolean;
  confirm: (oldValue: number, proposedValue: number) => boolean;
  onStage: (stage: string) => void;
}): Promise<WriteResult> {
  let sent = false;
  let oldValue: number | undefined;
  try {
    const metadata = validateRegisterWrite(register, value, manualMode ? "simulation" : "live");
    registerServiceName(service);
    const check = (): void => {
      if (!shouldContinue()) {
        throw new Error("Page, target, profile, mode, or draft changed; review again.");
      }
    };
    check();
    onStage("READING OLD VALUE");
    oldValue = registerResponse(await call(service, registerRequest(metadata.address)));
    check();
    if (!confirm(oldValue, value)) {
      return { state: "cancelled", detail: "Write cancelled; no write sent.", oldValue };
    }
    check();
    onStage("WRITING");
    sent = true;
    registerResponse(await call(service, registerRequest(metadata.address, "write", value)));
    onStage("ACKNOWLEDGED; READING BACK");
    check();
    const readback = registerResponse(await call(service, registerRequest(metadata.address)));
    check();
    return {
      state: readback === value ? "verified" : "mismatch",
      detail:
        readback === value
          ? "Independent readback matches. Persistence and operating effect are not verified."
          : "Readback does not match; inspect the device before another write.",
      oldValue,
      readback,
    };
  } catch (error) {
    return {
      state: sent ? "unknown" : "error",
      detail: `${error instanceof Error ? error.message : String(error)}${sent ? " The write may have executed; read the device before retrying." : " No write sent."}`,
      oldValue,
    };
  }
}
