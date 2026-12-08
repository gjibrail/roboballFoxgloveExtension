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
