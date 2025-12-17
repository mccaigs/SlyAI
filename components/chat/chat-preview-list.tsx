const sessions = [
  {
    id: "res-analytics",
    title: "DeepSearch: Renewable energy policy brief",
    mode: "DeepSearch",
    updatedAt: "2m ago",
    participants: ["Ava", "Noah"],
  },
  {
    id: "study-group",
    title: "Study Group · Cognitive Psychology exam",
    mode: "Think",
    updatedAt: "12m ago",
    participants: ["Lena", "Raj", "Mara"],
  },
  {
    id: "agent-design",
    title: "Agent build · Architecture portfolio coach",
    mode: "Draft",
    updatedAt: "32m ago",
    participants: ["You"],
  },
];

export function ChatPreviewList() {
  return (
    <div className="glass-panel space-y-4 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-indigo-500">Recents</p>
          <h3 className="text-lg font-semibold text-slate-900">Live sessions</h3>
        </div>
        <button className="text-sm font-medium text-indigo-600 hover:text-indigo-700">View all</button>
      </div>
      <ul className="space-y-3">
        {sessions.map((session) => (
          <li
            key={session.id}
            className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-slate-500">{session.mode}</p>
                <p className="text-base font-semibold text-slate-900">{session.title}</p>
              </div>
              <span className="text-xs font-medium text-slate-500">{session.updatedAt}</span>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
                {session.participants.length} active
              </span>
              <div className="flex -space-x-2">
                {session.participants.map((name) => (
                  <span
                    key={name}
                    className="h-7 w-7 rounded-full border-2 border-white bg-gradient-to-br from-indigo-400 to-indigo-600 text-center text-[10px] font-semibold leading-6 text-white"
                  >
                    {name.slice(0, 2)}
                  </span>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
