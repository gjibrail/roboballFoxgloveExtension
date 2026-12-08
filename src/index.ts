import { ExtensionContext } from "@foxglove/extension";

import { initBatteryPanel } from "./BatteryPanel";
import { initControllerPanel } from "./ControllerPanel";
import { initESTOPPanel } from "./ESTOPPanel";
import { initMFDPanel } from "./MFDPanel";
import { initODrivePanel } from "./ODrivePanel";

export function activate(extensionContext: ExtensionContext): void {
  extensionContext.registerPanel({ name: "ESTOP", initPanel: initESTOPPanel });
  extensionContext.registerPanel({ name: "CONTROLLER", initPanel: initControllerPanel });
  extensionContext.registerPanel({ name: "BATTERY", initPanel: initBatteryPanel });
  extensionContext.registerPanel({ name: "ODRIVE", initPanel: initODrivePanel });
  extensionContext.registerPanel({ name: "MFD", initPanel: initMFDPanel });
}
