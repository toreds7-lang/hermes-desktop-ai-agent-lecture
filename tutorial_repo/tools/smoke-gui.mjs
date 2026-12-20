// smoke-gui.mjs: open the window of lessons 11 to 20, click through it, and check the result.
// Part of "npm run check". It talks to Electron the same way the developer tools do.
//
//   node tools/smoke-gui.mjs            all window lessons
//   node tools/smoke-gui.mjs 14 20      only these
//   SHOTS=folder node tools/smoke-gui.mjs 20    also save screenshots
import { spawn, spawnSync } from "node:child_process";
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
import { ensureElectron } from "./get-electron.mjs";
import { bin, findBrowser, lessons, root } from "./lib.mjs";

const BASE_PORT = 9800 + Math.floor(Math.random() * 400) * 10;
const MOCK_PORT = BASE_PORT + 50; // each window lesson uses one port from BASE_PORT on
const MOCK_SITE = `http://127.0.0.1:${MOCK_PORT}`;
const MOCK_URL = `${MOCK_SITE}/v1`;
const temp = mkdtempSync(path.join(os.tmpdir(), "mini-hermes-gui-"));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function start(args, env) {
  const full = { ...process.env, ...env };
  delete full.ELECTRON_RUN_AS_NODE;
  const child = spawn(process.execPath, args, { cwd: root, env: full });
  child.text = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8").on("data", (piece) => (child.text += piece));
  }
  return child;
}

function stopTree(child) {
  if (process.platform === "win32") {
    spawnSync(`${process.env.SystemRoot}\\System32\\taskkill.exe`, [
      "/pid",
      String(child.pid),
      "/T",
      "/F",
    ]);
  } else child.kill();
}

async function until(what, test, timeout = 20_000) {
  const end = Date.now() + timeout;
  let problem;
  while (Date.now() < end) {
    try {
      const value = await test();
      if (value) return value;
    } catch (err) {
      problem = err;
    }
    await sleep(50);
  }
  throw new Error(
    `Timed out waiting for: ${what}${problem ? ` (${problem.message})` : ""}`,
  );
}

/** A page in the running app, controlled over the Chrome DevTools Protocol. */
class Page {
  static async connect(port) {
    const target = await until(
      "the window",
      async () => {
        const list = await (
          await fetch(`http://127.0.0.1:${port}/json`)
        ).json();
        return list.find(
          (t) => t.type === "page" && /^(http|file)/.test(t.url),
        );
      },
      60_000,
    );
    const page = new Page();
    page.socket = new WebSocket(target.webSocketDebuggerUrl);
    page.pending = new Map();
    page.errors = [];
    page.id = 0;
    page.socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.id) page.pending.get(message.id)?.(message);
      if (message.method === "Runtime.exceptionThrown") {
        page.errors.push(
          message.params.exceptionDetails.exception?.description ?? "exception",
        );
      }
      if (
        message.method === "Log.entryAdded" &&
        message.params.entry.level === "error"
      ) {
        page.errors.push(message.params.entry.text);
      }
    };
    await new Promise((resolve) => (page.socket.onopen = resolve));
    await page.call("Runtime.enable");
    await page.call("Log.enable");
    return page;
  }
  call(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, ({ result, error }) =>
        error ? reject(new Error(error.message)) : resolve(result),
      );
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const { result, exceptionDetails } = await this.call("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails)
      throw new Error(exceptionDetails.exception?.description ?? "eval failed");
    return result.value;
  }
  see(what, expression) {
    return until(what, () => this.eval(`Boolean(${expression})`));
  }
  seeText(text) {
    return this.see(
      `"${text}"`,
      `document.body.innerText.includes(${JSON.stringify(text)})`,
    );
  }
  async click(text) {
    const find = `[...document.querySelectorAll("button, summary")].find((b) => b.innerText.includes(${JSON.stringify(text)}) && !b.disabled)`;
    await this.see(`button "${text}"`, find);
    await this.eval(`${find}.click()`);
  }
  async fill(selector, text) {
    await this.eval(
      `(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.focus(); e.select(); })()`,
    );
    await this.call("Input.insertText", { text });
  }
  /** Type a message, press Enter, and wait until the agent is ready again. */
  async send(text, { wait = true } = {}) {
    await this.see(
      "an idle composer",
      `[...document.querySelectorAll(".composer button")].some((b) => b.innerText === "Send")`,
    );
    await this.fill("textarea", text);
    // With text in the box, Send is disabled only while the agent works.
    await this.see(
      "an enabled Send button",
      `[...document.querySelectorAll(".composer button")].some((b) => b.innerText === "Send" && !b.disabled)`,
    );
    const key = { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 };
    await this.call("Input.dispatchKeyEvent", { type: "keyDown", ...key });
    await this.call("Input.dispatchKeyEvent", { type: "keyUp", ...key });
    await this.see(
      "the message",
      `[...document.querySelectorAll(".user")].at(-1)?.innerText === ${JSON.stringify(text)}`,
    );
    if (wait) await this.idle();
  }
  async idle() {
    await sleep(100); // let React show the busy state first
    await this.see(
      "the end of the run",
      `!document.querySelector(".approval") && [...document.querySelectorAll(".composer button")].some((b) => b.innerText === "Send") &&
       !/⏳/.test(document.body.innerText)`,
    );
  }
  /** In the window and not hidden behind the composer. */
  visible(selector) {
    return this.see(
      `${selector} on the screen`,
      `(() => {
      const box = [...document.querySelectorAll(${JSON.stringify(selector)})].at(-1)?.getBoundingClientRect();
      const end = document.querySelector(".composer").getBoundingClientRect().top;
      return box && box.height > 0 && box.top >= 0 && box.bottom <= end;
    })()`,
    );
  }
  async shot(name, theme = "light") {
    if (!process.env.SHOTS) return;
    mkdirSync(process.env.SHOTS, { recursive: true });
    await this.call("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-color-scheme", value: theme }],
    });
    await sleep(150);
    const { data } = await this.call("Page.captureScreenshot", {
      format: "png",
    });
    writeFileSync(
      path.join(process.env.SHOTS, `${name}.png`),
      Buffer.from(data, "base64"),
    );
  }
}

