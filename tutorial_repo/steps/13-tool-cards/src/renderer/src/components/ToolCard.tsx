// ToolCard.tsx: one tool call. Click it to see the result.
import type { ToolItem } from "../chat";

export function ToolCard({ item }: { item: ToolItem }) {
  const { name, args, result } = item;
  const failed = result?.startsWith("Error");
  const icon = result === undefined ? "⏳" : failed ? "⚠️" : "✅";

  return (
    <details className="tool">
      <summary>
        {icon} <strong>{name}</strong>{" "}
        <code className="args">{Object.values(args).join(" ")}</code>
      </summary>
      <pre className={failed ? "failed" : ""}>{result ?? "Running…"}</pre>
    </details>
  );
}
