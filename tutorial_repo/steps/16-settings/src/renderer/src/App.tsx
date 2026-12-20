// App.tsx: the whole window.
import { useEffect, useState } from "react";
import type { SessionList } from "../../main/chat";
import { addEvent, itemsFromMessages, type Item } from "./chat";
import { Composer } from "./components/Composer";
import { MessageList } from "./components/MessageList";
import { SettingsDialog } from "./components/SettingsDialog";
import { Sidebar } from "./components/Sidebar";
import { StatusLine, type Usage } from "./components/StatusLine";

const NO_SESSIONS: SessionList = { current: "", sessions: [] };

export function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState<Usage>();
  const [sessions, setSessions] = useState(NO_SESSIONS);
  const [showSettings, setShowSettings] = useState(false);

  async function refreshSessions() {
    setSessions((await window.agent.listSessions()) ?? NO_SESSIONS);
  }

  // Subscribe once, when the window opens. The returned function unsubscribes.
  useEffect(
    () =>
      window.agent.onEvent((event) => {
        if (event.type === "usage") setUsage(event);
        else setItems((old) => addEvent(old, event));
      }),
    [],
  );

  useEffect(() => {
    void refreshSessions();
    // The first start: nothing works without a key, so ask for it.
    void window.agent
      .getSettings()
      .then(({ hasKey }) => setShowSettings(!hasKey));
  }, []);

  async function send(text: string) {
    setItems((old) => [...old, { kind: "user", text }]);
    setBusy(true);
    await window.agent.send(text); // the answer arrives as events
    setBusy(false);
    await refreshSessions();
  }

  async function newChat() {
    await window.agent.newSession();
    setItems([]);
    setUsage(undefined);
    await refreshSessions();
  }

  async function openChat(id: string) {
    const messages = await window.agent.openSession(id);
    if (!messages) return; // the problem is shown as a notice
    setItems(itemsFromMessages(messages));
    setUsage(undefined);
    await refreshSessions();
  }

  return (
    <div className="app">
      <Sidebar
        list={sessions}
        busy={busy}
        onNew={newChat}
        onOpen={openChat}
        onSettings={() => setShowSettings(true)}
      />
      <main>
        <MessageList items={items} />
        <Composer busy={busy} onSend={send} onStop={window.agent.stop} />
        <StatusLine usage={usage} />
      </main>
      {showSettings && (
        <SettingsDialog onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
}
