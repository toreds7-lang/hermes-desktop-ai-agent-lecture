// StatusLine.tsx: how full the conversation is.

export interface Usage {
  tokens: number;
  limit: number;
}

export function StatusLine({ usage }: { usage?: Usage }) {
  if (!usage) return <div className="status" />;
  const { tokens, limit } = usage;
  return (
    <div className="status">
      <progress value={tokens} max={limit} />
      {tokens.toLocaleString()} of {limit.toLocaleString()} tokens
    </div>
  );
}
