// cli.ts: one question, one answer. An LLM API is an ordinary HTTP request.
process.loadEnvFile(); // reads the .env file in the current folder

const response = await fetch(`${process.env.KIMI_BASE_URL}/chat/completions`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${process.env.KIMI_API_KEY}`,
  },
  body: JSON.stringify({
    model: process.env.KIMI_MODEL,
    messages: [
      { role: "system", content: "You are a concise assistant." },
      { role: "user", content: "In one sentence: what is an AI agent?" },
    ],
  }),
});

const data = await response.json();
if (!response.ok) {
  console.error(`HTTP ${response.status}`, data);
  process.exit(1);
}

const message = data.choices[0].message;
console.log("thinking:", message.reasoning_content);
console.log("answer:", message.content);
console.log("usage:", data.usage);
