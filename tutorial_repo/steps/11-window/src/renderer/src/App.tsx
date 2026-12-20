// App.tsx: the whole window. It echoes for now; lesson 12 connects the agent.
import { useState } from "react";
import type { Item } from "./chat";
import { Composer } from "./components/Composer";
import { MessageList } from "./components/MessageList";

export function App() {
  const [items, setItems] = useState<Item[]>([]);

  function send(text: string) {
    setItems((old) => [
      ...old,
      { kind: "user", text },
      { kind: "assistant", text: `You said: ${text}` },
    ]);
  }

  return (
    <div className="app">
      <main>
        <MessageList items={items} />
        <Composer busy={false} onSend={send} />
      </main>
    </div>
  );
}
