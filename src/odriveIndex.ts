type IndexState = "waiting" | "found" | "missing" | "error";
type Mapper = "commutation_mapper" | "pos_vel_mapper";
type IndexCounters = { required: boolean; counts: { mapper: Mapper; count: bigint }[] };

export async function readConfiguredIndexCounters(
  readEndpoint: (name: string, type: "bool" | "uint32") => Promise<boolean | bigint>,
): Promise<IndexCounters> {
  const mappers: Mapper[] = ["commutation_mapper", "pos_vel_mapper"];
  const configured: Mapper[] = [];
  for (const mapper of mappers) {
    const enabled = await readEndpoint(`axis0.${mapper}.config.use_index_gpio`, "bool");
    if (typeof enabled !== "boolean") {
      throw new Error(`Invalid index GPIO configuration for ${mapper}`);
    }
    if (enabled) {
      configured.push(mapper);
    }
  }
  const counts: IndexCounters["counts"] = [];
  for (const mapper of configured) {
    const count = await readEndpoint(`axis0.${mapper}.n_index_events`, "uint32");
    if (typeof count !== "bigint" || count < 0n || count > 0xffffffffn) {
      throw new Error(`Invalid index event count for ${mapper}`);
    }
    counts.push({ mapper, count });
  }
  return { required: configured.length > 0, counts };
}

export function startIndexPolling({
  service,
  readCount,
  controlLocks,
  onStatus,
}: {
  service: string;
  readCount: () => Promise<bigint | IndexCounters>;
  controlLocks: Set<string>;
  onStatus: (state: IndexState, detail: string) => void;
}): () => void {
  let cancelled = false;
  let state: IndexState = "waiting";
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let staleTimer: ReturnType<typeof setTimeout> | undefined;
  const report = (next: IndexState, detail: string): void => {
    if (!cancelled) {
      state = next;
      onStatus(next, detail);
    }
  };
  const scheduleStale = (): void => {
    if (cancelled) {
      return;
    }
    clearTimeout(staleTimer);
    staleTimer = setTimeout(() => {
      if (state !== "error") {
        report("error", "Index status is unavailable: no recent successful response.");
      }
    }, 10000);
  };
  const poll = (): void => {
    if (cancelled) {
      return;
    }
    if (controlLocks.has(service)) {
      retryTimer = setTimeout(poll, 1000);
      return;
    }
    controlLocks.add(service);
    void (async () => {
      try {
        const result = await readCount();
        if (typeof result === "bigint") {
          report(
            result > 0n ? "found" : "missing",
            `Reported index event count: ${result}. The counter also increments on set_abs_pos().`,
          );
        } else {
          if (result.required !== Boolean(result.counts.length)) {
            throw new Error("Invalid configured mapper index result");
          }
          if (!result.required) {
            report(
              "found",
              "No index GPIO configured on either mapper. Configuration changes take effect after reboot; this may not reflect the applied configuration.",
            );
          } else {
            report(
              result.counts.every(({ count }) => count > 0n) ? "found" : "missing",
              `Reported index event counts: ${result.counts.map(({ mapper, count }) => `${mapper}: ${count}`).join(", ")}. The counters also increment on set_abs_pos().`,
            );
          }
        }
        scheduleStale();
      } catch (error) {
        report(
          "error",
          `Index status query failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      } finally {
        controlLocks.delete(service);
        scheduleNextPoll();
      }
    })();
  };
  const scheduleNextPoll = (): void => {
    if (!cancelled) {
      retryTimer = setTimeout(poll, 1000);
    }
  };
  report("waiting", "Waiting for the first index status reading.");
  scheduleStale();
  poll();
  return () => {
    cancelled = true;
    clearTimeout(retryTimer);
    clearTimeout(staleTimer);
  };
}
