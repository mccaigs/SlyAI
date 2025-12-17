const commands = [
  {
    category: "Research",
    actions: ["/deepsearch topic", "/summarise pdf", "/cite source"],
  },
  {
    category: "Create",
    actions: ["/brainstorm", "/design brief", "/image"],
  },
  {
    category: "Control",
    actions: ["/switch agent", "/think", "/compare"],
  },
];

export function SlashPreview() {
  return (
    <div className="glass-panel space-y-4 p-6">
      <div>
        <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Slash menu</p>
        <h3 className="text-lg font-semibold text-slate-900">Type “/” to command</h3>
        <p className="text-sm text-muted-foreground">
          Categorised actions with keyboard hints for lightning-fast workflows.
        </p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 shadow-inner">
        <div className="mb-3 flex items-center justify-between text-xs font-medium text-slate-500">
          <span>Action</span>
          <span>Shortcut</span>
        </div>
        <div className="space-y-4">
          {commands.map((command) => (
            <div key={command.category}>
              <p className="text-xs font-semibold uppercase tracking-widest text-indigo-500">
                {command.category}
              </p>
              <ul className="mt-2 space-y-2">
                {command.actions.map((action) => (
                  <li
                    key={action}
                    className="flex items-center justify-between rounded-full bg-white px-3 py-2 text-sm font-medium text-slate-700"
                  >
                    <span>{action}</span>
                    <kbd className="rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold uppercase">
                      ↵ enter
                    </kbd>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
