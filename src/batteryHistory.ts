import { BatteryCall } from "./batteryConfiguration";
import { registerRequest, registerResponse } from "./batteryService";

export type StoredBatteryEvent = { slot: number; timestamp: number; id: number };
export type BatteryStatistic = { name: string; value: number | string; unit: string };

const eventNames: Readonly<Record<number, string>> = {
  0x02: "Under-voltage",
  0x03: "Over-voltage",
  0x04: "Over-temperature",
  0x05: "Discharge over-current",
  0x06: "Charge over-current",
  0x07: "Regeneration over-current",
  0x0a: "Low temperature",
  0x0b: "Charger switch error",
  0x0c: "Load switch error",
  0x0d: "Single-port switch error",
  0x0e: "Current sensor disconnected / restart",
  0x0f: "Current sensor connected / restart",
  0x31: "Fully discharged",
  0x37: "Low charging temperature",
  0x38: "Charger voltage high",
  0x39: "Charger voltage low",
  0x61: "System started",
  0x62: "Charging started",
  0x63: "Charging done",
  0x64: "Charger connected",
  0x65: "Charger disconnected",
  0x66: "Dual-port mode",
  0x67: "Single-port mode",
  0x73: "Temperature recovered",
  0x74: "Charging temperature recovered",
  0x75: "Low temperature recovered",
  0x76: "Charge current recovered",
  0x77: "Discharge current recovered",
  0x78: "Regeneration current recovered",
  0x79: "Over-voltage recovered",
  0x7a: "Discharged voltage recovered",
  0x7b: "Under-voltage recovered",
  0x7c: "Current sensor connected",
  0x7d: "Current sensor disconnected",
};

export function storedBatteryEventName(id: number): string {
  return eventNames[id] ?? `Unknown event 0x${id.toString(16).toUpperCase().padStart(2, "0")}`;
}

export function formatBmsTime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
  return `${days > 0 ? `${days}d ` : ""}${clock}`;
}

export function decodeStoredBatteryEvents(
  words: ReadonlyMap<number, number>,
): StoredBatteryEvent[] {
  const events: StoredBatteryEvent[] = [];
  for (let slot = 0; slot < 49; slot++) {
    const low = words.get(200 + slot * 2);
    const high = words.get(201 + slot * 2);
    if (low == undefined || high == undefined) {
      throw new Error(`Event ${slot} is incomplete.`);
    }
    if (low !== 0 || high !== 0) {
      events.push({ slot, timestamp: low + (high & 0xff) * 65536, id: high >>> 8 });
    }
  }
  return events.sort((left, right) => right.timestamp - left.timestamp);
}

async function readWords(
  service: string,
  addresses: readonly number[],
  call: BatteryCall,
  shouldContinue: () => boolean,
): Promise<Map<number, number>> {
  const words = new Map<number, number>();
  for (const address of addresses) {
    if (!shouldContinue()) {
      throw new Error("Read stopped.");
    }
    words.set(address, registerResponse(await call(service, registerRequest(address))));
  }
  if (!shouldContinue()) {
    throw new Error("Read stopped.");
  }
  return words;
}

export async function readStoredBatteryEvents(
  service: string,
  call: BatteryCall,
  shouldContinue: () => boolean,
): Promise<StoredBatteryEvent[]> {
  const addresses = Array.from({ length: 98 }, (_, index) => 200 + index);
  // The service exposes individual words, not an atomic event-block read.
  const first = await readWords(service, addresses, call, shouldContinue);
  const second = await readWords(service, addresses, call, shouldContinue);
  if (addresses.some((address) => first.get(address) !== second.get(address))) {
    throw new Error("Events changed during the read. Refresh to try again.");
  }
  return decodeStoredBatteryEvents(second);
}

export function decodeBatteryStatistics(words: ReadonlyMap<number, number>): BatteryStatistic[] {
  const word = (address: number): number => {
    const value = words.get(address);
    if (value == undefined) {
      throw new Error(`Statistic ${address} is missing.`);
    }
    return value;
  };
  const signedByte = (value: number): number => (value >= 128 ? value - 256 : value);
  const resets = [
    "Unknown",
    "Low power",
    "Window watchdog",
    "Independent watchdog",
    "Software",
    "Power on",
    "Pin",
    "Option bytes",
  ];
  const wakeups = ["Charger", "Ignition", "Discharge", "UART"];
  return [
    { name: "Total Distance", value: (word(100) + word(101) * 65536) * 0.01, unit: "km" },
    { name: "Max Discharge Current", value: word(102) * 0.1, unit: "A" },
    { name: "Max Charge Current", value: word(103) * 0.1, unit: "A" },
    { name: "Max Cell Disbalance", value: word(104) * 0.1, unit: "mV" },
    ...(
      [
        [105, "Under-Voltage Count"],
        [106, "Over-Voltage Count"],
        [107, "Discharge Over-Current Count"],
        [108, "Charge Over-Current Count"],
        [109, "Over-Temperature Count"],
        [111, "Charging Count"],
        [112, "Full Charge Count"],
      ] as const
    ).map(([address, name]) => ({ name, value: word(address), unit: "" })),
    { name: "Min Pack Temp", value: signedByte(word(113) & 0xff), unit: "C" },
    { name: "Max Pack Temp", value: signedByte(word(113) >>> 8), unit: "C" },
    {
      name: "Last Reset",
      value: resets[word(114) & 0xff] ?? `Unknown (${word(114) & 0xff})`,
      unit: "",
    },
    {
      name: "Last Wakeup",
      value: wakeups[word(114) >>> 8] ?? `Unknown (${word(114) >>> 8})`,
      unit: "",
    },
    {
      name: "Last Cleared / BMS Time",
      value: formatBmsTime(word(116) + word(117) * 65536),
      unit: "",
    },
  ];
}

export async function readStoredBatteryStatistics(
  service: string,
  call: BatteryCall,
  shouldContinue: () => boolean,
): Promise<BatteryStatistic[]> {
  const addresses = [
    100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 111, 112, 113, 114, 116, 117,
  ];
  const words = await readWords(service, addresses, call, shouldContinue);
  for (const pair of [
    [100, 101],
    [116, 117],
  ] as const) {
    const verified = await readWords(service, pair, call, shouldContinue);
    if (pair.some((address) => words.get(address) !== verified.get(address))) {
      throw new Error("Statistics changed during the read. Refresh to try again.");
    }
  }
  return decodeBatteryStatistics(words);
}
