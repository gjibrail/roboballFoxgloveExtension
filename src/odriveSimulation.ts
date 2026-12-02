export type Scenario = "running" | "idle" | "error" | "noData";

type ControllerStatus = {
  pos_estimate: number;
  vel_estimate: number;
  torque_target: number;
  torque_estimate: number;
  iq_setpoint: number;
  iq_measured: number;
  active_errors: number;
  axis_state: number;
  procedure_result: number;
};

export function sampleStatus(
  scenario: Scenario,
  error: number,
  elapsed: number,
  index: number,
  mode: "animated" | "static",
): ControllerStatus | "waiting" {
  if (scenario === "noData") {
    return "waiting";
  }
  const running = scenario === "running";
  const phase = elapsed / 1000 + index;
  const motionPhase = (elapsed / 1000) * 0.7 + index;
  const speed = running
    ? mode === "animated"
      ? 2.1 * Math.cos(motionPhase)
      : 2 + Math.sin(phase) * 0.25
    : 0;
  const torque = running
    ? mode === "animated"
      ? 0.5 * Math.sin(motionPhase * 0.8)
      : 0.5 + Math.sin(phase) * 0.1
    : 0;
  const measuredTorque =
    running && mode === "animated" ? 0.475 * Math.sin(motionPhase * 0.8 - 0.15) : torque * 0.95;
  return {
    pos_estimate: running
      ? mode === "animated"
        ? 3 * Math.sin(motionPhase)
        : (elapsed / 1000) * speed
      : 0,
    vel_estimate: speed,
    torque_target: torque,
    torque_estimate: measuredTorque,
    iq_setpoint: running ? (mode === "animated" ? torque * 5 : 2.5) : 0,
    iq_measured: running ? (mode === "animated" ? measuredTorque * 5 : 2.4) : 0,
    active_errors: error,
    axis_state: running ? 8 : 1,
    procedure_result: 0,
  };
}

export function sampleODriveStatus(
  controller: ControllerStatus | "waiting",
  elapsed: number,
  index: number,
  mode: "animated" | "static",
): Record<string, number> | "waiting" {
  if (controller === "waiting") {
    return controller;
  }
  const variation = Math.sin(elapsed / 1000 + index);
  const running = controller.axis_state === 8;
  const voltage = 48 + variation * 0.3;
  const current = running
    ? mode === "animated"
      ? 4 * Math.sin(((elapsed / 1000) * 0.7 + index) * 0.8 + 0.4)
      : 4 + variation * 0.5
    : 0;
  return {
    bus_voltage: voltage,
    bus_current: current,
    fet_temperature: 34 + index + variation,
    motor_temperature: 38 + index + variation,
    active_errors: controller.active_errors,
    disarm_reason: 0,
    electrical_power: running ? (mode === "animated" ? voltage * current : 190 + variation) : 0,
    mechanical_power: running
      ? mode === "animated"
        ? controller.torque_estimate * controller.vel_estimate * 2 * Math.PI
        : 175 + variation
      : 0,
  };
}
