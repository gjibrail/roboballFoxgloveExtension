import { PanelExtensionContext } from "@foxglove/extension";
import { Dispatch, SetStateAction, useCallback, useEffect, useRef, useState } from "react";

import {
  BatteryChange,
  BatteryChangeResult,
  BatteryCommand,
  applyBatteryChanges,
  batteryCommandRequest,
  batteryCommandResponse,
} from "./batteryConfiguration";
import {
  BatteryStatistic,
  StoredBatteryEvent,
  readStoredBatteryEvents,
  readStoredBatteryStatistics,
} from "./batteryHistory";
import {
  batterySettings,
  encodeBatterySetting,
  mergeBatterySetting,
  settingText,
  simulatedBatteryWords,
} from "./batteryRegisters";
import {
  BmsReportedFailure,
  callBatteryServiceWithRetry,
  registerRequest,
  registerResponse,
  registerServiceName,
} from "./batteryService";

export const batteryScenarios = [
  "success",
  "rejection",
  "mismatch",
  "malformed",
  "delay",
  "unknown",
] as const;
export type BatteryScenario = (typeof batteryScenarios)[number];
export type BatteryPage = "live" | "settings" | "events";
export type BatteryRefreshTarget = "Cell" | "System" | "events" | "statistics";
type Snapshot = Partial<Record<number, { raw: number }>>;
type Message = { label: string; detail: string; target: string; simulated: boolean };
export type BatteryOperations = {
  pending: boolean;
  reading: boolean;
  progress: string;
  scenario: BatteryScenario;
  setScenario: Dispatch<SetStateAction<BatteryScenario>>;
  snapshot: Snapshot;
  errors: Partial<Record<number, string>>;
  drafts: Partial<Record<number, string>>;
  draftErrors: Partial<Record<number, string>>;
  changes: BatteryChange[];
  results: BatteryChangeResult[];
  message?: Message;
  events?: StoredBatteryEvent[];
  statistics?: BatteryStatistic[];
  firmware?: { publicRelease: number; internal: number };
  firmwareError?: string;
  editDraft: (address: number, value: string) => void;
  upload: () => void;
  refresh: (target?: BatteryRefreshTarget) => void;
  runCommand: (command: BatteryCommand) => void;
  stopRemaining: () => void;
};

