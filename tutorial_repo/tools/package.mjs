// package.mjs: build an installer.
//
//   npm run package             your app in my-agent/
//   npm run package 20          the finished snapshot
//   npm run package -- --dir    only the unpacked app, without an installer (faster)
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { ensureElectron } from "./get-electron.mjs";
import { bin, findLesson, root } from "./lib.mjs";

const args = process.argv.slice(2);
const onlyFolder = args.includes("--dir");
const lesson = args.find((arg) => /^\d/.test(arg));
const folder = lesson ? path.join("steps", findLesson(lesson)) : "my-agent";

if (!existsSync(path.join(root, folder, "electron-builder.yml"))) {
  console.error(
    `${folder} has no electron-builder.yml yet. It comes in lesson 20.`,
  );
  process.exit(1);
}
if (!ensureElectron()) process.exit(1);

function run(script, ...params) {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const { status } = spawnSync(process.execPath, [bin(script), ...params], {
    cwd: root,
    env,
    stdio: "inherit",
  });
  if (status !== 0) process.exit(status ?? 1);
}

const { version } = JSON.parse(
  readFileSync(bin("electron/package.json"), "utf8"),
);
run("electron-vite/bin/electron-vite.js", "build", folder);
run(
  "electron-builder/cli.js",
  "--projectDir",
  folder,
  `--config.electronVersion=${version}`,
  "--publish=never",
  ...(onlyFolder ? ["--dir"] : []),
);
console.log(`\nDone. Look in ${path.join(folder, "dist")}`);
