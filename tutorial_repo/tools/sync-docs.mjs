// sync-docs.mjs: copy code from steps/ into the handouts, so both languages always show
// code that was really tested. Never edit code inside a handout: edit steps/ and run
//
//   npm run docs                       update handouts and slides
//   node tools/sync-docs.mjs --check   only report what is out of date
//
// Markers in a handout:
//   <!-- code 05 src/agent/loop.ts -->          the whole file of lesson 05
//   <!-- diff 06 src/agent/loop.ts -->          what changed since the lesson before
//   <!-- end -->                                end of the generated part
//   <!-- copy 11 src/styles.css -->             not shown; the text says to copy the file
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { lessons, root } from "./lib.mjs";

const onlyCheck = process.argv.includes("--check");
const all = lessons();
const read = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");

function lessonFile(number, file, where) {
  const name = all.find((lesson) => lesson.startsWith(number));
  const full = path.join(root, "steps", name ?? number, file);
  if (!existsSync(full))
    throw new Error(`${where}: there is no steps/${name ?? number}/${file}`);
  return { name, full };
}

function code(number, file, where) {
  const { full } = lessonFile(number, file, where);
  const language = path.extname(file).slice(1);
  return `\`\`\`${language}\n${read(full).trimEnd()}\n\`\`\``;
}

function diff(number, file, where) {
  const { name, full } = lessonFile(number, file, where);
  const before = path.join(root, "steps", all[all.indexOf(name) - 1], file);
  if (!existsSync(before))
    throw new Error(`${where}: ${file} is new in lesson ${number}, use "code"`);
  const { stdout } = spawnSync(
    "git",
    [
      "diff",
      "--no-index",
      "--no-color",
      "--no-ext-diff",
      "--ignore-cr-at-eol",
      "--unified=2",
      before,
      full,
    ],
    { encoding: "utf8", cwd: root },
  );
  const start = stdout.indexOf("\n@@");
  if (start < 0)
    throw new Error(`${where}: ${file} did not change in lesson ${number}`);
  const lines = stdout
    .slice(start + 1)
    .trimEnd()
    .split("\n")
    .map((line) => (line.startsWith("@@") ? "@@" : line.trimEnd()))
    .filter((line) => !line.startsWith("\\ No newline"));
  if (lines[0] === "@@") lines.shift(); // the first marker says nothing
  return `\`\`\`diff\n${lines.join("\n")}\n\`\`\``;
}

const marker = /<!-- (code|diff) (\d\d) (\S+) -->\n[^]*?<!-- end -->/g;
let problems = 0;
const used = new Map(); // language -> set of "05 src/cli.ts"

for (const language of ["en", "ko"]) {
  const folder = path.join(root, "handouts", language);
  if (!existsSync(folder)) continue;
  const seen = new Set();
  used.set(language, seen);
  for (const name of readdirSync(folder).filter((file) =>
    file.endsWith(".md"),
  )) {
    const file = path.join(folder, name);
    const where = `handouts/${language}/${name}`;
    const old = read(file);
    const opened = old.match(/<!-- (code|diff) /g)?.length ?? 0;
    const closed = old.match(/<!-- end -->/g)?.length ?? 0;
    if (opened !== closed)
      throw new Error(`${where}: ${opened} markers but ${closed} "end"`);
    const next = old.replace(marker, (_all, kind, number, source) => {
      seen.add(`${kind} ${number} ${source}`);
      const block =
        kind === "code"
          ? code(number, source, where)
          : diff(number, source, where);
      return `<!-- ${kind} ${number} ${source} -->\n${block}\n<!-- end -->`;
    });
    for (const [, number, source] of old.matchAll(
      /<!-- copy (\d\d) (\S+) -->/g,
    )) {
      lessonFile(number, source, where);
      seen.add(`code ${number} ${source}`);
    }
    if (next === old) continue;
    problems++;
    if (onlyCheck) console.error(`out of date: ${where}`);
    else {
      writeFileSync(file, next);
      console.log(`updated ${where}`);
    }
  }
}

// Every new or changed source file of every lesson must appear in both languages.
const walk = (folder) =>
  readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path
        .relative(folder, path.join(entry.parentPath, entry.name))
        .replaceAll("\\", "/"),
    )
    .filter(
      (file) =>
        !/^(out|dist|node_modules)\/|^tsconfig\.json$|\.png$/.test(file),
    );
let uncovered = 0;
all.forEach((lesson, index) => {
  for (const file of walk(path.join(root, "steps", lesson))) {
    const before = index && path.join(root, "steps", all[index - 1], file);
    const isNew = !before || !existsSync(before);
    const now = read(path.join(root, "steps", lesson, file));
    if (!isNew && read(before) === now) continue;
    for (const [language, seen] of used) {
      const number = lesson.slice(0, 2);
      if (
        seen.has(`code ${number} ${file}`) ||
        seen.has(`diff ${number} ${file}`)
      )
        continue;
      uncovered++;
      console.error(
        `handouts/${language}: ${isNew ? "new" : "changed"} file is not shown: ${number} ${file}`,
      );
    }
  }
});

if (uncovered || (onlyCheck && problems)) process.exitCode = 1;
else console.log(onlyCheck ? "Handouts are up to date" : "Handouts done");
