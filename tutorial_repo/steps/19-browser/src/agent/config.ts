// config.ts: where the model lives. The values come from the .env file.

export interface WebConfig {
  searchUrl: string; // the search service
  searchKey?: string; // without a key the service allows only a few searches
  practiceSite?: string; // the only address on this computer the agent may open
}

export interface Config extends WebConfig {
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

/** Used by the terminal and by the window. */
export function webConfig(): WebConfig {
  const { SEARCH_URL, TAVILY_API_KEY, PRACTICE_SITE } = process.env;
  return {
    searchUrl: SEARCH_URL || "https://api.tavily.com/search",
    searchKey: TAVILY_API_KEY,
    practiceSite: PRACTICE_SITE,
  };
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
    ...webConfig(),
  };
}
