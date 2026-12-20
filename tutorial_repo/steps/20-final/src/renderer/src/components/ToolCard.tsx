// ToolCard.tsx: one tool call. Click it to see the result.
import { useState } from "react";
import type { ApprovalRequest } from "../../../agent/loop";
import type { ToolItem } from "../chat";

export function ToolCard({ item }: { item: ToolItem }) {
  const { name, args, notes, result, approval } = item;
  const failed = result?.startsWith("Error");
  const icon = result === undefined ? "⏳" : failed ? "⚠️" : "✅";

  return (
    <div className="tool">
      <details>
        <summary>
          {icon} <strong>{name}</strong>{" "}
          <code className="args">{Object.values(args).join(" ")}</code>
        </summary>
        {notes.length > 0 && <pre className="args">{notes.join("\n")}</pre>}
        <pre className={failed ? "failed" : ""}>{result ?? "Running…"}</pre>
      </details>
      {approval && result === undefined && <Approval request={approval} />}
    </div>
  );
}

/** Shows exactly what will run, because a person has to judge it. */
function Approval({ request }: { request: ApprovalRequest }) {
  const [answered, setAnswered] = useState<ApprovalRequest>();
  const { id, name, args, detail } = request;

  function answer(allowed: boolean) {
    setAnswered(request);
    void window.agent.answer(id, allowed);
  }

  if (answered === request) return null;
  return (
    <div className="approval">
      <p>Allow {name}?</p>
      {detail && <p>{detail}</p>}
      {Object.entries(args).map(([key, value]) => (
        <pre key={key}>
          {key}: {String(value)}
        </pre>
      ))}
      <div className="buttons">
        <button className="primary" onClick={() => answer(true)}>
          Allow
        </button>
        <button onClick={() => answer(false)}>Deny</button>
      </div>
    </div>
  );
}
