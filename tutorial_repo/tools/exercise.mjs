// exercise.mjs: run the tests of an exercise.
//
//   npm run exercise            list the exercises
//   npm run exercise 2          test your exercises/e2-.../ files
//   npm run exercise 2 -- --solution    test the solution instead
//   npm run exercise all        test everything
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { root } from "./lib.mjs";

const args = process.argv.slice(2);
const solution = args.includes("--solution");
const wanted = args.find((arg) => !arg.startsWith("--"))?.replace(/^e/i, "");

const number = (name) => Number(name.match(/\d+/)[0]);
const names = readdirSync(path.join(root, "exercises"))
  .filter((name) => /^e\d/.test(name))
  .sort((a, b) => number(a) - number(b));
const selected =
  wanted === "all"
    ? names
    : names.filter((name) => name.startsWith(`e${wanted}-`));
if (!selected.length) {
  console.log(`Usage: npm run exercise <number>\n\n  ${names.join("\n  ")}`);
  process.exit(wanted ? 1 : 0);
}

const tests = selected.flatMap((name) =>
  readdirSync(path.join(root, "exercises", name))
    .filter((file) => file.endsWith(".test.ts"))
    .map((file) => path.join("exercises", name, file)),
);
console.log(
  `Testing ${solution ? "the solution of" : "your"} ${selected.join(", ")}\n`,
);
const { status } = spawnSync(
  process.execPath,
  ["--import", "tsx", "--test", ...tests],
  {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, USE_SOLUTION: solution ? "1" : "" },
  },
);
process.exit(status ?? 1);
