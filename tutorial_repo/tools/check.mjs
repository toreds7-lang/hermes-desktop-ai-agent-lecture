// check.mjs: for instructors. Run this after changing anything in the course.
//
//   npm run check               types, all lessons, exercise solutions, handouts, slides
//   npm run check -- --quick    the same without opening windows
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { bin, lessons, root } from "./lib.mjs";

const quick = process.argv.includes("--quick");
const tsc = bin("typescript/bin/tsc");
const projects = [
  ...lessons().map((name) => path.join("steps", name)),
  "exercises",
  "solutions",
];

const jobs = [
  ...projects.map((project) => [`types: ${project}`, [tsc, "-p", project]]),
  ["exercise solutions", ["tools/exercise.mjs", "all", "--solution"]],
  ["handouts match the code", ["tools/sync-docs.mjs", "--check"]],
  ["slides match the code", ["tools/build-slides.mjs", "--check"]],
];
// These start many programs themselves, so they run alone.
const heavy = [
  ["terminal lessons", ["tools/smoke.mjs"]],
  ...(quick ? [] : [["window lessons", ["tools/smoke-gui.mjs"]]]),
];

const failures = [];
function run([label, args]) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { cwd: root });
    let text = "";
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (piece) => (text += piece));
    child.on("close", (code) => {
      console.log(`${code === 0 ? "ok  " : "FAIL"} ${label}`);
      if (code !== 0)
        failures.push(`--- ${label}\n${text.trim().slice(-4000)}`);
      resolve();
    });
  });
}

const queue = [...jobs];
await Promise.all(
  Array.from({ length: Math.min(4, os.availableParallelism()) }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await run(job);
  }),
);
for (const job of heavy) await run(job);

if (failures.length) console.error(`\n${failures.join("\n\n")}`);
console.log(
  failures.length
    ? `\n${failures.length} checks failed`
    : "\nAll checks passed",
);
process.exitCode = failures.length ? 1 : 0;
