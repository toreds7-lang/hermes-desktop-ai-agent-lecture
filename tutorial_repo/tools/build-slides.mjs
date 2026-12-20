// build-slides.mjs: turn slides/src/*.md into slides that open in any browser.
//
//   npm run docs                          update handouts and slides
//   node tools/build-slides.mjs --check   only report what is out of date
//
// How to write a slide (see slides/src/day1.en.md for examples):
//   --- [title|section|lab]        starts a new slide
//   Kicker: small text             above the title
//   Checkpoint: text               the green box at the bottom of a lab
//   Note: text                     everything after this is for the speaker only
//   > text                         a highlighted box; "> !" makes it a warning
//   ::: row [wide-left]            columns, separated by |||, closed by :::
//   <!-- diagram loop -->          slides/src/diagrams/loop.svg
//   <!-- shot 13-tool-cards.png --> a picture from handouts/images
//   ```ts 05 src/agent/loop.ts sm  code from lesson 05. Every line must exist there, in
//                                  this order. A line with only … skips some lines.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { marked } from "marked";
import { lessons, root } from "./lib.mjs";

const onlyCheck = process.argv.includes("--check");
const source = path.join(root, "slides", "src");
const read = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const escape = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** Diagrams and the page frame contain both languages: {{English|한국어}} */
const translate = (text, language) =>
  text.replace(/\{\{([^{}|]*)\|([^{}|]*)\}\}/g, (_all, en, ko) =>
    language === "ko" ? ko : en,
  );

// --- Code -------------------------------------------------------------------------

const KEYWORDS =
  "import|from|export|const|let|function|return|if|else|for|of|in|while|switch|case|default|" +
  "break|continue|async|await|new|throw|try|catch|finally|type|interface|true|false|null|" +
  "undefined|typeof";
