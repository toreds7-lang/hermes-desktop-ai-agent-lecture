// doctor.mjs: check this computer and the model server before the course.
//
//   npm run doctor
import { existsSync } from "node:fs";
import path from "node:path";
import { ensureElectron } from "./get-electron.mjs";
import { findBrowser, root } from "./lib.mjs";

let failed = false;
const ok = (label, detail = "") =>
  console.log(`  OK    ${label}${detail ? `  (${detail})` : ""}`);
const bad = (label, help) => {
  failed = true;
  console.log(
    `  FAIL  ${label}\n        ${help.replaceAll("\n", "\n        ")}`,
  );
};
const note = (label, help) =>
  console.log(
    `  NOTE  ${label}\n        ${help.replaceAll("\n", "\n        ")}`,
  );
const finish = () => {
  console.log(
    failed
      ? "\nFix the lines marked FAIL, then run npm run doctor again."
      : "\nEverything works. You are ready for lesson 01.",
  );
  process.exitCode = failed ? 1 : 0;
};

console.log("\nThis computer");
const [major, minor] = process.versions.node.split(".").map(Number);
if (major > 22 || (major === 22 && minor >= 12)) ok("Node.js", process.version);
else
  bad(
    `Node.js ${process.version} is too old`,
    "Install the LTS version from https://nodejs.org",
  );
if (ensureElectron()) ok("Electron");
else {
  note(
    "Electron is not downloaded",
    "Lessons 01 to 10 work without it. For lesson 11, try another network and run:\n" +
      "node tools/get-electron.mjs",
  );
}
if (existsSync(path.join(root, ".env")))
  process.loadEnvFile(path.join(root, ".env"));
const browser = findBrowser();
if (browser) ok("A browser for lesson 19", path.basename(browser));
else {
  note(
    "No Chrome or Edge found",
    "Only lesson 19 needs it. Install one, or put its path in BROWSER_PATH in .env.",
  );
}

console.log("\nThe web search (lesson 18)");
await checkSearch();

console.log("\nThe model server");
const { KIMI_BASE_URL = "", KIMI_API_KEY = "", KIMI_MODEL = "" } = process.env;
if (
  !KIMI_BASE_URL ||
  !KIMI_API_KEY ||
  !KIMI_MODEL ||
  /your-kimi-endpoint/.test(KIMI_BASE_URL)
) {
  bad(
    ".env is missing or not filled in",
    "Copy .env.example to .env and enter the values from your instructor.\n" +
      "No key yet? Run npm run mock in a second terminal and use the values it prints.",
  );
  finish();
} else {
  await checkServer(KIMI_BASE_URL.replace(/\/+$/, ""));
  finish();
}

/** Never a failure: only lesson 18 needs the search. */
async function checkSearch() {
  const { TAVILY_API_KEY, SEARCH_URL } = process.env;
  if (!TAVILY_API_KEY && !SEARCH_URL) {
    return note(
      "TAVILY_API_KEY is not set",
      "Before lesson 18, put the key from your instructor in .env, or practise with the mock.",
    );
  }
  const address = SEARCH_URL || "https://api.tavily.com/search";
  try {
    const response = await fetch(address, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${TAVILY_API_KEY ?? ""}`,
      },
      body: JSON.stringify({ query: "Seoul", max_results: 1 }),
      signal: AbortSignal.timeout(20_000),
    });
    if (response.ok) return ok("Search works", new URL(address).host);
    const help =
      response.status === 401
        ? "The key is wrong. Paste it again."
        : "Too many searches, or the key is used up. Ask your instructor.";
    note(`The search answered HTTP ${response.status}`, help);
  } catch (err) {
    note(
      `The search does not work: ${err.cause?.code ?? err.message}`,
      "Is the practice server running, or is there no internet?",
    );
  }
}

async function request(base, route, body) {
  const response = await fetch(base + route, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${KIMI_API_KEY}`,
    },
    body: body && JSON.stringify({ model: KIMI_MODEL, ...body }),
    signal: AbortSignal.timeout(180_000),
  });
  const text = await response.text();
  if (!response.ok)
    throw new Error(`HTTP ${response.status}: ${text.slice(0, 300)}`);
  return text;
}

