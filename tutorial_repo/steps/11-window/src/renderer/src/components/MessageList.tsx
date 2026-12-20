// MessageList.tsx: draws every item of the chat.
import type { Item } from "../chat";

export function MessageList({ items }: { items: Item[] }) {
  return (
    <div className="messages">
      <div className="column">
        {items.length === 0 && (
          <div className="empty">
            <h1>Mini Hermes</h1>
            <p>Ask about the files in your workspace.</p>
          </div>
        )}
        {items.map((item, index) => (
          <div key={index} className={item.kind}>
            {item.text}
          </div>
        ))}
      </div>
    </div>
  );
}
