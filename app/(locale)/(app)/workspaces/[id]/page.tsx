import { WorkspaceView } from "./workspace-view";

interface WorkspacePageProps {
  params: { id: string };
}

export default function WorkspacePage({ params }: WorkspacePageProps) {
  return <WorkspaceView workspaceId={params.id} />;
}
