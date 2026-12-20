// main/settings.ts: the server, the model, the workspace and the API key.
// The key is encrypted by the operating system and never goes to the page.
import { app, safeStorage } from "electron";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { webConfig, type Config } from "../agent/config";

/** What the page may see and change. */
export interface Settings {
  baseUrl: string;
  model: string;
  workspace: string;
}

type SavedSettings = Partial<Settings & { encryptedKey: string }>;

const { env } = process;
const settingsFile = () => path.join(app.getPath("userData"), "settings.json");

function readSaved(): SavedSettings {
  try {
    return JSON.parse(readFileSync(settingsFile(), "utf8"));
  } catch {
    return {}; // nothing saved yet
  }
}

/** The folder for memory, skills and sessions. */
export function agentHome(): string {
  if (env.AGENT_HOME) return env.AGENT_HOME;
  if (!app.isPackaged) return "agent-home"; // shared with the terminal version
  return path.join(app.getPath("userData"), "agent-home");
}

export function getSettings(): Settings & { hasKey: boolean } {
  if (!app.isPackaged) {
    try {
      process.loadEnvFile(); // while developing, .env fills the empty fields
    } catch {
      // no .env file
    }
  }
  const saved = readSaved();
  const folder = app.isPackaged
    ? path.join(app.getPath("documents"), "Mini Hermes")
    : path.resolve("workspace");
  return {
    baseUrl: saved.baseUrl ?? env.KIMI_BASE_URL ?? "",
    model: saved.model ?? env.KIMI_MODEL ?? "",
    workspace: saved.workspace ?? env.AGENT_WORKSPACE ?? folder,
    hasKey: Boolean(savedKey()),
  };
}

function savedKey(): string {
  const { encryptedKey } = readSaved();
  if (!encryptedKey) return env.KIMI_API_KEY ?? "";
  return safeStorage.decryptString(Buffer.from(encryptedKey, "base64"));
}

/** Everything the agent needs, or an error that says what is missing. */
export function getConfig(): Config {
  const { baseUrl, model, workspace, hasKey } = getSettings();
  if (!baseUrl || !model || !hasKey) {
    throw new Error(
      "Open Settings and enter the server, the key and the model.",
    );
  }
  mkdirSync(workspace, { recursive: true });
  return {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    apiKey: savedKey(),
    model,
    workspace,
    home: agentHome(),
    reasoningEffort: env.KIMI_REASONING_EFFORT,
    contextTokens: Number(env.CONTEXT_TOKENS ?? 128_000),
    ...webConfig(),
  };
}

/**
 * The key for a server. A saved key is used only for the server it was saved for.
 * Otherwise a wrong address could send your key to a stranger.
 */
function keyFor(baseUrl: string, typedKey: string): string {
  if (typedKey) return typedKey;
  if (!URL.canParse(baseUrl))
    throw new Error("The server address is not valid.");
  const old = getSettings();
  const sameServer =
    URL.canParse(old.baseUrl) &&
    new URL(old.baseUrl).origin === new URL(baseUrl).origin;
  if (!old.hasKey) throw new Error("Enter the API key.");
  if (!sameServer)
    throw new Error("This is a new server. Enter the key again.");
  return savedKey();
}

export function saveSettings(next: Settings, typedKey: string): void {
  const key = keyFor(next.baseUrl, typedKey);
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error(
      "This computer cannot encrypt the key, so it was not saved.",
    );
  }
  const { baseUrl, model, workspace } = next;
  const encryptedKey = safeStorage.encryptString(key).toString("base64");
  const saved: SavedSettings = { baseUrl, model, workspace, encryptedKey };
  writeFileSync(settingsFile(), JSON.stringify(saved, null, 2));
}

/** Ask the server for its models. A cheap way to check the address and the key. */
export async function testConnection(
  { baseUrl, model }: Settings,
  typedKey: string,
): Promise<string> {
  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/models`, {
    headers: { Authorization: `Bearer ${keyFor(baseUrl, typedKey)}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok)
    throw new Error(`The server answered HTTP ${response.status}`);
  const { data } = (await response.json()) as { data: { id: string }[] };
  const ids = data.map(({ id }) => id);
  if (ids.includes(model)) return "Connected. The model is available.";
  return `Connected, but there is no "${model}". Available: ${ids.join(", ")}`;
}
