// run.mjs: run a lesson snapshot or your own agent.
//
//   npm run step 05            the snapshot of lesson 05
//   npm run my                 your code in my-agent/
//   npm run my -- --cli        the terminal version, also after lesson 11
//
// Everything runs from the course folder, so all lessons share .env and workspace/.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { ensureElectron } from "./get-electron.mjs";
import { bin, findLesson, root } from "./lib.mjs";

const [kind, ...rest] = process.argv.slice(2);
const folder =
  kind === "my" ? "my-agent" : path.join("steps", findLesson(rest.shift()));
const forceCli = rest.includes("--cli");
const args = rest.filter((arg) => arg !== "--cli");

const hasWindow = existsSync(path.join(root, folder, "src/main/index.ts"));
const env = { ...process.env };
let command;

if (hasWindow && !forceCli) {
  if (!ensureElectron()) process.exit(1);
  // Some editors set this variable in their terminals. It turns Electron into plain Node.
  delete env.ELECTRON_RUN_AS_NODE;
  env.ELECTRON_ENTRY = path.join(root, folder);
  command = [bin("electron-vite/bin/electron-vite.js"), "dev", folder, ...args];
} else {
  const entry = path.join(root, folder, "src/cli.ts");
  if (!existsSync(entry)) {
    console.error(
      `${path.relative(root, entry)} does not exist yet. Start with lesson 01.`,
    );
    process.exit(1);
  }
  command = [bin("tsx/dist/cli.mjs"), entry, ...args];
}

const child = spawn(process.execPath, command, {
  cwd: root,
  env,
  stdio: "inherit",
});
child.on("exit", (code) => process.exit(code ?? 1));
process.on("SIGINT", () => {}); // Ctrl+C goes to the child; wait for it to finish
