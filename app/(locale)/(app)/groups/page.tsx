import { Users2, Lock, Sparkles, BookOpen, MessageSquare } from "lucide-react";

export default function GroupsPage() {
  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <div>
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl flex items-center gap-2">
            <Users2 className="h-6 w-6" />
            Groups
          </h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Small, focused AI-powered study groups for coursework, projects, and research.
          </p>
        </div>

        <div className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-border/40 bg-muted/10 p-8 sm:p-12">
          <div className="rounded-full bg-primary/10 p-5">
            <Users2 className="h-12 w-12 text-primary" />
          </div>

          <h2 className="mt-6 text-xl font-semibold text-foreground sm:text-2xl">
            Groups are coming soon
          </h2>
          <p className="mt-3 max-w-lg text-center text-sm text-muted-foreground leading-relaxed">
            Groups will let you collaborate with up to 5 classmates in shared AI-powered spaces.
            Each group gets shared instructions that guide the AI for your specific project or course.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-3 w-full max-w-2xl">
            <div className="rounded-xl border border-border/40 bg-card p-4 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <MessageSquare className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-3 text-sm font-medium text-foreground">Shared AI Chat</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Group conversations with AI context tailored to your project.
              </p>
            </div>
            <div className="rounded-xl border border-border/40 bg-card p-4 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Sparkles className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-3 text-sm font-medium text-foreground">AI Instructions</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Set shared instructions so the AI understands your group&apos;s goals.
              </p>
            </div>
            <div className="rounded-xl border border-border/40 bg-card p-4 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <BookOpen className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-3 text-sm font-medium text-foreground">Coursework Focus</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Built for essays, dissertations, lab reports, and group projects.
              </p>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-2 rounded-lg border border-border/40 bg-muted/30 px-4 py-2.5">
            <Lock className="h-4 w-4 text-muted-foreground shrink-0" />
            <p className="text-xs text-muted-foreground">
              Groups will be available exclusively on paid plans. All group members must have an active subscription.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
