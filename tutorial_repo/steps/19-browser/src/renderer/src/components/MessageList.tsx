// MessageList.tsx: draws every item of the chat.
import { useEffect, useRef } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Item } from "../chat";
import { ToolCard } from "./ToolCard";

function Message({ item }: { item: Item }) {
  switch (item.kind) {
    case "assistant":
      // react-markdown builds React elements, so HTML from the model stays text.
      return (
        <div className="assistant">
          <Markdown remarkPlugins={[remarkGfm]}>{item.text}</Markdown>
        </div>
      );
    case "thinking":
      return (
        <details className="thinking">
          <summary>Thinking</summary>
          <p>{item.text}</p>
        </details>
      );
    case "tool":
      return <ToolCard item={item} />;
    default:
      return <div className={item.kind}>{item.text}</div>;
  }
}

export function MessageList({ items }: { items: Item[] }) {
  const list = useRef<HTMLDivElement>(null);

  // Show every new item, even if an open card has pushed it out of sight.
  // The list is upside down (column-reverse in styles.css), so 0 is the bottom.
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [items.length]);

  return (
    <div className="messages" ref={list}>
      <div className="column">
        {items.length === 0 && (
          <div className="empty">
            <h1>Mini Hermes</h1>
            <p>Ask about the files in your workspace.</p>
          </div>
        )}
        {items.map((item, index) => (
          <Message key={index} item={item} />
        ))}
      </div>
    </div>
  );
}
