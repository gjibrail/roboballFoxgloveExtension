const fs = require("node:fs");
const path = require("node:path");

const packageJson = require("../package.json");
const publisher = packageJson.publisher.toLowerCase().replace(/\W+/g, "");
const archivePrefix = `${publisher}.${packageJson.name}-`;
const currentArchive = `${archivePrefix}${packageJson.version}.foxe`;
const projectDirectory = path.resolve(__dirname, "..");

for (const filename of fs.readdirSync(projectDirectory)) {
  if (
    filename.startsWith(archivePrefix) &&
    filename.endsWith(".foxe") &&
    filename !== currentArchive
  ) {
    fs.unlinkSync(path.join(projectDirectory, filename));
    console.log(`Removed previous package ${filename}`);
  }
}