import { WorkspaceList } from "@/components/workspaces";

export default function WorkspacesPage() {
  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Workspaces</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">
          Academic containers for assignments, projects, and dissertations.
        </p>
        <div className="mt-6 sm:mt-8">
          <WorkspaceList />
        </div>
      </div>
    </div>
  );
}
