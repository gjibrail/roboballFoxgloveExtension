import {
  BatterySetting,
  batterySettings,
  encodeBatterySetting,
  mergeBatterySetting,
  settingText,
} from "./batteryRegisters";
import {
  BmsReportedFailure,
  RegisterRequest,
  registerRequest,
  registerResponse,
} from "./batteryService";

export type BatteryChange = { setting: BatterySetting; oldRaw: number; raw: number };
export type BatteryChangeResult = BatteryChange & {
  state: "verified" | "mismatch" | "unknown" | "rejected" | "error" | "not-sent";
  readback?: number;
  detail: string;
};
export type BatteryCall = (service: string, request: RegisterRequest) => Promise<unknown>;

export function planBatteryChanges(
  changes: readonly BatteryChange[],
  baseline: ReadonlyMap<number, number>,
): BatteryChange[] {
  const addresses = new Set<number>();
  for (const change of changes) {
    if (addresses.has(change.setting.address)) {
      throw new Error("Duplicate setting in change review.");
    }
    addresses.add(change.setting.address);
    if (
      !batterySettings.includes(change.setting) ||
      encodeBatterySetting(change.setting, settingText(change.setting, change.raw)) !==
        (change.raw & (change.setting.mask ?? 0xffff)) ||
      baseline.get(change.setting.address) == undefined
    ) {
      throw new Error("Unsupported setting or invalid encoded value.");
    }
  }
  return [...changes];
}

export async function applyBatteryChanges({
  service,
  changes,
  call,
  shouldContinue,
  stopRequested,
  onStage,
  expectedBaseline,
}: {
  service: string;
  changes: readonly BatteryChange[];
  call: BatteryCall;
  shouldContinue: () => boolean;
  stopRequested: () => boolean;
  onStage: (stage: string) => void;
  expectedBaseline?: ReadonlyMap<number, number>;
}): Promise<{ results: BatteryChangeResult[]; detail: string }> {
  const results: BatteryChangeResult[] = changes.map((change) => ({
    ...change,
    state: "not-sent",
    detail: "Not sent.",
  }));
  try {
    const check = (): void => {
      if (!shouldContinue()) {
        throw new Error("BMS target or edits changed.");
      }
    };
    const required = new Set(changes.map(({ setting }) => setting.address));
    const baseline = new Map<number, number>();
    onStage("Re-reading review baseline");
    for (const address of required) {
      check();
      if (stopRequested()) {
        throw new Error("Stopped before writing.");
      }
      baseline.set(address, registerResponse(await call(service, registerRequest(address))));
    }
    check();
    if (expectedBaseline) {
      for (const address of required) {
        const mask =
          changes.find(({ setting }) => setting.address === address)!.setting.mask ?? 0xffff;
        const actual = baseline.get(address)!;
        const expected = expectedBaseline.get(address);
        if (expected == undefined || (actual & mask) !== (expected & mask)) {
          throw new Error(`Register ${address} changed. Refresh before uploading.`);
        }
      }
    }
    for (const change of changes) {
      const mask = change.setting.mask ?? 0xffff;
      if ((baseline.get(change.setting.address)! & mask) !== (change.oldRaw & mask)) {
        throw new Error(`${change.setting.name} changed on BMS. Refresh before uploading.`);
      }
    }
    const plan = planBatteryChanges(changes, baseline);
    for (const change of plan) {
      if (stopRequested()) {
        break;
      }
      const result = results.find((item) => item.setting.address === change.setting.address)!;
      result.raw = mergeBatterySetting(
        change.setting,
        baseline.get(change.setting.address)!,
        change.raw,
      );
      let sent = false;
      let acknowledged = false;
      try {
        check();
        onStage(`Writing ${change.setting.name}`);
        sent = true;
        registerResponse(
          await call(service, registerRequest(change.setting.address, "write", result.raw)),
        );
        acknowledged = true;
        check();
        onStage(`Verifying ${change.setting.name}`);
        result.readback = registerResponse(
          await call(service, registerRequest(change.setting.address)),
        );
        check();
        result.state = result.readback === result.raw ? "verified" : "mismatch";
        result.detail =
          result.state === "verified"
            ? "Independent readback matches; persistence is not verified."
            : "Readback mismatch. Remaining writes stopped.";
        if (result.state !== "verified") {
          break;
        }
      } catch (error) {
        result.state = !sent
          ? "error"
          : !acknowledged && error instanceof BmsReportedFailure
            ? "rejected"
            : "unknown";
        result.detail = `${error instanceof Error ? error.message : String(error)}${sent ? " Write may have executed; re-read before retrying." : " No write sent."}`;
        break;
      }
    }
    const verified = results.filter((item) => item.state === "verified").length;
    const unsent = results.filter((item) => item.state === "not-sent").length;
    return {
      results,
      detail: `${verified} verified, ${results.length - verified - unsent} unresolved, ${unsent} not sent. No automatic retry or rollback.`,
    };
  } catch (error) {
    return {
      results,
      detail: `${error instanceof Error ? error.message : String(error)} No writes sent.`,
    };
  }
}

export type BatteryCommand = "clear-events" | "clear-statistics" | "reset";
export function batteryCommandRequest(command: BatteryCommand): { command: number } {
  return { command: { "clear-events": 1, "clear-statistics": 2, reset: 5 }[command] };
}
export function batteryCommandResponse(response: unknown): string {
  if (typeof response !== "object" || response == undefined) {
    throw new Error("Malformed command response.");
  }
  const result = response as Record<string, unknown>;
  if (typeof result.success !== "boolean" || typeof result.message !== "string") {
    throw new Error("Malformed command acknowledgement.");
  }
  if (!result.success) {
    throw new BmsReportedFailure(`BMS reported failure: ${result.message}`);
  }
  return result.message;
}
