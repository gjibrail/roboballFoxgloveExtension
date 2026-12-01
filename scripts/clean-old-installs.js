const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const packageJson = require("../package.json");
const normalizePublisher = (publisher) => publisher.toLowerCase().replace(/\W+/g, "");
const publisher = normalizePublisher(packageJson.publisher);
const currentDirectory = `${publisher}.${packageJson.name}-${packageJson.version}`;
const extensionsDirectory = path.join(os.homedir(), ".foxglove-studio", "extensions");

if (fs.existsSync(extensionsDirectory)) {
  for (const entry of fs.readdirSync(extensionsDirectory, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === currentDirectory) {
      continue;
    }

    const extensionDirectory = path.join(extensionsDirectory, entry.name);
    const manifestPath = path.join(extensionDirectory, "package.json");
    if (!fs.existsSync(manifestPath)) {
      continue;
    }

    const installedPackage = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    if (
      installedPackage.name === packageJson.name &&
      normalizePublisher(installedPackage.publisher ?? "") === publisher
    ) {
      fs.rmSync(extensionDirectory, { recursive: true, force: true });
      console.log(`Removed previous Foxglove install ${entry.name}`);
    }
  }
}