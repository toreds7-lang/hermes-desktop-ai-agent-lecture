// lib.mjs: small helpers shared by the course tools.
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

export const root = path.resolve(import.meta.dirname, "..");
export const bin = (file) => path.join(root, "node_modules", file);

/** All lesson folder names in order: ["01-hello", "02-streaming", ...] */
export const lessons = () =>
  readdirSync(path.join(root, "steps"))
    .filter((name) => /^\d\d-/.test(name))
    .sort();

/** "5", "05" and "05-agent-loop" all find lesson 05. Exits with a list if nothing matches. */
export function findLesson(wanted = "") {
  const number = wanted.match(/^\d+/)?.[0].padStart(2, "0");
  const found = lessons().find((name) => number && name.startsWith(number));
  if (found) return found;
  console.error(`Which lesson? Choose one of:\n  ${lessons().join("\n  ")}`);
  process.exit(1);
}

/** Chrome or Edge on this computer, for lesson 19. Looks in the same places as cdp.ts. */
export function findBrowser() {
  const { env } = process;
  const windows = [
    "Google/Chrome/Application/chrome.exe",
    "Microsoft/Edge/Application/msedge.exe",
  ];
  return [
    env.BROWSER_PATH,
    ...[env.ProgramFiles, env["ProgramFiles(x86)"], env.LOCALAPPDATA].flatMap(
      (folder) =>
        folder ? windows.map((file) => path.join(folder, file)) : [],
    ),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/microsoft-edge",
    "/usr/bin/chromium",
  ].find((file) => file && existsSync(file));
}
