export const MFD_GRAPH_SIMULATION_OPTIONS = [
  { value: "none", label: "Off", unit: "" },
  { value: "pitchAngleCommand", label: "Pitch Angle CMD (rad)", unit: "rad" },
  { value: "pitchAngle", label: "Pitch Angle (rad)", unit: "rad" },
  { value: "driveVelocityCommand", label: "Drive Velocity CMD (rad/s)", unit: "rad/s" },
  { value: "driveVelocity", label: "Drive Velocity (rad/s)", unit: "rad/s" },
  { value: "pipeAngleCommand", label: "Pipe Angle CMD (rad)", unit: "rad" },
  { value: "pipeAngle", label: "Pipe Angle (rad)", unit: "rad" },
  { value: "pendAngleCommand", label: "Pend Angle CMD (rad)", unit: "rad" },
  { value: "pendAngle", label: "Pend Angle (rad)", unit: "rad" },
  { value: "driveTorque", label: "Drive Torque (Nm)", unit: "Nm" },
  { value: "steerTorque", label: "Steer Torque (Nm)", unit: "Nm" },
  { value: "speed", label: "Speed (mph)", unit: "mph" },
  { value: "angle", label: "Drive / Steer Angle (degrees)", unit: "deg" },
  { value: "angleCommand", label: "Angle Command (degrees)", unit: "deg" },
  { value: "temp", label: "Temperature (°C)", unit: "°C" },
  { value: "cpuTemp", label: "CPU Temperature (°C)", unit: "°C" },
  { value: "gear", label: "Gear", unit: "" },
  { value: "pressure", label: "Pressure (psi)", unit: "psi" },
  { value: "voltage", label: "Voltage (V)", unit: "V" },
  { value: "current", label: "Current (A)", unit: "A" },
] as const;

export type MFDGraphSimulationSource = (typeof MFD_GRAPH_SIMULATION_OPTIONS)[number]["value"];

export function savedMFDGraphSimulationSources(saved: unknown): MFDGraphSimulationSource[][] {
  const defaults: MFDGraphSimulationSource[][] = [
    ["pitchAngleCommand", "pitchAngle", "driveVelocityCommand", "driveVelocity"],
    ["pipeAngleCommand", "pipeAngle", "pendAngleCommand", "pendAngle"],
    ["driveTorque", "steerTorque", "none", "none"],
  ];
  const savedGraphs: unknown[] = Array.isArray(saved) ? saved : [];
  return Array.from({ length: 3 }, (_, graph) => {
    const savedTraces: unknown[] = Array.isArray(savedGraphs[graph]) ? savedGraphs[graph] : [];
    return defaults[graph]!.map((fallback, trace) => {
      const source = savedTraces[trace];
      return (
        MFD_GRAPH_SIMULATION_OPTIONS.find((option) => option.value === source)?.value ?? fallback
      );
    });
  });
}

export function sampleMFDGraphSignals(
  elapsedMs: number,
): Record<Exclude<MFDGraphSimulationSource, "none">, number> {
  const phase = elapsedMs / 1600;
  return {
    ...sampleMFDGauges(elapsedMs),
    pitchAngleCommand: 0.25 * Math.sin(phase),
    pitchAngle: 0.23 * Math.sin(phase - 0.18),
    driveVelocityCommand: 2 * Math.sin(phase * 0.6),
    driveVelocity: 1.9 * Math.sin(phase * 0.6 - 0.12),
    pipeAngleCommand: 0.8 * Math.sin(phase * 0.7),
    pipeAngle: 0.76 * Math.sin(phase * 0.7 - 0.15),
    pendAngleCommand: 1.2 * Math.sin(phase * 0.9 + 0.7),
    pendAngle: 1.14 * Math.sin(phase * 0.9 + 0.55),
    driveTorque: 1.5 * Math.sin(phase * 0.6 + 0.35),
    steerTorque: 0.9 * Math.sin(phase * 0.9 + 1.05),
  };
}

export function sampleMFDGauges(elapsedMs: number): {
  cpuTemp: number;
  gear: number;
  temp: number;
  angle: number;
  angleCommand: number;
  speed: number;
  pressure: number;
  voltage: number;
  current: number;
} {
  const phase = elapsedMs / 4000;
  const wave = (offset: number): number => (1 + Math.sin(phase + offset)) / 2;
  return {
    cpuTemp: 20 + 99 * wave(0),
    gear: Math.round(11 * wave(1)),
    temp: -20 + 77 * wave(1.5),
    angle: -100 + 245 * wave(2.5),
    angleCommand: -100 + 245 * wave(2.5 + 0.25),
    speed: 33 * wave(2),
    pressure: 7.7 * wave(3),
    voltage: 79.2 * wave(4),
    current: 55 * wave(5),
  };
}
