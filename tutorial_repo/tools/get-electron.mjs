// get-electron.mjs: download the Electron program (about 120 MB) if it is missing.
// Runs after "npm install". A blocked download is only a warning here, because
// lessons 01 to 10 do not need Electron.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const electron = path.resolve(import.meta.dirname, "../node_modules/electron");

export function ensureElectron() {
  const marker = path.join(electron, "path.txt");
  const installed = () =>
    existsSync(marker) &&
    existsSync(path.join(electron, "dist", readFileSync(marker, "utf8")));
  if (installed()) return true;
  console.log("Downloading Electron (about 120 MB, only once)...");
  spawnSync(process.execPath, [path.join(electron, "install.js")], {
    stdio: "inherit",
  });
  return installed();
}

if (process.argv[1] === fileURLToPath(import.meta.url) && !ensureElectron()) {
  console.warn(
    "\nElectron was not downloaded. Lessons 01 to 10 work without it.\n" +
      "Before lesson 11, run this again on another network:  node tools/get-electron.mjs\n",
  );
}
