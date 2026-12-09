import { GRAPH_WINDOW_MS, GraphSample, graphGeometry } from "./odriveGraph";

export const MFD_GRAPH_COUNT = 3;
export const MFD_TRACE_COUNT = 4;
export const MFD_GRAPH_MAX_WINDOW_MS = GRAPH_WINDOW_MS * 1.5;
export const MFD_GRAPH_COLORS = ["#78d1d6", "#83dcaa", "#f2c94c", "#e78ac3"];

export function mfdGraphBarHeight(fontSize: number): number {
  return Math.max(8, fontSize * 0.7) * 1.4;
}

const STANDARD_GRAPHS = [
  {
    title: "DRIVE STATES",
    paths: [
      "/cmd/robot_states.position[3]",
      "/meas/robot_states.position[3]",
      "/cmd/robot_states.velocity[1]",
      "/meas/robot_states.velocity[1]",
    ],
    titles: ["Pitch Angle CMD", "Pitch Angle", "Drive Velocity CMD", "Drive Velocity"],
    units: ["rad", "rad", "rad/s", "rad/s"],
  },
  {
    title: "STEERING STATES",
    paths: [
      "/cmd/robot_states.position[0]",
      "/meas/robot_states.position[0]",
      "/cmd/robot_states.position[4]",
      "/meas/robot_states.position[4]",
    ],
    titles: ["Pipe Angle CMD", "Pipe Angle", "Pend Angle CMD", "Pend Angle"],
    units: ["rad", "rad", "rad", "rad"],
  },
  {
    title: "ACTUATOR TORQUES",
    paths: ["/cmd/drive_torque.data", "/cmd/steer_torque.data", "", ""],
    titles: ["Drive Torque", "Steer Torque", "", ""],
    units: ["Nm", "Nm", "", ""],
  },
];

export type MFDGraphConfig = {
  title: string;
  paths: string[];
  colors: string[];
  titles: string[];
  units: string[];
};
export type MFDTrace = {
  path: string;
  color: string;
  title: string;
  unit: string;
  samples: GraphSample[];
};
export type MFDGraphRange = { min: number; max: number };

