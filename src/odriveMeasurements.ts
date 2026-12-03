export const MEASUREMENT_AVERAGE_WINDOW_MS = 300;

const measurementFields = [
  "pos_estimate",
  "vel_estimate",
  "torque_target",
  "torque_estimate",
  "iq_setpoint",
  "iq_measured",
  "bus_voltage",
  "bus_current",
  "fet_temperature",
  "motor_temperature",
  "electrical_power",
  "mechanical_power",
] as const;

type MeasurementField = (typeof measurementFields)[number];
type MeasurementPoint = { time: number; value: number };
type MeasurementQueue = {
  points: MeasurementPoint[];
  head: number;
  sum: number;
  correction: number;
};
export type MeasurementHistory = {
  lastTime?: number;
  fields: Partial<Record<MeasurementField, MeasurementQueue>>;
};

export function newMeasurementHistory(): MeasurementHistory {
  return { fields: {} };
}

function addToSum(queue: MeasurementQueue, value: number): void {
  const next = queue.sum + value;
  if (Number.isFinite(next) && Number.isFinite(queue.sum)) {
    queue.correction +=
      Math.abs(queue.sum) >= Math.abs(value) ? queue.sum - next + value : value - next + queue.sum;
  }
  queue.sum = next;
}

export function smoothMeasurements(
  history: MeasurementHistory,
  time: number,
  values: Record<string, unknown>,
): Partial<Record<MeasurementField, number>> {
  if (!Number.isFinite(time)) {
    return {};
  }
  if (history.lastTime != undefined && time < history.lastTime) {
    history.fields = {};
  }
  history.lastTime = time;

  const smoothed: Partial<Record<MeasurementField, number>> = {};
  for (const field of measurementFields) {
    const value = values[field];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      delete history.fields[field];
      continue;
    }

    const queue = (history.fields[field] ??= { points: [], head: 0, sum: 0, correction: 0 });
    const { points } = queue;
    while (
      queue.head < points.length &&
      points[queue.head]!.time < time - MEASUREMENT_AVERAGE_WINDOW_MS
    ) {
      addToSum(queue, -points[queue.head]!.value);
      queue.head += 1;
    }
    if (queue.head === points.length) {
      queue.sum = 0;
      queue.correction = 0;
    }
    const last = points[points.length - 1];
    if (queue.head < points.length && last?.time === time) {
      addToSum(queue, -last.value);
      points[points.length - 1] = { time, value };
    } else {
      points.push({ time, value });
    }
    addToSum(queue, value);
    if (!Number.isFinite(queue.sum) || !Number.isFinite(queue.correction)) {
      queue.sum = points.slice(queue.head).reduce((sum, point) => sum + point.value, 0);
      queue.correction = 0;
    }
    const count = points.length - queue.head;
    smoothed[field] = (queue.sum + queue.correction) / count;
    if (queue.head >= count) {
      queue.points = points.slice(queue.head);
      queue.head = 0;
    }
  }
  return smoothed;
}
