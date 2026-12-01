const { spawnSync } = require("node:child_process");
const path = require("node:path");

if (process.platform !== "win32") {
  console.log("Window refresh is only supported on Windows; press Ctrl+R in Foxglove.");
  process.exit(0);
}

const script = path.join(__dirname, "refresh-foxglove.ps1");
spawnSync(
  "powershell.exe",
  ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script],
  { stdio: "inherit" },
);

// A failed refresh should never fail the package step.
process.exit(0);