function explain(err) {
  const text = `${err.message} ${err.cause?.code ?? ""} ${err.cause?.message ?? ""}`;
  if (/HTTP 401|HTTP 403/.test(text))
    return "The key is wrong or expired. Paste it again, without spaces.";
  if (/HTTP 404/.test(text))
    return "Check KIMI_BASE_URL (it must end in /v1) and KIMI_MODEL.";
  if (/HTTP 429/.test(text))
    return "Too many requests or no balance left. Wait a minute, then ask your instructor.";
  if (/CERT|certificate/i.test(text)) {
    return (
      "Your network uses its own certificate. Ask IT for it as a .pem file, then run:\n" +
      'setx NODE_EXTRA_CA_CERTS "C:\\path\\to\\certificate.pem"\nand open a new terminal.'
    );
  }
  if (
    /ECONNREFUSED/.test(text) &&
    /127\.0\.0\.1|localhost/.test(KIMI_BASE_URL)
  ) {
    return "The practice server is not running. Start it in a second terminal: npm run mock";
  }
  if (/fetch failed|ENOTFOUND|ECONN|ETIMEDOUT/.test(text))
    return "Cannot reach the server. Check the address, your network and VPN.";
  return "Ask your instructor.";
}

async function checkServer(base) {
  const step = async (label, work) => {
    try {
      ok(label, await work());
      return true;
    } catch (err) {
      bad(
        `${label}: ${err.message}${err.cause?.code ? ` (${err.cause.code})` : ""}`,
        err.help ?? explain(err),
      );
      return false;
    }
  };
  const problem = (message, help) =>
    Object.assign(new Error(message), { help });

  if (!/\/v\d+$/.test(base))
    note(
      "KIMI_BASE_URL does not end in /v1",
      "Most servers need it. Continue reading if something fails.",
    );

  const modelWorks = await step("The model exists", async () => {
    let list;
    try {
      list = await request(base, "/models");
    } catch (err) {
      if (!/HTTP 404/.test(err.message)) throw err;
      return "the server has no list of models, so this is not checked";
    }
    const ids = JSON.parse(list).data.map((m) => m.id);
    if (ids.includes(KIMI_MODEL)) return KIMI_MODEL;
    throw problem(
      `the server has no model "${KIMI_MODEL}"`,
      `Put one of these in KIMI_MODEL:\n${ids.slice(0, 30).join("\n")}`,
    );
  });
  if (!modelWorks) return; // the other checks would fail for the same reason

  let message;
  const question = {
    role: "user",
    content: "What is the weather in Seoul? Use the tool.",
  };
  const tools = [
    {
      type: "function",
      function: {
        name: "get_weather",
        description: "Get the current weather for a city",
        parameters: {
          type: "object",
          properties: { city: { type: "string" } },
          required: ["city"],
        },
      },
    },
  ];

  const toolsWork = await step(
    "Tool calling (the agent depends on it)",
    async () => {
      message = JSON.parse(
        await request(base, "/chat/completions", {
          messages: [question],
          tools,
        }),
      ).choices[0].message;
      const call = message.tool_calls?.[0];
      if (!call) {
        throw problem(
          "the model answered with text instead of a tool call",
          "Tool calling is probably off on the server. Only the server's administrator can change that\n" +
            "(for vLLM: --enable-auto-tool-choice and the right --tool-call-parser).",
        );
      }
      JSON.parse(call.function.arguments);
      return `${call.function.name} ${call.function.arguments}`;
    },
  );

  if (toolsWork) {
    if (message.reasoning_content) ok("Thinking arrives as reasoning_content");
    else
      note(
        "No reasoning_content in the reply",
        "The lessons work, but no thinking will be shown.",
      );

    await step("Sending a tool result back", async () => {
      const results = message.tool_calls.map((call) => ({
        role: "tool",
        tool_call_id: call.id,
        content: "Sunny, 21 degrees",
      }));
      const reply = JSON.parse(
        await request(base, "/chat/completions", {
          messages: [question, message, ...results],
          tools,
        }),
      ).choices[0].message;
      return (reply.content ?? "").replace(/\s+/g, " ").slice(0, 60);
    });
  }

  await step("Streaming", async () => {
    const text = await request(base, "/chat/completions", {
      messages: [{ role: "user", content: "Say hello in three words." }],
      stream: true,
      stream_options: { include_usage: true },
    });
    const count = text
      .split("\n")
      .filter((line) => line.startsWith("data:")).length;
    if (count < 2)
      throw problem(
        "the reply did not arrive in pieces",
        "Is there a proxy between you and the server?",
      );
    return `${count} pieces${/"total_tokens"/.test(text) ? "" : ", no token counts: lesson 10 will estimate them"}`;
  });
}
