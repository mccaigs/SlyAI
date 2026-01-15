export interface Workspace {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  inviteCode: string | null;
  createdAt: string;
  updatedAt: string;
  lastAccessedAt: string;
  role: 'owner' | 'member';
  user: {
    id: string;
    name: string | null;
    image: string | null;
  };
  _count: {
    files: number;
    notes: number;
    messages: number;
    members: number;
  };
}

export interface WorkspaceMember {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  joinedAt: string;
  role: string;
}

export interface WorkspaceFile {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  isProcessed: boolean;
  uploadedAt: string;
  addedAt: string;
}

export interface WorkspaceMessage {
  id: string;
  workspaceId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  modelId: string | null;
  createdAt: string;
}
