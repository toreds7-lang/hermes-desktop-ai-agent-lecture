// config.ts: where the model lives. The values come from the .env file.

export interface Config {
  baseUrl: string;
  apiKey: string;
  model: string;
  reasoningEffort?: string; // "low", "high" or "max"; the server decides if empty
  workspace: string; // the folder the agent works in
  home: string; // the folder for the agent's own files
  contextTokens: number; // how long a conversation may get before we shorten it
}

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Add it to .env`);
  return value;
}

export function loadConfig(): Config {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file. That is fine if the variables are set some other way.
  }
  return {
    baseUrl: need("KIMI_BASE_URL").replace(/\/+$/, ""),
    apiKey: need("KIMI_API_KEY"),
    model: need("KIMI_MODEL"),
    reasoningEffort: process.env.KIMI_REASONING_EFFORT,
    workspace: process.env.AGENT_WORKSPACE ?? "workspace",
    home: process.env.AGENT_HOME ?? "agent-home",
    contextTokens: Number(process.env.CONTEXT_TOKENS ?? 128_000),
  };
}
