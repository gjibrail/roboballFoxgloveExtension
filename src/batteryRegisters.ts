export type BatterySetting = {
  address: number;
  name: string;
  group: "Cell" | "System";
  type: "uint16" | "int16";
  scale: number;
  unit: string;
  minimum: number;
  maximum: number;
  writable: boolean;
  mask?: number;
};

// TinyBMS s516 protocol Revision C, sections 3.4-3.5, pages 24-25.
export const batterySettings: readonly BatterySetting[] = [
  {
    address: 300,
    name: "Fully Charged V",
    group: "Cell",
    type: "uint16",
    scale: 0.001,
    unit: "V",
    minimum: 1.2,
    maximum: 4.5,
    writable: true,
  },
  {
    address: 304,
    name: "Charge Finished Current",
    group: "Cell",
    type: "uint16",
    scale: 0.001,
    unit: "A",
    minimum: 0.1,
    maximum: 5,
    writable: true,
  },
  {
    address: 301,
    name: "Fully Discharged V",
    group: "Cell",
    type: "uint16",
    scale: 0.001,
    unit: "V",
    minimum: 1,
    maximum: 3.5,
    writable: true,
  },
  {
    address: 303,
    name: "Early Balancing",
    group: "Cell",
    type: "uint16",
    scale: 0.001,
    unit: "V",
    minimum: 1,
    maximum: 4.5,
    writable: true,
  },
  {
    address: 308,
    name: "Allowed Disbalance",
    group: "Cell",
    type: "uint16",
    scale: 1,
    unit: "mV",
    minimum: 15,
    maximum: 100,
    writable: true,
  },
  {
    address: 307,
    name: "Number of Cells",
    group: "Cell",
    type: "uint16",
    scale: 1,
    unit: "",
    minimum: 4,
    maximum: 16,
    writable: true,
  },
  {
    address: 306,
    name: "Capacity",
    group: "Cell",
    type: "uint16",
    scale: 0.01,
    unit: "Ah",
    minimum: 0.1,
    maximum: 655,
    writable: true,
  },
  {
    address: 328,
    name: "Manual SOC",
    group: "Cell",
    type: "uint16",
    scale: 0.002,
    unit: "%",
    minimum: 0,
    maximum: 100,
    writable: true,
  },
  {
    address: 315,
    name: "Over V Cutoff",
    group: "System",
    type: "uint16",
    scale: 0.001,
    unit: "V",
    minimum: 1.2,
    maximum: 4.5,
    writable: true,
  },
  {
    address: 316,
    name: "Under V Cutoff",
    group: "System",
    type: "uint16",
    scale: 0.001,
    unit: "V",
    minimum: 0.8,
    maximum: 3.5,
    writable: true,
  },
  {
    address: 317,
    name: "Discharge Over-Current Cutoff",
    group: "System",
    type: "uint16",
    scale: 1,
    unit: "A",
    minimum: 1,
    maximum: 750,
    writable: true,
  },
  {
    address: 318,
    name: "Charge Over-Current Cutoff",
    group: "System",
    type: "uint16",
    scale: 1,
    unit: "A",
    minimum: 1,
    maximum: 750,
    writable: true,
  },
  {
    address: 319,
    name: "Over Temp Cutoff",
    group: "System",
    type: "int16",
    scale: 1,
    unit: "C",
    minimum: 20,
    maximum: 90,
    writable: true,
  },
  {
    address: 320,
    name: "Under Temp Cutoff",
    group: "System",
    type: "int16",
    scale: 1,
    unit: "C",
    minimum: -40,
    maximum: 10,
    writable: true,
  },
  {
    address: 332,
    name: "Automatic Recovery",
    group: "System",
    type: "uint16",
    scale: 1,
    unit: "s",
    minimum: 1,
    maximum: 30,
    writable: true,
    mask: 0xff,
  },
];

export function decodeBatterySetting(setting: BatterySetting, raw: number): number {
  if (!Number.isInteger(raw) || raw < 0 || raw > 65535) {
    throw new Error("Invalid register word.");
  }
  const word = raw & (setting.mask ?? 0xffff);
  return (setting.type === "int16" && word >= 32768 ? word - 65536 : word) * setting.scale;
}

export function encodeBatterySetting(setting: BatterySetting, input: string): number {
  if (!setting.writable) {
    throw new Error(`${setting.name} is read-only.`);
  }
  if (!/^-?\d+(?:\.\d+)?$/.test(input.trim())) {
    throw new Error("Enter a decimal value.");
  }
  const value = Number(input);
  if (!Number.isFinite(value) || value < setting.minimum || value > setting.maximum) {
    throw new Error(`Allowed range: ${setting.minimum} to ${setting.maximum} ${setting.unit}.`);
  }
  const scaled = value / setting.scale;
  const integer = Math.round(scaled);
  if (Math.abs(scaled - integer) > 1e-8) {
    throw new Error(`Use increments of ${setting.scale} ${setting.unit}.`);
  }
  if (
    integer < (setting.type === "int16" ? -32768 : 0) ||
    integer > (setting.type === "int16" ? 32767 : (setting.mask ?? 65535))
  ) {
    throw new Error("Value is outside the register type range.");
  }
  return integer < 0 ? integer + 65536 : integer;
}

export function mergeBatterySetting(
  setting: BatterySetting,
  baseline: number,
  encoded: number,
): number {
  const mask = setting.mask ?? 0xffff;
  return (baseline & (0xffff ^ mask)) | (encoded & mask);
}

export function settingText(setting: BatterySetting, raw: number): string {
  return String(Number(decodeBatterySetting(setting, raw).toFixed(3)));
}

// Developer samples, never hardware defaults.
export const simulatedBatteryWords = new Map<number, number>([
  [300, 3600],
  [301, 3000],
  [303, 3300],
  [304, 200],
  [306, 1000],
  [307, 10],
  [308, 15],
  [315, 3650],
  [316, 2500],
  [317, 100],
  [318, 50],
  [319, 60],
  [320, 0],
  [328, 25000],
  [332, 0xab05],
  [501, 18],
  [502, 123],
  [100, 12345],
  [101, 0],
  [102, 200],
  [103, 100],
  [104, 150],
  [105, 2],
  [106, 0],
  [107, 1],
  [108, 0],
  [109, 0],
  [111, 12],
  [112, 8],
  [113, 0x23fb],
  [114, 0x0104],
  [116, 3600],
  [117, 0],
  ...Array.from({ length: 98 }, (_, index): [number, number] => [200 + index, 0]),
  [200, 7200],
  [201, 0x6200],
  [202, 3600],
  [203, 0x0200],
]);
