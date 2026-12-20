// subagent.ts: an agent that another agent can call. It is only one more tool.
import type { Message } from "./llm";
import { runAgent, type RunOptions } from "./loop";
import { WEB_RULES } from "./prompt";
import { textArg, type Tool } from "./tools";

const HELPER_PROMPT = `You are a helper that does one task for another agent.
Use your tools. Nobody can answer questions, so decide for yourself.
Finish with a short, complete answer. Only that answer is passed on.`;

type Base = Pick<RunOptions, "config" | "tools" | "approve">;

/** `tools` are the helper's tools. "delegate" is not one of them, or it could
 *  start helpers that start helpers, without end. */
export function delegateTool({ config, tools, approve }: Base): Tool {
  return {
    name: "delegate",
    description:
      "Give one separate task to a helper with a fresh, empty conversation. " +
      "You get only its final answer, so your own conversation stays short. " +
      "Good for tasks that need reading many files or web pages.",
    parameters: {
      type: "object",
      properties: {
        task: {
          type: "string",
          description: "Everything the helper must know. It sees nothing else.",
        },
      },
      required: ["task"],
    },
    async run(args, { callId, note, signal }) {
      const history: Message[] = [
        { role: "user", content: textArg(args, "task") },
      ];
      await runAgent({
        config,
        system: `${HELPER_PROMPT}\n\n${WEB_RULES}`,
        history,
        tools,
        maxSteps: 15,
        signal,
        emit: (event) => {
          if (event.type !== "tool_start") return;
          note(`${event.name} ${JSON.stringify(event.args)}`);
        },
        // The question appears on the card of the "delegate" call.
        approve: (request) => approve({ ...request, id: callId }),
      });
      const last = history.at(-1);
      if (last?.role === "assistant" && last.content) return last.content;
      return "Error: the helper did not finish its task.";
    },
  };
}
