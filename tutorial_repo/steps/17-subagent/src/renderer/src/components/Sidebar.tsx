// Sidebar.tsx: the saved conversations.
import type { SessionList } from "../../../main/chat";

interface Props {
  list: SessionList;
  busy: boolean;
  onNew: () => void;
  onOpen: (id: string) => void;
  onSettings: () => void;
}

export function Sidebar(props: Props) {
  const { list, busy, onNew, onOpen, onSettings } = props;
  return (
    <aside className="sidebar">
      <button onClick={onNew} disabled={busy}>
        New chat
      </button>
      <nav>
        {list.sessions.map(({ id, title }) => (
          <button
            key={id}
            title={title}
            disabled={busy}
            aria-current={id === list.current}
            onClick={() => onOpen(id)}
          >
            {title}
          </button>
        ))}
      </nav>
      <button onClick={onSettings} disabled={busy}>
        Settings
      </button>
    </aside>
  );
}
