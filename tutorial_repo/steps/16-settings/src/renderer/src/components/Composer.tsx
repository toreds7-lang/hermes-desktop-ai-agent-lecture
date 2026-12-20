// Composer.tsx: the box you type in.
import { useState, type KeyboardEvent } from "react";

interface Props {
  busy: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}

export function Composer({ busy, onSend, onStop }: Props) {
  const [draft, setDraft] = useState("");

  function send() {
    const text = draft.trim();
    if (!text || busy) return;
    onSend(text);
    setDraft("");
  }

  function onKeyDown(event: KeyboardEvent) {
    // While you compose a Korean letter, Enter only finishes the letter.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  }

  return (
    <div className="composer">
      <textarea
        autoFocus
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Message Mini Hermes (Shift+Enter for a new line)"
      />
      {busy ? (
        <button onClick={onStop}>Stop</button>
      ) : (
        <button className="primary" disabled={!draft.trim()} onClick={send}>
          Send
        </button>
      )}
    </div>
  );
}
