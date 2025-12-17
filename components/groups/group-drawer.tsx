const members = [
  { name: "Amelia", role: "Facilitator", status: "Speaking" },
  { name: "Theo", role: "Research", status: "Typing" },
  { name: "Maya", role: "Notes", status: "Listening" },
  { name: "Elias", role: "Audio room", status: "Muted" },
];

export function GroupDrawer() {
  return (
    <div className="glass-panel space-y-4 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-rose-500">Group Room</p>
          <h3 className="text-lg font-semibold text-slate-900">Study Sprint · Media Theory</h3>
        </div>
        <button className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">
          Manage
        </button>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white/90 p-4">
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Voice Room</span>
          <span className="font-semibold text-emerald-600">Live</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">Join Audio</button>
          <button className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600">
            Record
          </button>
        </div>
      </div>
      <ul className="space-y-3">
        {members.map((member) => (
          <li
            key={member.name}
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white/80 px-4 py-3"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">{member.name}</p>
              <p className="text-xs text-muted-foreground">{member.role}</p>
            </div>
            <span className="text-xs font-medium text-slate-500">{member.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
