// App.tsx: the whole window.
import { useEffect, useState } from "react";
import { addEvent, type Item } from "./chat";
import { Composer } from "./components/Composer";
import { MessageList } from "./components/MessageList";
import { StatusLine, type Usage } from "./components/StatusLine";

export function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState<Usage>();

  // Subscribe once, when the window opens. The returned function unsubscribes.
  useEffect(
    () =>
      window.agent.onEvent((event) => {
        if (event.type === "usage") setUsage(event);
        else setItems((old) => addEvent(old, event));
      }),
    [],
  );

  async function send(text: string) {
    setItems((old) => [...old, { kind: "user", text }]);
    setBusy(true);
    await window.agent.send(text); // the answer arrives as events
    setBusy(false);
  }

  return (
    <div className="app">
      <main>
        <MessageList items={items} />
        <Composer busy={busy} onSend={send} onStop={window.agent.stop} />
        <StatusLine usage={usage} />
      </main>
    </div>
  );
}
