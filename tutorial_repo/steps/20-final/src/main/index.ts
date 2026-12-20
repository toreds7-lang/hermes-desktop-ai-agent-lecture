// main/index.ts: the main process. A Node.js program that opens the window.
import { app, BrowserWindow, shell } from "electron";
import path from "node:path";
import { closeBrowser } from "../agent/browser-tools";
import { registerChat } from "./chat";

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1100,
    height: 760,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(import.meta.dirname, "../preload/index.cjs"),
      // The defaults, written down because they matter: the page is a web page
      // and cannot use Node.js.
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Links open in the normal browser, never inside our window.
  const openOutside = (url: string) => {
    if (url.startsWith("https://")) void shell.openExternal(url);
  };
  window.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event) => {
    if (event.url === window.webContents.getURL()) return; // a reload
    event.preventDefault();
    openOutside(event.url);
  });

  // While developing, the page comes from a local server. Later, from a file.
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  const page = path.join(import.meta.dirname, "../renderer/index.html");
  if (devUrl) void window.loadURL(devUrl);
  else void window.loadFile(page);
  return window;
}

void app.whenReady().then(() => registerChat(createWindow()));
app.on("window-all-closed", () => closeBrowser().then(() => app.quit()));
