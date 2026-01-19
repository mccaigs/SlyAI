import { WorkspaceView } from "./workspace-view";

interface WorkspacePageProps {
  params: Promise<{ id: string }>;
}

export default async function WorkspacePage({ params }: WorkspacePageProps) {
  const { id } = await params;
  return <WorkspaceView workspaceId={id} />;
}
