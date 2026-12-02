type IndexState = "waiting" | "found" | "missing" | "error";

export function startIndexPolling({
  service,
  readCount,
  controlLocks,
  onStatus,
}: {
  service: string;
  readCount: () => Promise<bigint>;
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
        const count = await readCount();
        report(
          count > 0n ? "found" : "missing",
          `Reported index event count: ${count}. The counter also increments on set_abs_pos().`,
        );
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