export function useBatteryOperations({
  context,
  registerService,
  commandService,
  manualMode,
  connected,
}: {
  context: PanelExtensionContext;
  registerService: string;
  commandService: string;
  manualMode: boolean;
  page: BatteryPage;
  connected?: boolean;
}): BatteryOperations {
  const [pendingKind, setPendingKind] = useState<"read" | "write">();
  const pending = pendingKind != undefined;
  const [progress, setProgress] = useState("");
  const [scenario, setScenario] = useState<BatteryScenario>("success");
  const [snapshot, setSnapshot] = useState<Snapshot>({});
  const [errors, setErrors] = useState<Partial<Record<number, string>>>({});
  const [drafts, setDrafts] = useState<Partial<Record<number, string>>>({});
  const [results, setResults] = useState<BatteryChangeResult[]>([]);
  const [message, setMessage] = useState<Message>();
  const [events, setEvents] = useState<StoredBatteryEvent[]>();
  const [statistics, setStatistics] = useState<BatteryStatistic[]>();
  const [firmware, setFirmware] = useState<BatteryOperations["firmware"]>();
  const [firmwareError, setFirmwareError] = useState<string>();
  const [refreshVersion, setRefreshVersion] = useState(0);
  const refreshQueue = useRef<(BatteryRefreshTarget | undefined)[]>([]);
  const refresh = useCallback((target?: BatteryRefreshTarget) => {
    if (target == undefined && refreshQueue.current.includes(undefined)) {
      return;
    }
    refreshQueue.current.push(target);
    setRefreshVersion((value) => value + 1);
  }, []);
  const busy = useRef(false);
  const generation = useRef(0);
  const draftVersion = useRef(0);
  const stop = useRef(false);
  const mounted = useRef(true);
  const reading = useRef(false);
  const simulated = useRef(new Map(simulatedBatteryWords));
  const latest = useRef({ registerService, commandService, manualMode, scenario });
  latest.current = { registerService, commandService, manualMode, scenario };
  const serviceAvailable = context.callService != undefined;
  const previousServiceAvailable = useRef(serviceAvailable);
  const previousConnected = useRef(connected);
  const fullReadStatus = useRef<"pending" | "running" | "failed" | "complete" | "stopped">(
    "pending",
  );
  const connectionRetryRequested = useRef(false);
  const connectionRetryUsed = useRef(false);
  const requestConnectionRetry = useCallback(() => {
    if (connectionRetryUsed.current || fullReadStatus.current === "complete") {
      return;
    }
    if (fullReadStatus.current === "failed") {
      connectionRetryUsed.current = true;
      refresh();
    } else if (fullReadStatus.current !== "stopped") {
      connectionRetryRequested.current = true;
    }
  }, [refresh]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (reading.current) {
      stop.current = true;
    }
    generation.current++;
    draftVersion.current++;
    setSnapshot({});
    setErrors({});
    setDrafts({});
    setResults([]);
    setEvents(undefined);
    setStatistics(undefined);
    setFirmware(undefined);
    setFirmwareError(undefined);
    setMessage(undefined);
    simulated.current = new Map(simulatedBatteryWords);
    fullReadStatus.current = "pending";
    connectionRetryRequested.current = false;
    connectionRetryUsed.current = false;
    refreshQueue.current = [undefined];
    setRefreshVersion((value) => value + 1);
  }, [registerService, commandService, manualMode]);
  useEffect(() => {
    if (!previousServiceAvailable.current && serviceAvailable && !manualMode) {
      requestConnectionRetry();
    }
    previousServiceAvailable.current = serviceAvailable;
  }, [manualMode, requestConnectionRetry, serviceAvailable]);
  useEffect(() => {
    if (previousConnected.current === false && connected === true && !manualMode) {
      requestConnectionRetry();
    }
    previousConnected.current = connected;
  }, [connected, manualMode, requestConnectionRetry]);

  type Run = {
    call: (service: string, request: unknown) => Promise<unknown>;
    current: () => boolean;
    report: (label: string, detail: string) => void;
    stage: (text: string) => void;
  };
  async function run(
    action: (operation: Run) => Promise<void>,
    kind: "read" | "write" = "write",
  ): Promise<void> {
    const captured = { ...latest.current };
    const target = `${captured.registerService} / ${captured.commandService}`;
    const report = (label: string, detail: string): void => {
      if (mounted.current) {
        setMessage({ label, detail, target, simulated: captured.manualMode });
      }
    };
    if (busy.current) {
      report("BUSY", "BMS operation in progress.");
      return;
    }
    const token = generation.current;
    const current = (): boolean =>
      mounted.current &&
      token === generation.current &&
      latest.current.registerService === captured.registerService &&
      latest.current.commandService === captured.commandService &&
      latest.current.manualMode === captured.manualMode;
    const words = simulated.current;
    let wrote = false;
    let verifyingWrite = false;
    const capturedDraftVersion = draftVersion.current;
    const callOnce = async (service: string, request: unknown): Promise<unknown> => {
      if (!current()) {
        throw new Error("BMS target changed.");
      }
      registerServiceName(service);
      if (!captured.manualMode) {
        if (!context.callService) {
          throw new Error("Service calls unavailable.");
        }
        return await context.callService(service, request);
      }
      if (captured.scenario === "delay") {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 11000);
        });
      }
      if (captured.scenario === "rejection") {
        return { success: false, value: 0, message: "Simulated rejection" };
      }
      if (captured.scenario === "malformed") {
        return { success: true, value: "invalid", message: 123 };
      }
      if (typeof request !== "object" || request == undefined) {
        throw new Error("Invalid simulated request.");
      }
      if ("register_address" in request) {
        const input = request as { register_address: number; write: boolean; value: number };
        if (input.write) {
          words.set(input.register_address, input.value);
          wrote = true;
        }
        if (input.write && captured.scenario === "unknown") {
          throw new Error("Simulated lost acknowledgement");
        }
        const raw = words.get(input.register_address);
        if (raw == undefined) {
          throw new Error("No simulated register value.");
        }
        return {
          success: true,
          value:
            wrote && !input.write && captured.scenario === "mismatch" ? (raw + 1) % 65536 : raw,
          message: "Simulated response",
        };
      }
      if ("command" in request) {
        if (request.command === 1) {
          for (let address = 200; address <= 297; address++) {
            words.set(address, 0);
          }
        }
        if (request.command === 2) {
          for (let address = 100; address <= 117; address++) {
            words.set(address, 0);
          }
        }
      }
      if (captured.scenario === "unknown") {
        throw new Error("Simulated lost acknowledgement");
      }
      return { success: true, message: "Simulated command acknowledged" };
    };
    const call = async (service: string, request: unknown): Promise<unknown> =>
      await callBatteryServiceWithRetry(
        service,
        request,
        callOnce,
        () =>
          current() &&
          (kind === "read"
            ? !stop.current
            : capturedDraftVersion === draftVersion.current && (!stop.current || verifyingWrite)),
      );
    busy.current = true;
    reading.current = kind === "read";
    stop.current = false;
    setPendingKind(kind);
    setMessage(undefined);
    const stage = (text: string): void => {
      verifyingWrite = text.startsWith("Verifying ");
      if (mounted.current) {
        setProgress(text);
      }
    };
    const stopped = (): boolean => stop.current;
    try {
      await action({ call, current, report, stage });
    } catch (error) {
      if (kind !== "read" || current()) {
        report(
          stopped() && kind === "read" ? "STOPPED" : "ERROR",
          error instanceof Error ? error.message : String(error),
        );
      }
    } finally {
      busy.current = false;
      reading.current = false;
      if (mounted.current) {
        setPendingKind(undefined);
        setProgress("");
      }
    }
  }

  const draftErrors: Partial<Record<number, string>> = {};
  const changes: BatteryChange[] = [];
  for (const setting of batterySettings) {
    const draft = drafts[setting.address];
    if (draft == undefined) {
      continue;
    }
    try {
      const previous = snapshot[setting.address];
      if (!previous) {
        throw new Error("Setting not read.");
      }
      const raw = mergeBatterySetting(setting, previous.raw, encodeBatterySetting(setting, draft));
      if (raw !== previous.raw) {
        changes.push({ setting, oldRaw: previous.raw, raw });
      }
    } catch (error) {
      draftErrors[setting.address] = error instanceof Error ? error.message : String(error);
    }
  }

  function readTargets(target?: BatteryRefreshTarget): void {
    const full = target == undefined;
    if (full) {
      fullReadStatus.current = "running";
    }
    void run(async (operation) => {
      const failures: string[] = [];
      const isStopped = (): boolean => stop.current;
      const readSettings = async (
        selected: typeof batterySettings,
        label: string,
      ): Promise<void> => {
        operation.stage(`Reading ${label}`);
        const next: Snapshot = {};
        const errorsByAddress: Partial<Record<number, string>> = {};
        const attempted: number[] = [];
        for (const setting of selected) {
          if (stop.current || !operation.current()) {
            break;
          }
          attempted.push(setting.address);
          try {
            next[setting.address] = {
              raw: registerResponse(
                await operation.call(registerService, registerRequest(setting.address)),
              ),
            };
          } catch (error) {
            errorsByAddress[setting.address] =
              error instanceof Error ? error.message : String(error);
          }
        }
        if (!operation.current()) {
          throw new Error("BMS target changed.");
        }
        setSnapshot((existing) => {
          const updated = { ...existing, ...next };
          Object.keys(errorsByAddress).forEach((address) => {
            delete updated[Number(address)];
          });
          return updated;
        });
        setErrors((existing) => {
          const updated = { ...existing };
          attempted.forEach((address) => {
            delete updated[address];
          });
          return { ...updated, ...errorsByAddress };
        });
        if (Object.keys(errorsByAddress).length > 0) {
          failures.push(
            `${label}: ${Object.keys(errorsByAddress).length} failed. ${[...new Set(Object.values(errorsByAddress))].join("; ")}`,
          );
        }
      };
      if (full) {
        await readSettings(
          batterySettings.filter(({ address }) => address === 317 || address === 318),
          "current limits",
        );
      }
      if (full && !stop.current && operation.current()) {
        operation.stage("Reading firmware");
        try {
          const release = registerResponse(
            await operation.call(registerService, registerRequest(501)),
          );
          if (!operation.current()) {
            return;
          }
          const internal = registerResponse(
            await operation.call(registerService, registerRequest(502)),
          );
          if (operation.current()) {
            setFirmware({ publicRelease: release & 0xff, internal });
            setFirmwareError(undefined);
          }
        } catch (error) {
          if (!operation.current()) {
            throw error;
          }
          const detail = error instanceof Error ? error.message : String(error);
          setFirmware(undefined);
          setFirmwareError(detail);
          failures.push(`Firmware: ${detail}`);
        }
      }
      if ((full || target === "Cell") && !stop.current) {
        await readSettings(
          batterySettings.filter(({ group }) => group === "Cell"),
          "Cell settings",
        );
      }
      if ((full || target === "System") && !stop.current) {
        await readSettings(
          batterySettings.filter(
            ({ group, address }) =>
              group === "System" && (!full || (address !== 317 && address !== 318)),
          ),
          "System settings",
        );
      }
      for (const section of ["events", "statistics"] as const) {
        if ((!full && target !== section) || stop.current) {
          continue;
        }
        operation.stage(`Reading ${section}`);
        try {
          if (section === "events") {
            const value = await readStoredBatteryEvents(
              registerService,
              operation.call,
              () => operation.current() && !stop.current,
            );
            if (operation.current()) {
              setEvents(value);
            }
          } else {
            const value = await readStoredBatteryStatistics(
              registerService,
              operation.call,
              () => operation.current() && !stop.current,
            );
            if (operation.current()) {
              setStatistics(value);
            }
          }
        } catch (error) {
          if (!operation.current()) {
            throw error;
          }
          if (!isStopped()) {
            failures.push(`${section}: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
      }
      if (!operation.current()) {
        return;
      } else if (stop.current) {
        if (full) {
          fullReadStatus.current = "stopped";
          connectionRetryRequested.current = false;
        }
        operation.report("STOPPED", "Read stopped; remaining sections were not read.");
      } else if (failures.length > 0) {
        if (full) {
          fullReadStatus.current = "failed";
          if (connectionRetryRequested.current && !connectionRetryUsed.current) {
            connectionRetryRequested.current = false;
            connectionRetryUsed.current = true;
            refresh();
          }
        }
        operation.report("READ FAILED", failures.join("; "));
      } else if (full) {
        fullReadStatus.current = "complete";
        connectionRetryRequested.current = false;
      }
    }, "read");
  }
  const loadTargets = useRef(readTargets);
  loadTargets.current = readTargets;
  useEffect(() => {
    if (pending || busy.current || refreshQueue.current.length === 0) {
      return;
    }
    loadTargets.current(refreshQueue.current.shift());
  }, [pending, refreshVersion]);

  function upload(): void {
    if (busy.current || changes.length === 0 || Object.keys(draftErrors).length > 0) {
      return;
    }
    const captured = [...changes];
    const version = draftVersion.current;
    if (
      !window.confirm(
        `Upload ${captured.length} changes to BMS?\nCheck these values for the connected battery.\n${captured.map(({ setting, oldRaw, raw }) => `${setting.name}: ${settingText(setting, oldRaw)} -> ${settingText(setting, raw)} ${setting.unit}`).join("\n")}`,
      )
    ) {
      return;
    }
    void run(async (operation) => {
      const result = await applyBatteryChanges({
        service: registerService,
        changes: captured,
        call: async (service, request) => await operation.call(service, request),
        shouldContinue: () => operation.current() && version === draftVersion.current,
        stopRequested: () => stop.current,
        onStage: operation.stage,
      });
      if (!mounted.current) {
        return;
      }
      if (operation.current()) {
        setResults(result.results);
        setSnapshot((existing) => {
          const updated = { ...existing };
          result.results.forEach((item) => {
            if (item.readback != undefined) {
              updated[item.setting.address] = { raw: item.readback };
            }
          });
          return updated;
        });
        setDrafts((existing) => {
          const updated = { ...existing };
          result.results.forEach((item) => {
            if (item.state === "verified") {
              delete updated[item.setting.address];
            }
          });
          return updated;
        });
      }
      const verified = result.results.filter((item) => item.state === "verified").length;
      const failure = result.results.find(
        (item) => item.state !== "verified" && item.state !== "not-sent",
      );
      operation.report(
        verified === captured.length ? "UPLOADED" : "UPLOAD STOPPED",
        `${operation.current() ? "" : "Previous target: "}${verified}/${captured.length} verified.${failure ? ` ${failure.setting.name}: ${failure.state}. ${failure.detail}` : verified < captured.length ? ` ${result.detail}` : ""}`,
      );
    });
  }
  function runCommand(command: BatteryCommand): void {
    if (busy.current) {
      return;
    }
    if (
      command !== "reset" &&
      !window.confirm(
        `Clear stored ${command === "clear-events" ? "events" : "statistics"}?\nThis cannot be undone.`,
      )
    ) {
      return;
    }
    void run(async (operation) => {
      operation.stage(command === "reset" ? "Restarting BMS" : "Clearing BMS records");
      try {
        batteryCommandResponse(
          await operation.call(commandService, batteryCommandRequest(command)),
        );
      } catch (error) {
        operation.report(
          error instanceof BmsReportedFailure ? "REJECTED" : "UNKNOWN",
          `${error instanceof Error ? error.message : String(error)}. Command outcome not verified.`,
        );
        return;
      }
      if (operation.current()) {
        if (command === "reset") {
          setSnapshot({});
          setErrors({});
          setResults([]);
          setFirmware(undefined);
          setFirmwareError(undefined);
        }
        if (command === "clear-events") {
          setEvents([]);
        }
        if (command === "clear-statistics") {
          setStatistics(undefined);
        }
        refresh(
          command === "clear-events"
            ? "events"
            : command === "clear-statistics"
              ? "statistics"
              : undefined,
        );
      }
      operation.report(
        "ACKNOWLEDGED",
        command === "reset" ? "BMS restart acknowledged." : "Records cleared.",
      );
    });
  }
  return {
    pending,
    reading: pendingKind === "read",
    progress,
    scenario,
    setScenario,
    snapshot,
    errors,
    drafts,
    draftErrors,
    changes,
    results,
    message,
    events,
    statistics,
    firmware,
    firmwareError,
    editDraft: (address, value) => {
      draftVersion.current++;
      setDrafts((existing) => ({ ...existing, [address]: value }));
      setResults([]);
    },
    upload,
    refresh,
    runCommand,
    stopRemaining: () => {
      refreshQueue.current = [];
      stop.current = true;
    },
  };
}
