// SettingsDialog.tsx: server, key, model and workspace. A saved key is never shown.
import { useEffect, useRef, useState } from "react";
import type { Settings } from "../../../main/settings";

/** Electron puts its own words in front of an error from the main process. */
const readable = (err: unknown) =>
  (err as Error).message.replace(/^Error invoking remote method '.*?': /, "");

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState<Settings>({
    baseUrl: "",
    model: "",
    workspace: "",
  });
  const [key, setKey] = useState("");
  const [hasKey, setHasKey] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    dialog.current?.showModal();
    void window.agent.getSettings().then(({ hasKey, ...settings }) => {
      setForm(settings);
      setHasKey(hasKey);
    });
  }, []);

  const change = (part: Partial<Settings>) => setForm({ ...form, ...part });

  async function chooseFolder() {
    const workspace = await window.agent.chooseFolder();
    if (workspace) change({ workspace });
  }

  async function test() {
    setMessage("Connecting…");
    setMessage(
      await window.agent.testConnection(form, key.trim()).catch(readable),
    );
  }

  async function save() {
    try {
      await window.agent.saveSettings(form, key.trim());
      onClose();
    } catch (err) {
      setMessage(readable(err));
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose}>
      <h2>Settings</h2>
      <label>
        Server address (ends in /v1)
        <input
          value={form.baseUrl}
          onChange={(event) => change({ baseUrl: event.target.value })}
        />
      </label>
      <label>
        API key
        <input
          type="password"
          value={key}
          placeholder={hasKey ? "Saved. Leave empty to keep it." : ""}
          onChange={(event) => setKey(event.target.value)}
        />
      </label>
      <label>
        Model
        <input
          value={form.model}
          onChange={(event) => change({ model: event.target.value })}
        />
      </label>
      <label>
        Workspace folder
        <input
          value={form.workspace}
          onChange={(event) => change({ workspace: event.target.value })}
        />
      </label>
      <button onClick={chooseFolder}>Choose folder…</button>
      <p className="message" role="status">
        {message}
      </p>
      <div className="buttons">
        <button onClick={test}>Test connection</button>
        <button onClick={onClose}>Cancel</button>
        <button className="primary" onClick={save}>
          Save
        </button>
      </div>
    </dialog>
  );
}
