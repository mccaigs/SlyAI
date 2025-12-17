interface ThinkingPanelProps {
  mode: string;
  items: { title: string; description: string }[];
  streaming?: boolean;
}

export function ThinkingPanel({ mode, items, streaming }: ThinkingPanelProps) {
  return (
    <div className="glass-panel space-y-4 p-5">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>R1 Thinking Process</span>
        <span className={streaming ? "text-emerald-600" : "text-slate-400"}>
          {streaming ? "Live" : mode}
        </span>
      </div>
      <div className="space-y-3 text-sm text-slate-600">
        {items.map((item) => (
          <div key={item.title} className="rounded-2xl border border-slate-200 bg-white/90 p-3">
            <p className="text-xs uppercase tracking-widest text-indigo-500">{item.title}</p>
            <p className="mt-1 text-sm text-slate-600">{item.description}</p>
          </div>
        ))}
        {streaming && (
          <p className="text-xs text-slate-400">Gathering more context…</p>
        )}
      </div>
    </div>
  );
}