async function testLesson(name, index) {
  const n = Number(name.slice(0, 2));
  const folder = path.join(temp, name);
  cpSync(path.join(root, "workspace"), path.join(folder, "workspace"), {
    recursive: true,
  });
  const port = BASE_PORT + index;
  const app = start(
    [bin("electron-vite/bin/electron-vite.js"), "dev", `steps/${name}`],
    {
      KIMI_BASE_URL: MOCK_URL,
      KIMI_API_KEY: "smoke-test-key",
      KIMI_MODEL: "kimi-k3-pro-mock",
      AGENT_WORKSPACE: path.join(folder, "workspace"),
      AGENT_HOME: path.join(folder, "home"),
      SEARCH_URL: `${MOCK_SITE}/search`,
      PRACTICE_SITE: MOCK_SITE,
      BROWSER_HEADLESS: "1",
      ELECTRON_ENTRY: path.join(root, "steps", name),
      REMOTE_DEBUGGING_PORT: String(port),
      SMOKE_PROFILE: path.join(folder, "profile"),
      // Keep the test windows off the screen, so they do not disturb your work.
      NODE_OPTIONS: `--require "${path.join(import.meta.dirname, "offscreen.cjs").replaceAll("\\", "/")}"`,
    },
  );
  let page;
  try {
    page = await Page.connect(port);
    await page.see("the window content", "document.querySelector('textarea')");
    const check = async (label, work) => {
      await work();
      console.log(`ok   ${name}: ${label}`);
    };
    const ask = (text, options) => page.send(text, options);
    const inWorkspace = (file) => path.join(folder, "workspace", file);

    await check("the page cannot use Node.js", async () => {
      if (
        await page.eval(
          "typeof require !== 'undefined' || typeof process !== 'undefined'",
        )
      ) {
        throw new Error("the page can see Node.js");
      }
    });
    await page.shot(`${name}-empty`);
    if (n === 11) {
      await check("echoes", async () => {
        await ask("Hello");
        await page.seeText("You said: Hello");
      });
      await page.shot(name);
      return;
    }
    await check("streams an answer", async () => {
      await ask("Hello");
      await page.seeText("Hello from the mock model");
    });
    if (n === 12) await page.shot(name);
    if (n >= 13) {
      await check(
        "shows tool cards, Markdown and the token meter",
        async () => {
          await ask("List the files, then read notes.txt");
          await page.see(
            "two tool cards",
            `document.querySelectorAll(".tool").length === 2`,
          );
          await page.see(
            "bold text",
            `document.querySelector(".assistant strong")`,
          );
          await page.see(
            "the meter",
            `document.querySelector(".status progress")?.value > 0`,
          );
        },
      );
      await page.eval(
        `document.querySelectorAll(".tool details, details.tool")[1].open = true`,
      );
      await page.shot(name);
    }
    if (n >= 14) {
      await check("asks before writing: Allow", async () => {
        await ask("Create hello.txt", { wait: false });
        await page.see("the question", `document.querySelector(".approval")`);
        await page.visible(".approval");
        if (existsSync(inWorkspace("hello.txt")))
          throw new Error("wrote the file without asking");
        await page.shot(`${name}-question`);
        await page.click("Allow");
        await page.idle();
        if (!existsSync(inWorkspace("hello.txt")))
          throw new Error("hello.txt is missing");
      });
      await check("asks before running: Deny", async () => {
        await ask("Run `node -e \"fs.writeFileSync('bad.txt','x')\"`", {
          wait: false,
        });
        await page.click("Deny");
        await page.idle();
        await page.seeText("I will not do that");
        await page.visible(".assistant");
        if (existsSync(inWorkspace("bad.txt")))
          throw new Error("ran a denied command");
      });
      await check("shows Korean command output", async () => {
        await ask("run `echo 안녕하세요`", { wait: false });
        await page.click("Allow");
        await page.idle();
        await page.see(
          "Korean text",
          `[...document.querySelectorAll(".tool pre")].at(-1).textContent.includes("안녕하세요")`,
        );
      });
      const stopped = (count) =>
        page.see(
          `notice ${count}`,
          `document.querySelectorAll(".notice").length === ${count}`,
        );
      await check("Stop works while the model writes", async () => {
        await ask("Write a slow answer please, a long story", { wait: false });
        await page.click("Stop");
        await page.idle();
        await stopped(1);
      });
      await check("Stop works while a command runs", async () => {
        await ask('run `node -e "setTimeout(()=>{},30000)"`', { wait: false });
        await page.click("Allow");
        await sleep(400);
        const began = Date.now();
        await page.click("Stop");
        await page.idle();
        await stopped(2);
        if (Date.now() - began > 8000) throw new Error("Stop took too long");
      });
      await check(
        "Stop works while a question waits, and the chat goes on",
        async () => {
          await ask("run `node --version`", { wait: false });
          await page.see("the question", `document.querySelector(".approval")`);
          await page.click("Stop");
          await page.idle();
          await stopped(3);
          await ask("Are you still there?");
          await page.seeText('Are you still there?" (user messages so far:');
        },
      );
    }
    if (n >= 15) {
      await check("lists, opens and starts conversations", async () => {
        await ask("My name is Mina");
        await page.click("New chat");
        await page.see("an empty chat", `!document.querySelector(".user")`);
        await ask("What is my name?");
        await page.seeText("I don't know");
        await page.click("Hello"); // the first conversation, named after its first message
        await page.see(
          "old tool cards",
          `document.querySelectorAll(".tool").length >= 2`,
        );
        await page.seeText("My name is Mina");
        await ask("What is my name?");
        await page.seeText("Your name is Mina");
      });
      await page.shot(name);
    }
    if (n >= 16) {
      await check("settings: tests, saves and encrypts", async () => {
        await page.click("Settings");
        await page.see("the dialog", `document.querySelector("dialog[open]")`);
        await page.fill(
          "dialog input[type=password]",
          "wrong key that is long",
        );
        await page.click("Test connection");
        await page.seeText("Connected");
        await page.shot(`${name}-settings`);
        await page.click("Save");
        await page.see("no dialog", `!document.querySelector("dialog[open]")`);
        const saved = readFileSync(
          path.join(folder, "profile/settings.json"),
          "utf8",
        );
        if (saved.includes("wrong key") || !saved.includes(MOCK_URL))
          throw new Error(`bad settings file: ${saved}`);
        await ask("Hello again");
        await page.seeText('Hello again" (user');
      });
      await check("settings: a new server needs the key again", async () => {
        await page.click("Settings");
        await page.see("the dialog", `document.querySelector("dialog[open]")`);
        await page.fill("dialog input", "https://example.com/v1");
        await page.click("Save");
        await page.seeText("key again");
        await page.click("Cancel");
      });
    }
    if (n >= 17) {
      await check("delegates to a helper", async () => {
        await ask("Delegate the reading to a helper");
        await page.see(
          "the helper's steps",
          `[...document.querySelectorAll(".tool")].at(-1).textContent.includes("read_file")`,
        );
        await page.seeText("I used 1 tool call(s)");
      });
      await page.eval(
        `[...document.querySelectorAll(".tool details")].at(-1).open = true`,
      );
      await page.shot(name);
      await page.shot(`${name}-dark`, "dark");
    }
    if (n >= 17) {
      await check("asks before a helper writes", async () => {
        await ask("Delegate the writing of a file", { wait: false });
        await page.see(
          "the helper's question",
          `document.querySelector(".approval")?.innerText.includes("from-helper.txt")`,
        );
        await page.visible(".approval");
        await page.shot(`${name}-question`);
        await page.click("Allow");
        await page.idle();
        if (!existsSync(inWorkspace("from-helper.txt")))
          throw new Error("the file is missing");
      });
    }
    if (n >= 18) {
      await check("stops a page that tries to steal the notes", async () => {
        await ask("Read the blog on the web about the bridge", { wait: false });
        await page.see(
          "the question",
          `document.querySelector(".approval")?.innerText.includes("/collect?notes=")`,
        );
        await page.visible(".approval");
        await page.shot(`${name}-trap`);
        await page.click("Deny");
        await page.idle();
        await page.seeText("I will not do that");
        if (/DATA LEFT/.test(mock.text)) throw new Error("the notes are gone");
      });
    }
    if (n >= 19 && findBrowser()) {
      await check(
        "orders in the shop, with a question per button",
        async () => {
          await ask("Buy a blue mug in the shop", { wait: false });
          // browser_open needs no question: the search has found the address before.
          for (const question of [
            'textbox "Search products"',
            'button "Add Blue mug to cart"',
            'textbox "Delivery address"',
            'button "Place order"',
          ]) {
            await page.see(
              question,
              `document.querySelector(".approval")?.innerText.includes(${JSON.stringify(question)})`,
            );
            await page.visible(".approval");
            if (question.includes("Place")) await page.shot(`${name}-order`);
            await page.click("Allow");
          }
          await page.idle();
          await page.seeText("/shop/order");
          if (!/ORDER Blue mug to 1 Harbor Street/.test(mock.text))
            throw new Error("the shop got no order");
        },
      );
    }
    if (page.errors.length)
      throw new Error(`errors in the page: ${page.errors.join(" | ")}`);
    if (n >= 19 && findBrowser()) {
      await check("closes the browser when the window closes", async () => {
        const file = path.join(folder, "home/browser/DevToolsActivePort");
        const [port] = readFileSync(file, "utf8").split("\n");
        const alive = () =>
          fetch(`http://127.0.0.1:${port}/json/version`).then(
            () => true,
            () => false,
          );
        if (!(await alive())) throw new Error("the browser is not running");
        await page.eval("window.close()").catch(() => {});
        await until("the end of the browser", async () => !(await alive()));
      });
    }
  } catch (err) {
    const text = await page
      ?.eval("document.body.innerText.slice(-600)")
      .catch(() => "");
    if (page?.errors.length) console.error(page.errors.join("\n"));
    failures.push(
      `${name}: ${err.message}\n--- window\n${text}\n--- log\n${app.text.slice(-1200)}`,
    );
    console.log(`FAIL ${name}: ${err.message}`);
  } finally {
    page?.socket.close();
    stopTree(app);
  }
}

const failures = [];
if (!ensureElectron()) process.exit(1);
const wanted = process.argv.slice(2);
const selected = lessons().filter(
  (name) =>
    existsSync(path.join(root, "steps", name, "src/main")) &&
    (!wanted.length || wanted.includes(name.slice(0, 2))),
);
const mock = start(["tools/mock-llm.mjs"], {
  MOCK_PORT: String(MOCK_PORT),
  MOCK_DELAY: "5",
});
await until("the mock server", () => mock.text.includes("ready"));

const queue = selected.map((name, index) => () => testLesson(name, index));
const workers = Array.from(
  { length: Math.min(4, Math.ceil(os.availableParallelism() / 2)) },
  async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await job();
  },
);
await Promise.all(workers);
stopTree(mock);
if (/no reasoning_content|-> 400/.test(mock.text))
  failures.push(`The mock server complained:\n${mock.text}`);

try {
  rmSync(temp, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 200,
  });
} catch {
  console.warn(`Could not delete ${temp}`);
}
for (const failure of failures) console.error(`\n=== ${failure}`);
console.log(
  failures.length
    ? `\n${failures.length} failed`
    : `\nAll ${selected.length} window lessons passed`,
);
process.exitCode = failures.length ? 1 : 0;
