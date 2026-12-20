// shell.ts: run one command line and collect its output.
import { spawn, type ChildProcess } from "node:child_process";

const TIMEOUT = 60_000; // milliseconds
const windows = process.platform === "win32";

export function runShell(
  command: string,
  folder: string,
  signal?: AbortSignal,
): Promise<string> {
  return new Promise((resolve) => {
    // The command gets our environment, except the keys.
    const { KIMI_API_KEY: _1, TAVILY_API_KEY: _2, ...env } = process.env;
    const child = spawn(command, {
      cwd: folder,
      env,
      shell: true, // cmd.exe on Windows, sh elsewhere
      windowsHide: true,
      detached: !windows,
      stdio: ["ignore", "pipe", "pipe"],
    });

    const output: Buffer[] = [];
    child.stdout.on("data", (piece) => output.push(piece));
    child.stderr.on("data", (piece) => output.push(piece));

    let note = "";
    const stop = (reason: string) => {
      note = `\n(stopped: ${reason})`;
      killTree(child);
    };
    const timer = setTimeout(() => stop("it took too long"), TIMEOUT);
    const onAbort = () => stop("the user pressed Stop");
    signal?.addEventListener("abort", onAbort);

    child.on("error", (err) => resolve(`Error: ${err.message}`));
    child.on("close", (code) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      resolve(`exit code ${code}\n${decode(Buffer.concat(output))}${note}`);
    });
  });
}

/**
 * Most programs print UTF-8, but on Korean Windows cmd.exe and Python print EUC-KR.
 * Decide line by line, because one command can run both kinds.
 */
function decode(bytes: Buffer): string {
  const lines = bytes.toString("latin1").split("\n"); // latin1 keeps every byte as it is
  return lines
    .map((line) => {
      const raw = Buffer.from(line, "latin1");
      try {
        return new TextDecoder("utf-8", { fatal: true }).decode(raw);
      } catch {
        return new TextDecoder("euc-kr").decode(raw);
      }
    })
    .join("\n");
}

/** A shell starts other programs. Stop those too, not only the shell. */
function killTree(child: ChildProcess): void {
  if (!child.pid) return;
  if (windows) {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"]).on("error", () =>
      child.kill(),
    );
  } else {
    process.kill(-child.pid, "SIGKILL");
  }
}
