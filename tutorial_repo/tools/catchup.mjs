// catchup.mjs: replace the code in my-agent/ with the snapshot of a lesson.
// Your own version is never deleted: it moves to my-agent-backup-<time>/.
//
//   npm run catchup 05      continue as if you had just finished lesson 05
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
} from "node:fs";
import path from "node:path";
import { findLesson, root } from "./lib.mjs";

const lesson = findLesson(process.argv[2]);
const from = path.join(root, "steps", lesson);
const mine = path.join(root, "my-agent");

// README and tsconfig belong to the folder, not to a lesson.
const keep = new Set(["README.md", "README.ko.md", "tsconfig.json"]);
const code = existsSync(mine)
  ? readdirSync(mine).filter((name) => !keep.has(name))
  : [];

if (code.length) {
  const time = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const backup = path.join(root, `my-agent-backup-${time}`);
  mkdirSync(backup);
  try {
    for (const name of code)
      renameSync(path.join(mine, name), path.join(backup, name));
  } catch (err) {
    console.error(
      `Could not move your files: ${err.message}\n` +
        `Close your running agent and try again. Files already moved are in ${path.basename(backup)}/`,
    );
    process.exit(1);
  }
  console.log(`Your version is now in ${path.basename(backup)}/`);
}
const skip = new Set(["tsconfig.json", "out", "dist", "node_modules"]);
for (const name of readdirSync(from).filter((name) => !skip.has(name))) {
  cpSync(path.join(from, name), path.join(mine, name), { recursive: true });
}
console.log(
  `my-agent/ now contains lesson ${lesson}. Start it with: npm run my`,
);
