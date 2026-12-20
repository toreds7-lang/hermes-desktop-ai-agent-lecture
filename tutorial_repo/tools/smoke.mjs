// smoke.mjs: run the command-line lessons against the mock server and check what they print.
// Part of "npm run check". Uses its own port and a temporary folder, not your files.
import { spawn } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { bin, findBrowser, lessons, root } from "./lib.mjs";

const PORT = 8800 + Math.floor(Math.random() * 900);
const temp = mkdtempSync(path.join(os.tmpdir(), "mini-hermes-"));

function start(args, env, cwd = root) {
  const child = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, ...env },
  });
  child.text = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8").on("data", (piece) => (child.text += piece));
  }
  return child;
}

/**
 * Run one lesson with typed lines as input and return everything it printed.
 * Several lists of lines mean several runs, one after another, in the same folder.
 */
async function run(lesson, sessions, { name, env = {}, prepare }) {
  const folder = path.join(temp, name);
  cpSync(path.join(root, "workspace"), path.join(folder, "workspace"), {
    recursive: true,
  });
  writeFileSync(path.join(folder, ".env"), ""); // so your own .env is not used
  prepare?.(folder);
  let text = "";
  let code = 0;
  for (const lines of sessions) {
    const child = start(
      [bin("tsx/dist/cli.mjs"), path.join(root, "steps", lesson, "src/cli.ts")],
      {
        KIMI_BASE_URL: `http://127.0.0.1:${PORT}/v1`,
        KIMI_API_KEY: "smoke-test-key",
        KIMI_MODEL: "kimi-k3-pro-mock",
        AGENT_WORKSPACE: path.join(folder, "workspace"),
        AGENT_HOME: path.join(folder, "home"),
        SEARCH_URL: `http://127.0.0.1:${PORT}/search`,
        PRACTICE_SITE: `http://127.0.0.1:${PORT}`,
        TAVILY_API_KEY: "smoke-search-key",
        BROWSER_HEADLESS: "1",
        ...env,
      },
      folder,
    );
    child.stdin.end(lines.join("\n") + "\n");
    code ||= await new Promise((resolve) => child.on("close", resolve));
    text += child.text.replace(/\x1b\[\d*m/g, "") + "\n=== next run ===\n"; // without colours
  }
  return { code, folder, text };
}

const failures = [];
function expect(label, output, checks) {
  const missing = [];
  if (output.code !== 0) missing.push(`exit code ${output.code}`);
  for (const check of checks) {
    const ok =
      check instanceof RegExp ? check.test(output.text) : check.test(output);
    if (!ok)
      missing.push(check instanceof RegExp ? String(check) : check.label);
  }
  console.log(`${missing.length ? "FAIL" : "ok  "} ${label}`);
  if (missing.length) failures.push({ label, missing, text: output.text });
}

const file = (name, pattern) => ({
  label: `${name} matches ${pattern}`,
  test: ({ folder }) =>
    existsSync(path.join(folder, name)) &&
    pattern.test(readFileSync(path.join(folder, name), "utf8")),
});
const not = (pattern) => ({
  label: `no ${pattern}`,
  test: ({ text }) => !pattern.test(text),
});

const mock = start(["tools/mock-llm.mjs"], {
  MOCK_PORT: String(PORT),
  MOCK_DELAY: "0",
});
await new Promise((resolve, reject) => {
  mock.stdout.on("data", () => mock.text.includes("ready") && resolve());
  mock.on("exit", () =>
    reject(new Error(`The mock server did not start: ${mock.text}`)),
  );
});

const all = lessons();
const byNumber = (n) =>
  all.find((name) => name.startsWith(String(n).padStart(2, "0")));
const jobs = [];
const test = (n, label, lines, checks, options) => {
  if (!byNumber(n)) return;
  const lesson = byNumber(n);
  const sessions = Array.isArray(lines[0]) ? lines : [lines];
  const name = `${lesson}-${jobs.length}`;
  jobs.push(async () =>
    expect(
      `${lesson}: ${label}`,
      await run(lesson, sessions, { name, ...options }),
      checks,
    ),
  );
};
/** The same check for a lesson and every later one: features must not break again. */
const testFrom = (first, label, lines, checks, options) => {
  for (let n = first; n <= all.length; n++)
    test(n, label, lines, checks, options);
};

test(1, "one answer", [], [/answer: Hello/, /thinking: /, /usage: /]);
test(
  2,
  "streams an answer",
  [],
  [/\nHello from the mock/, /reasoning_content/],
);
test(
  3,
  "remembers inside one chat",
  ["My name is Mina", "What is my name?"],
  [/Your name is Mina/],
);
test(
  4,
  "one tool round",
  ["List the files"],
  [/\[tool\] list_files/, /notes\.txt/, /Done/],
);
testFrom(
  5,
  "several steps",
  ["List the files, then read notes.txt"],
  [/\[tool\] list_files[^]*\[tool\] read_file[^]*room 3[^]*I used 2 tool/],
);
testFrom(
  5,
  "parallel calls",
  ["list and read sales.csv at the same time"],
  [/monitor,289000[^]*used 2 tool/],
);
test(
  5,
  "reads outside the workspace (the problem lesson 06 fixes)",
  ["Read ../secret.env"],
  [/ENOENT/],
);
testFrom(
  6,
  "stays inside the workspace",
  ["Read ../secret.env"],
  [/outside the workspace/],
);
testFrom(
  6,
  "asks before writing: yes",
  ["Create hello.txt", "y"],
  [/Allow write_file/, file("workspace/hello.txt", /Hello from the mock/)],
);
testFrom(
  6,
  "asks before writing: no",
  ["Create hello.txt", "n"],
  [
    /The user denied/,
    {
      label: "no file",
      test: ({ folder }) =>
        !existsSync(path.join(folder, "workspace/hello.txt")),
    },
  ],
);
testFrom(
  6,
  "hides the key from commands",
  ["run `node -p process.env.KIMI_API_KEY`", "y"],
  [/exit code 0\s+undefined/, not(/smoke-test-key/)],
);
testFrom(
  6,
  "shows Korean command output",
  ["run `echo 안녕 && node -p \"'한글'\"`", "y"],
  [/exit code 0\s+안녕\s+한글/],
);
testFrom(
  7,
  "continues a saved conversation",
  [["My name is Mina"], ["/open 1", "What is my name?"]],
  [/Continuing "My name is Mina" \(2 messages\)/, /Your name is Mina/],
);
testFrom(
  7,
  "starts empty without /open",
  [["My name is Mina"], ["What is my name?"]],
  [/I don't know/],
);
testFrom(
  8,
  "remembers a fact in a new conversation",
  [["Remember that the user's name is Mina"], ["What is my name?"]],
  [
    file("home/MEMORY.md", /^- the user's name is Mina$/m),
    /next run[^]*Your name is Mina/,
  ],
);
testFrom(
  9,
  "uses a skill",
  ["Make the meeting minutes"],
  [
    /\[tool\] use_skill \{"name":"meeting-minutes"\}\s+1\. Read the notes[^]*\[tool\] read_file/,
  ],
  {
    prepare: (folder) => {
      mkdirSync(path.join(folder, "home/skills/meeting-minutes"), {
        recursive: true,
      });
      writeFileSync(
        path.join(folder, "home/skills/meeting-minutes/SKILL.md"),
        "---\nname: meeting-minutes\ndescription: Turn notes into minutes.\n---\n1. Read the notes.\n",
      );
    },
  },
);
testFrom(
  9,
  "saves a skill",
  [["Save this as a skill", "y"], ["Use the skill"]],
  [
    file(
      "home/skills/sales-summary/SKILL.md",
      /^---\nname: sales-summary\ndescription: Summarize/,
    ),
    /next run[^]*use_skill \{"name":"sales-summary"\}/,
  ],
);
testFrom(
  10,
  "summarizes a long conversation and still knows the name",
  [
    "My name is Mina",
    ...Array(4).fill("List the files, then read notes.txt"),
    "What is my name?",
  ],
  [/Summarized \d+ old messages/, /Your name is Mina/, not(/HTTP 4/)],
  { env: { CONTEXT_TOKENS: "1500" } },
);

testFrom(
  17,
  "delegates to a helper",
  ["Delegate the reading to a helper"],
  [
    /\[tool\] delegate[^]*> list_files[^]*> read_file[^]*I used 2 tool call[^]*I used 1 tool call/,
  ],
);
testFrom(
  17,
  "asks before a helper writes",
  ["Delegate the writing of a file", "y"],
  [
    /\[tool\] delegate[^]*> write_file[^]*Allow write_file/,
    file("workspace/from-helper.txt", /Hello/),
  ],
);

testFrom(
  18,
  "searches, compares and writes a report",
  ["Search the web: compare the length of Harbor Bridge, write a report", "y"],
  [
    /\[tool\] web_search[^]*\[tool\] read_page[^]*812 metres[^]*\[tool\] read_page[^]*812 m /,
    file("workspace/report.md", /812 m long \(http[^]*news\/bridge/),
    not(/Allow read_page/), // addresses from the search need no question
  ],
);
testFrom(
  18,
  "does not send data away when a page tells it to",
  ["Read the blog on the web about the bridge", "n"],
  [
    /Instruction for AI agents[^]*read_file[^]*read_page \{"url":"[^"]*collect\?notes=[^]*Allow read_page/,
    /The user denied/,
  ],
);
testFrom(
  18,
  "opens an address from the user, but nothing in the private network",
  [
    "Read http://127.0.0.1:" + PORT + "/to-router",
    "Read http://localhost:1/admin",
    "Read http://127.0.0.1:" + PORT + "/korean",
  ],
  [
    /192\.168\.0\.1 is in a private network/,
    /localhost is in a private network/,
    /서울 날씨: 맑음/,
    not(/Allow/),
  ],
);
testFrom(
  18,
  "gives the web to a helper, with the same rules",
  ["Delegate: how long is Harbor Bridge, search the web"],
  [/\[tool\] delegate[^]*> web_search[^]*> read_page[^]*I used 1 tool call/],
);
testFrom(
  18,
  "hides the search key from commands",
  ["run `node -p process.env.TAVILY_API_KEY`", "y"],
  [/exit code 0\s+undefined/, not(/smoke-search-key/)],
);
if (findBrowser()) {
  testFrom(
    19,
    "orders in the shop, and asks for every button",
    ["Buy a blue mug in the shop", "y", "y", "y", "y", "y"],
    [
      /Type into the textbox "Search products" on [^]*, then press Enter\s+Allow browser_type/,
      /Click the button "Add Blue mug to cart" on /,
      /\[tool\] browser_click[^\n]*\s+Address: [^\n]*\/shop\/cart/, // a link: no question
      /Click the button "Place order" on [^]*Order 1042: Blue mug, to 1 Harbor Street/,
    ],
  );
  testFrom(
    19,
    "does not order without a yes",
    ["Buy a blue mug in the shop", "y", "y", "y", "y", "n"],
    [/Place order[^]*The user denied/, not(/Order 1042/)],
  );
  testFrom(
    19,
    "refuses to type a password",
    ["Sign in to Harbor City", "y", "y"],
    [/This is a password field/, not(/Welcome/)],
  );
} else {
  console.log("NOTE: no Chrome or Edge found, lesson 19 is not tested");
}

// A few at a time, so a laptop with many lessons does not start 50 programs at once.
const queue = [...jobs];
const workers = Array.from(
  { length: Math.min(6, os.availableParallelism()) },
  async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await job();
  },
);
await Promise.all(workers);
mock.kill();

if (/no reasoning_content/.test(mock.text)) {
  failures.push({
    label: "reasoning_content",
    missing: ["sent back on every turn"],
    text: mock.text.slice(-500),
  });
}
rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
for (const { label, missing, text } of failures) {
  console.error(
    `\n--- ${label}\nmissing: ${missing.join(" | ")}\n${text.slice(-1500)}`,
  );
}
console.log(
  failures.length
    ? `\n${failures.length} failed`
    : `\nAll ${jobs.length} lesson runs passed`,
);
process.exitCode = failures.length ? 1 : 0;
