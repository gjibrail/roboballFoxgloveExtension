export type GraphSample = {
  time: number;
  values: Record<string, unknown>;
  breakBefore?: boolean;
};
export const GRAPH_WINDOW_MS = 10000;
export const GRAPH_SAMPLE_INTERVAL_MS = 25;

export function appendGraphSample(
  samples: GraphSample[],
  sample: GraphSample,
  windowMs = GRAPH_WINDOW_MS,
): GraphSample[] {
  if (!Number.isFinite(sample.time)) {
    return samples;
  }
  const last = samples[samples.length - 1];
  if (last && sample.time < last.time) {
    return samples;
  }
  const next = samples.filter((entry) => entry.time >= sample.time - windowMs);
  if (
    last &&
    Math.floor(sample.time / GRAPH_SAMPLE_INTERVAL_MS) ===
      Math.floor(last.time / GRAPH_SAMPLE_INTERVAL_MS)
  ) {
    next[next.length - 1] = {
      ...sample,
      breakBefore: last.breakBefore === true || sample.breakBefore === true,
    };
  } else {
    next.push(sample);
  }
  return next;
}

export function graphGeometry(
  samples: GraphSample[],
  field: string,
  now: number,
  valueScale = 1,
  valueOffset = 0,
  options?: { padZero?: boolean; divisions?: number; windowMs?: number },
): { min: number; max: number; zeroY: number; paths: string[]; lastValue: number } | undefined {
  if (!Number.isFinite(now)) {
    return undefined;
  }
  const visible = samples.filter(
    (sample) => sample.time >= now - (options?.windowMs ?? GRAPH_WINDOW_MS) && sample.time <= now,
  );
  const values = visible.flatMap((sample) => {
    const raw = sample.values[field];
    const value = typeof raw === "number" ? raw * valueScale + valueOffset : raw;
    return typeof value === "number" && Number.isFinite(value) ? [value] : [];
  });
  if (values.length === 0) {
    return undefined;
  }
  const dataMin = Math.min(0, ...values);
  const dataMax = Math.max(0, ...values);
  const largest = Math.max(Math.abs(dataMin), Math.abs(dataMax));
  const scale =
    largest === 0 ? 1 : Math.max(Number.MIN_VALUE, 10 ** Math.floor(Math.log10(largest)));
  const normalizedMin = dataMin / scale;
  const normalizedMax = dataMax / scale;
  const range = normalizedMax - normalizedMin;
  const padding =
    range === 0
      ? Math.max(largest / scale, 1) * 0.05
      : Math.max(range * 0.1, (largest / scale) * 0.0005);
  const rawMin =
    options?.padZero !== true && dataMin === 0 && dataMax > 0 ? 0 : normalizedMin - padding;
  const rawMax =
    options?.padZero !== true && dataMax === 0 && dataMin < 0 ? 0 : normalizedMax + padding;
  const targetStep = (rawMax - rawMin) / (options?.divisions ?? 4);
  const power = 10 ** Math.floor(Math.log10(targetStep));
  const fraction = targetStep / power;
  const step = (fraction >= 5 ? 5 : fraction >= 2 ? 2 : 1) * power;
  const limit = Number.MAX_VALUE / scale;
  const min = Math.max(-limit, Math.floor(rawMin / step + 1e-10) * step);
  const max = Math.min(limit, Math.ceil(rawMax / step - 1e-10) * step);
  const paths: string[] = [];
  let path = "";
  let previousTime: number | undefined;
  const finishPath = (): void => {
    if (path) {
      paths.push(path.includes(" L") ? path : `${path} L${path.slice(1)}`);
      path = "";
    }
  };
  for (const sample of visible) {
    const raw = sample.values[field];
    const value = typeof raw === "number" ? raw * valueScale + valueOffset : raw;
    if (sample.breakBefore === true) {
      finishPath();
      previousTime = undefined;
    }
    if (typeof value !== "number" || !Number.isFinite(value)) {
      finishPath();
      previousTime = undefined;
      continue;
    }
    if (previousTime != undefined && sample.time - previousTime > 3000) {
      finishPath();
    }
    const x = ((sample.time - (now - GRAPH_WINDOW_MS)) / GRAPH_WINDOW_MS) * 100;
    const y = 100 - ((value / scale - min) / (max - min)) * 100;
    path += `${path ? " L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
    previousTime = sample.time;
  }
  finishPath();
  return {
    min: Math.max(-Number.MAX_VALUE, min * scale),
    max: max === 0 ? 0 : Math.min(Number.MAX_VALUE, max * scale),
    zeroY: max === 0 ? 0 : (max / (max - min)) * 100,
    paths,
    lastValue: values[values.length - 1]!,
  };
}
