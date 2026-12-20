// cdp.ts: start Chrome or Edge and give it commands. Both accept JSON messages over a
// WebSocket: the Chrome DevTools Protocol (CDP). The developer tools (F12) use it too.
// All commands: https://chromedevtools.github.io/devtools-protocol/
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const CLOSED = new Error("The browser was closed");

export class Cdp {
  closed = false;
  onEvent = (_method: string, _params: any, _session?: string): void => {};
  private nextId = 1;
  private waiting = new Map<number, (result: any, error?: Error) => void>();
  private socket: WebSocket;

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.onmessage = ({ data }) => this.receive(JSON.parse(data));
    socket.onclose = () => {
      this.closed = true;
      for (const done of this.waiting.values()) done(null, CLOSED);
    };
  }

  static connect(address: string): Promise<Cdp> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(address);
      socket.onopen = () => resolve(new Cdp(socket));
      socket.onerror = () => reject(new Error("Cannot reach the browser"));
    });
  }

  /** Send a command and wait for its answer. `session` is the tab it is meant for. */
  send(method: string, params = {}, sessionId?: string): Promise<any> {
    if (this.closed) return Promise.reject(CLOSED);
    const id = this.nextId++;
    this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((resolve, reject) => {
      this.waiting.set(id, (result, error) => {
        if (error) reject(error);
        else resolve(result);
      });
    });
  }

  /** End the browser and wait until it is gone. */
  async close(): Promise<void> {
    await this.send("Browser.close").catch(() => {});
    for (let i = 0; i < 30 && !this.closed; i++) await sleep(100);
  }

  /** A message with an id is an answer. One without an id tells us that something happened. */
  private receive(message: any): void {
    const { id, method, params, sessionId, result, error } = message;
    if (!id) return this.onEvent(method, params, sessionId);
    this.waiting.get(id)?.(result, error && new Error(error.message));
    this.waiting.delete(id);
  }
}

function findBrowser(): string {
  const { env } = process;
  const folders = [
    env.ProgramFiles,
    env["ProgramFiles(x86)"],
    env.LOCALAPPDATA,
    "/Applications",
    "/usr/bin",
  ];
  const programs = [
    "Google/Chrome/Application/chrome.exe",
    "Microsoft/Edge/Application/msedge.exe",
    "Google Chrome.app/Contents/MacOS/Google Chrome",
    "Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "google-chrome",
    "microsoft-edge",
    "chromium",
  ];
  const all = folders.flatMap((folder) =>
    folder ? programs.map((program) => path.join(folder, program)) : [],
  );
  const found = [env.BROWSER_PATH ?? "", ...all].find(existsSync);
  if (!found) {
    throw new Error("No Chrome or Edge found. Put BROWSER_PATH in .env.");
  }
  return found;
}

/**
 * Start a browser, or use the one that is still open. `profile` is a folder of its own,
 * so the agent never sees the cookies and passwords of your normal browser.
 */
export async function startBrowser(profile: string): Promise<Cdp> {
  // The browser writes its port and a secret path into this file.
  const portFile = path.join(profile, "DevToolsActivePort");
  const connect = async () => {
    const [port, secret] = (await readFile(portFile, "utf8")).split("\n");
    return Cdp.connect(`ws://127.0.0.1:${port}${secret}`);
  };
  const open = await connect().catch(() => null);
  if (open) return open;

  await mkdir(profile, { recursive: true });
  await rm(portFile, { force: true });
  const { KIMI_API_KEY: _1, TAVILY_API_KEY: _2, ...env } = process.env;
  const flags = [
    "--remote-debugging-port=0", // 0: choose a free port
    `--user-data-dir=${path.resolve(profile)}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-features=CalculateNativeWinOcclusion", // work behind other windows
  ];
  if (env.BROWSER_HEADLESS) flags.push("--headless"); // without a window
  const child = spawn(findBrowser(), [...flags, "about:blank"], {
    env,
    stdio: "ignore",
  });
  let problem: Error | undefined;
  child.on("error", (err) => (problem = err));
  child.unref(); // our program may end before the browser does

  for (let i = 0; i < 150 && !problem; i++) {
    await sleep(100);
    const cdp = await connect().catch(() => null);
    if (cdp) return cdp;
  }
  throw problem ?? new Error("The browser did not start");
}
