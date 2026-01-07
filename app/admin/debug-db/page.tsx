import { getChatSessions, createChatSession } from "@/app/actions";

export default async function DebugDBPage() {
  // Test database connection
  const sessions = await getChatSessions();

  return (
    <div className="min-h-screen bg-background p-8">
      <h1 className="text-2xl font-bold text-foreground mb-4">Database Debug</h1>
      
      <div className="space-y-4">
        <section className="glass-panel p-4">
          <h2 className="text-lg font-semibold text-foreground mb-2">Chat Sessions ({sessions.length})</h2>
          {sessions.length === 0 ? (
            <p className="text-muted-foreground">No sessions found</p>
          ) : (
            <ul className="space-y-2">
              {sessions.map((session: any) => (
                <li key={session.id} className="text-sm text-foreground border border-border rounded p-2">
                  <div className="font-medium">{session.title || "Untitled"}</div>
                  <div className="text-muted-foreground">
                    {session._count.messages} messages • Created {session.createdAt.toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass-panel p-4">
          <h2 className="text-lg font-semibold text-foreground mb-2">Create Test Session</h2>
          <form
            action={async (formData) => {
              "use server";
              const title = formData.get("title") as string;
              await createChatSession(title);
            }}
            className="space-y-2"
          >
            <input
              name="title"
              placeholder="Session title"
              className="w-full px-3 py-2 border border-border rounded bg-background text-foreground"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-primary text-primary-foreground rounded hover:bg-primary/90"
            >
              Create Session
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