const TOKEN = new RegExp(
  [
    /(?<c>(?<!:)\/\/.*|\/\*[^]*?\*\/)/.source,
    /(?<s>"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)/.source,
    `(?<k>\\b(?:${KEYWORDS})\\b)`,
    /(?<n>\b\d[\d_]*\b)/.source,
    /(?<f>\b[A-Za-z_]\w*(?=\())/.source,
  ].join("|"),
  "g",
);

function highlight(text) {
  let html = "";
  let end = 0;
  for (const match of text.matchAll(TOKEN)) {
    const [kind] = Object.entries(match.groups).find(([, value]) => value);
    html += escape(text.slice(end, match.index));
    html += `<span class="tok-${kind}">${escape(match[0])}</span>`;
    end = match.index + match[0].length;
  }
  return html + escape(text.slice(end));
}

function codeBlock({ text, lang = "" }, where) {
  const [language, number, file, size = ""] = lang.split(" ");
  const colored = ["ts", "tsx"].includes(language)
    ? highlight(text)
    : escape(text);
  if (!file)
    return `<pre class="${number ?? ""}"><code>${colored}</code></pre>\n`;

  const lesson = lessons().find((name) => name.startsWith(number));
  const full = path.join(root, "steps", lesson ?? number, file);
  if (!existsSync(full)) throw new Error(`${where}: there is no ${full}`);
  const real = read(full)
    .split("\n")
    .map((line) => line.trim());
  let position = 0;
  for (const line of text.split("\n").map((l) => l.trim())) {
    if (!line || line === "…") continue;
    const found = real.indexOf(line, position);
    if (found < 0)
      throw new Error(`${where}: not in lesson ${number} ${file}: ${line}`);
    position = found + 1;
  }
  return `<p class="file">${number} · ${file}</p>\n<pre class="${size}"><code>${colored}</code></pre>\n`;
}

// --- Slides -----------------------------------------------------------------------

let place = ""; // for error messages: which slide we are working on

marked.use({
  renderer: {
    code: (token) => codeBlock(token, place),
    blockquote({ tokens }) {
      const html = this.parser.parse(tokens).replaceAll(/<\/?p>/g, "");
      const warn = html.startsWith("! ");
      return `<div class="callout${warn ? " warn" : ""}">${warn ? html.slice(2) : html}</div>\n`;
    },
  },
});

function body(text, language) {
  const inline = (s) => marked.parseInline(s);
  const html = text
    .replace(/^Kicker: (.*)$/m, (_all, s) => `<div class="kicker">${s}</div>\n`)
    .replace(
      /^Checkpoint: (.*)$/m,
      (_all, s) => `<div class="checkpoint">${inline(s)}</div>\n`,
    )
    .replace(/^<!-- diagram (\S+) ?(\S*) -->$/gm, (_all, name, active) => {
      const svg = read(path.join(source, "diagrams", `${name}.svg`));
      // class="box @2" is highlighted when the slide asks for "diagram name 2"
      return translate(svg, language)
        .replace(/ ?@(\w+)/g, (_tag, id) => (id === active ? " acc" : ""))
        .replace(/\n\s*\n/g, "\n")
        .trim();
    })
    .replace(/^<!-- shot (\S+) -->$/gm, (_all, name) => {
      const file = path.join(root, "handouts", "images", name);
      const data = readFileSync(file).toString("base64");
      return `<img class="shot" alt="" src="data:image/png;base64,${data}">`;
    });

  // Splitting gives: outside, "row", inside, "" (the closing :::), outside, "row", ...
  const parts = html.split(/^::: ?(.*)$/m);
  let result = "";
  for (let i = 0; i < parts.length; i += 4) {
    result += marked.parse(parts[i]);
    if (parts[i + 1] === undefined) break;
    const columns = parts[i + 2].split(/^\|\|\|$/m);
    result += `<div class="${parts[i + 1]}">\n`;
    for (const column of columns)
      result += `<div>\n${marked.parse(column)}</div>\n`;
    result += "</div>\n";
  }
  return result;
}

function deck(day, language) {
  const name = `day${day}.${language}.md`;
  const text = read(path.join(source, name));
  const [head, ...rest] = text.split(/^--- ?(\w*)$/m);
  const title = head.match(/^title: (.*)$/m)?.[1] ?? name;
  let slides = "";
  for (let i = 0; i < rest.length; i += 2) {
    place = `slides/src/${name}, slide ${i / 2 + 1}`;
    const [visible, notes] = rest[i + 1].split(/^Note:/m);
    slides += `<section class="slide ${rest[i]}">\n${body(visible.trim(), language)}`;
    if (notes)
      slides += `<aside class="notes">\n${marked.parse(notes.trim())}</aside>\n`;
    slides += "</section>\n\n";
  }
  return translate(read(path.join(source, "deck.html")), language)
    .replaceAll("@LANG@", () => language)
    .replaceAll("@TITLE@", () => escape(title))
    .replace("@SLIDES@", () => slides.trimEnd());
}

// --- Write ------------------------------------------------------------------------

const outputs = [["index.html", read(path.join(source, "index.html"))]];
const counts = {};
for (const day of [1, 2, 3])
  for (const language of ["en", "ko"]) {
    const html = deck(day, language);
    outputs.push([`${language}/day${day}.html`, html]);
    (counts[day] ??= []).push(html.split('<section class="slide').length - 1);
  }
for (const [day, [en, ko]] of Object.entries(counts))
  if (en !== ko)
    throw new Error(`day${day}: ${en} slides, but ${ko} in Korean`);

let stale = 0;
for (const [name, html] of outputs) {
  const file = path.join(root, "slides", name);
  if (existsSync(file) && read(file) === html) continue;
  stale++;
  if (onlyCheck) console.error(`out of date: slides/${name}`);
  else {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, html);
    console.log(`updated slides/${name}`);
  }
}
if (onlyCheck && stale) process.exitCode = 1;
else console.log(onlyCheck ? "Slides are up to date" : "Slides done");