export function mfdGraphTraceValue(
  samples: readonly GraphSample[],
  now: number,
  start: number,
  end: number,
  cursorTime?: number,
): number | undefined {
  const sample =
    cursorTime == undefined
      ? samples[samples.length - 1]
      : samples.reduce<GraphSample | undefined>(
          (best, item) =>
            item.time >= start &&
            item.time <= end &&
            (best == undefined ||
              Math.abs(item.time - cursorTime) < Math.abs(best.time - cursorTime))
              ? item
              : best,
          undefined,
        );
  if (
    sample == undefined ||
    (cursorTime == undefined
      ? sample.time < now - MFD_GRAPH_MAX_WINDOW_MS || sample.time > now
      : Math.abs(sample.time - cursorTime) > 3000)
  ) {
    return undefined;
  }
  const value = sample.values.value;
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function mfdGraphPosition(value: number, range: MFDGraphRange): number {
  const largest = Math.max(Math.abs(range.min), Math.abs(range.max));
  const scale = largest === 0 ? 1 : largest;
  return (value / scale - range.min / scale) / (range.max / scale - range.min / scale);
}

export function smoothMFDGraphRange(
  current: MFDGraphRange,
  target: MFDGraphRange,
  data: MFDGraphRange,
  elapsedMs: number,
): MFDGraphRange {
  const fraction = 1 - Math.exp(-Math.max(0, elapsedMs) / 250);
  const interpolate = (from: number, to: number): number => {
    const largest = Math.max(Math.abs(from), Math.abs(to));
    const scale = largest === 0 ? 1 : largest;
    return Math.abs(from / scale - to / scale) < 0.0001
      ? to
      : from * (1 - fraction) + to * fraction;
  };
  return {
    min: Math.min(data.min, interpolate(current.min, target.min)),
    max: Math.max(data.max, interpolate(current.max, target.max)),
  };
}

function visibleSamples(samples: GraphSample[], start: number, end: number): GraphSample[] {
  const result: GraphSample[] = [];
  for (let index = 0; index < samples.length; index++) {
    const sample = samples[index]!;
    const previous = samples[index - 1];
    const value = sample.values.value;
    const previousValue = previous?.values.value;
    if (
      previous != undefined &&
      sample.breakBefore !== true &&
      sample.time > previous.time &&
      sample.time - previous.time <= 3000 &&
      typeof value === "number" &&
      Number.isFinite(value) &&
      typeof previousValue === "number" &&
      Number.isFinite(previousValue)
    ) {
      for (const boundary of [start, end]) {
        if (previous.time < boundary && boundary < sample.time) {
          const fraction = (boundary - previous.time) / (sample.time - previous.time);
          result.push({
            time: boundary,
            values: { value: previousValue * (1 - fraction) + value * fraction },
          });
        }
      }
    }
    if (sample.time >= start && sample.time <= end) {
      result.push(sample);
    }
  }
  return result;
}

function clippedPaths(
  samples: GraphSample[],
  start: number,
  end: number,
  range: MFDGraphRange,
): string[] {
  const paths: string[] = [];
  let path = "";
  let previous: { time: number; value: number } | undefined;
  const finish = (): void => {
    if (path) {
      paths.push(path.includes(" L") ? path : `${path} L${path.slice(1)}`);
      path = "";
    }
  };
  const point = (time: number, value: number): string =>
    `${(((time - start) / (end - start)) * 100).toFixed(2)},${(
      100 -
      mfdGraphPosition(value, range) * 100
    ).toFixed(2)}`;
  const intersection = (
    from: { time: number; value: number },
    to: { time: number; value: number },
    boundary: number,
  ): string => {
    const scale = Math.max(Math.abs(from.value), Math.abs(to.value), Math.abs(boundary));
    const fraction =
      (boundary / scale - from.value / scale) / (to.value / scale - from.value / scale);
    return point(from.time + (to.time - from.time) * fraction, boundary);
  };
  for (const sample of samples) {
    const value = sample.values.value;
    if (
      sample.breakBefore === true ||
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      (previous != undefined && sample.time - previous.time > 3000)
    ) {
      finish();
      previous = undefined;
    }
    if (typeof value !== "number" || !Number.isFinite(value)) {
      continue;
    }
    const next = { time: sample.time, value };
    const inside = value >= range.min && value <= range.max;
    if (!previous) {
      if (inside) {
        path = `M${point(sample.time, value)}`;
      }
    } else {
      const previousInside = previous.value >= range.min && previous.value <= range.max;
      if (previousInside && inside) {
        path += ` L${point(sample.time, value)}`;
      } else if (previousInside) {
        path += ` L${intersection(previous, next, value < range.min ? range.min : range.max)}`;
        finish();
      } else if (inside) {
        path = `M${intersection(previous, next, previous.value < range.min ? range.min : range.max)} L${point(sample.time, value)}`;
      } else if (
        (previous.value < range.min && value > range.max) ||
        (previous.value > range.max && value < range.min)
      ) {
        const first = previous.value < range.min ? range.min : range.max;
        const last = previous.value < range.min ? range.max : range.min;
        path = `M${intersection(previous, next, first)} L${intersection(previous, next, last)}`;
        finish();
      }
    }
    previous = next;
  }
  finish();
  return paths;
}

export function savedMFDGraphs(saved: unknown, legacyPath: unknown): MFDGraphConfig[] {
  const savedGraphs: unknown[] = Array.isArray(saved) ? saved : [];
  return Array.from({ length: MFD_GRAPH_COUNT }, (_graph, graphIndex) => {
    const graph = savedGraphs[graphIndex];
    const item: Partial<MFDGraphConfig> =
      typeof graph === "object" && graph != undefined ? graph : {};
    const standard =
      graph == undefined && typeof legacyPath !== "string"
        ? STANDARD_GRAPHS[graphIndex]
        : undefined;
    return {
      title: typeof item.title === "string" ? item.title : (standard?.title ?? ""),
      paths: Array.from({ length: MFD_TRACE_COUNT }, (_path, traceIndex) => {
        const path: unknown = Array.isArray(item.paths) ? item.paths[traceIndex] : undefined;
        if (typeof path === "string") {
          return path;
        }
        return graphIndex === 0 && traceIndex === 0 && typeof legacyPath === "string"
          ? legacyPath
          : (standard?.paths[traceIndex] ?? "");
      }),
      colors: Array.from({ length: MFD_TRACE_COUNT }, (_color, traceIndex) => {
        const color: unknown = Array.isArray(item.colors) ? item.colors[traceIndex] : undefined;
        return typeof color === "string" && color.length > 0
          ? color
          : MFD_GRAPH_COLORS[traceIndex]!;
      }),
      titles: Array.from({ length: MFD_TRACE_COUNT }, (_title, traceIndex) => {
        const title: unknown = Array.isArray(item.titles) ? item.titles[traceIndex] : undefined;
        return typeof title === "string" ? title : (standard?.titles[traceIndex] ?? "");
      }),
      units: Array.from({ length: MFD_TRACE_COUNT }, (_unit, traceIndex) => {
        const unit: unknown = Array.isArray(item.units) ? item.units[traceIndex] : undefined;
        return typeof unit === "string" ? unit : (standard?.units[traceIndex] ?? "");
      }),
    };
  });
}

export function mfdGraphGeometry(
  traces: readonly MFDTrace[],
  start: number,
  end: number,
  lockedRange?: MFDGraphRange,
):
  | {
      min: number;
      max: number;
      dataMin: number;
      dataMax: number;
      zeroY: number;
      paths: string[][];
    }
  | undefined {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return undefined;
  }
  const visible = traces.map((trace) => visibleSamples(trace.samples, start, end));
  const combined = visible.flat().sort((a, b) => a.time - b.time);
  const bounds = graphGeometry(combined, "value", end, 1, 0, {
    padZero: true,
    divisions: 10,
    windowMs: end - start,
  });
  if (!bounds) {
    return undefined;
  }
  let dataMin = 0;
  let dataMax = 0;
  for (const sample of combined) {
    const value = sample.values.value;
    if (typeof value === "number" && Number.isFinite(value)) {
      dataMin = Math.min(dataMin, value);
      dataMax = Math.max(dataMax, value);
    }
  }
  const largest = Math.max(Math.abs(bounds.min), Math.abs(bounds.max));
  const scale = largest === 0 ? 1 : largest;
  const min = bounds.min / scale;
  const max = bounds.max / scale;
  const paths = visible.map((samples) => {
    if (lockedRange) {
      return clippedPaths(samples, start, end, lockedRange);
    }
    const result: string[] = [];
    let path = "";
    let previousTime: number | undefined;
    const finish = (): void => {
      if (path) {
        result.push(path.includes(" L") ? path : `${path} L${path.slice(1)}`);
        path = "";
      }
    };
    for (const sample of samples) {
      const value = sample.values.value;
      if (
        sample.breakBefore === true ||
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        (previousTime != undefined && sample.time - previousTime > 3000)
      ) {
        finish();
        previousTime = undefined;
      }
      if (typeof value !== "number" || !Number.isFinite(value)) {
        continue;
      }
      const x = ((sample.time - start) / (end - start)) * 100;
      const y = 100 - ((value / scale - min) / (max - min)) * 100;
      path += `${path ? " L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
      previousTime = sample.time;
    }
    finish();
    return result;
  });
  return { min: bounds.min, max: bounds.max, dataMin, dataMax, zeroY: bounds.zeroY, paths };
}

export function clampMFDGraphWindow(
  end: number,
  duration: number,
  offset: number,
): { start: number; end: number; duration: number; offset: number } {
  const width = Math.max(250, Math.min(MFD_GRAPH_MAX_WINDOW_MS, duration));
  const shift = Math.max(0, Math.min(MFD_GRAPH_MAX_WINDOW_MS - width, offset));
  return { start: end - shift - width, end: end - shift, duration: width, offset: shift };
}

export function zoomMFDGraphWindow(
  end: number,
  duration: number,
  offset: number,
  factor: number,
  anchor: number,
): { start: number; end: number; duration: number; offset: number } {
  const current = clampMFDGraphWindow(end, duration, offset);
  const width = Math.max(250, Math.min(MFD_GRAPH_MAX_WINDOW_MS, current.duration * factor));
  const point = Math.max(0, Math.min(1, anchor));
  return clampMFDGraphWindow(end, width, current.offset + (1 - point) * (current.duration - width));
}
