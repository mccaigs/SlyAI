interface Source {
  id: string;
  title: string;
  snippet: string;
  url: string;
  confidence: number;
  tags?: string[];
}

function getHostname(url: string) {
  try {
    return new URL(url).hostname;
  } catch (error) {
    return "unknown-source";
  }
}

interface DeepSearchPanelProps {
  loading?: boolean;
  sources: Source[];
}

export function DeepSearchPanel({ sources, loading }: DeepSearchPanelProps) {
  return (
    <div className="glass-panel space-y-4 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Sources</p>
          <h3 className="text-lg font-semibold text-slate-900">DeepSearch citations</h3>
        </div>
        <span className="text-xs font-semibold text-indigo-600">
          {loading ? "Updating…" : `${sources.length} results`}
        </span>
      </div>
      <div className="space-y-3">
        {sources.map((source) => (
          <article
            key={source.id}
            className="rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm"
          >
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{getHostname(source.url)}</span>
              <span className="font-semibold text-emerald-600">
                {(source.confidence * 100).toFixed(0)}% confidence
              </span>
            </div>
            <h4 className="mt-2 text-base font-semibold text-slate-900">
              {source.title}
            </h4>
            <p className="mt-1 text-sm text-slate-600">{source.snippet}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
              {source.tags?.map((tag) => (
                <span key={tag} className="rounded-full bg-slate-100 px-3 py-1">
                  {tag}
                </span>
              ))}
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 hover:underline"
              >
                View
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
