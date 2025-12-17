const agents = [
  {
    name: "Athena",
    focus: "Research copilots",
    description: "DeepSearch orchestration with citation guardrails and timeline context.",
    tag: "Featured",
  },
  {
    name: "Studio Mentor",
    focus: "Design critique",
    description: "Uploads Figma frames, drafts structured critiques, and suggests next steps.",
    tag: "Top rated",
  },
  {
    name: "Code Alchemy",
    focus: "Data + code",
    description: "Pairs o3-mini reasoning with unit-test scaffolding and telemetry hooks.",
    tag: "Trending",
  },
];

export function AgentsSpotlight() {
  return (
    <div className="glass-panel space-y-4 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-fuchsia-500">Agents Store</p>
          <h3 className="text-lg font-semibold text-slate-900">Curated copilots</h3>
        </div>
        <button className="text-sm font-medium text-fuchsia-600 hover:text-fuchsia-700">Browse</button>
      </div>
      <div className="space-y-3">
        {agents.map((agent) => (
          <div
            key={agent.name}
            className="rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm uppercase tracking-widest text-slate-500">{agent.focus}</p>
                <h4 className="text-lg font-semibold text-slate-900">{agent.name}</h4>
              </div>
              <span className="rounded-full bg-fuchsia-100 px-3 py-1 text-xs font-semibold text-fuchsia-700">
                {agent.tag}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600">{agent.description}</p>
            <div className="mt-3 flex gap-2 text-xs text-slate-500">
              <span className="rounded-full bg-slate-100 px-3 py-1">Add to workspace</span>
              <span className="rounded-full border border-slate-200 px-3 py-1">Preview</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
