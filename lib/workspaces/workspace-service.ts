/**
 * Workspace Service
 * 
 * Workspaces are academic containers for assignments, coursework, dissertations.
 * Each workspace = one academic goal with persistent AI context.
 * 
 * Features:
 * - Files (uploaded and indexed for AI context)
 * - Notes (quick notes within workspace)
 * - Dedicated workspace chat (persistent, scoped)
 * - Members (optional invite-based collaboration)
 * 
 * AI behaviour: Uses all files and messages in workspace when responding.
 * No cross-workspace leakage.
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import { canUse } from "@/lib/entitlements";
import { nanoid } from "nanoid";

export class WorkspaceLimitError extends Error {
  constructor(message: string, public readonly limitType: string) {
    super(message);
    this.name = "WorkspaceLimitError";
  }
}

/**
 * Get workspace limits for a user
 */
async function getWorkspaceLimits(userId: string) {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = await prisma.plan.findUnique({
    where: { slug: subscription?.plan || "free" },
    include: { planLimits: true },
  });

  return {
    workspacesEnabled: plan?.planLimits?.workspacesEnabled ?? false,
    maxWorkspaces: plan?.planLimits?.maxWorkspaces ?? 0,
  };
}

/**
 * Create a workspace
 */
export async function createWorkspace(params: {
  userId: string;
  name: string;
  description?: string;
  color?: string;
  icon?: string;
}) {
  // Check entitlement
  const entitlement = await canUse(params.userId, "workspaces");
  if (!entitlement.allowed) {
    throw new WorkspaceLimitError(
      entitlement.featureDisabled 
        ? "Workspaces are not available on your plan. Upgrade to unlock this feature."
        : `You've reached your workspace limit (${entitlement.limit}). Upgrade for more.`,
      entitlement.featureDisabled ? "feature_disabled" : "max_workspaces"
    );
  }

  const workspace = await prisma.workspace.create({
    data: {
      id: generateId(),
      userId: params.userId,
      name: params.name,
      description: params.description,
      color: params.color,
      icon: params.icon,
    },
  });

  return workspace;
}

/**
 * Check if user has access to a workspace (owner or member)
 */
export async function hasWorkspaceAccess(workspaceId: string, userId: string): Promise<{ hasAccess: boolean; role: 'owner' | 'member' | null }> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { userId: true },
  });

  if (!workspace) {
    return { hasAccess: false, role: null };
  }

  // Owner check
  if (workspace.userId === userId) {
    return { hasAccess: true, role: 'owner' };
  }

  // Member check
  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId },
    },
  });

  if (membership) {
    return { hasAccess: true, role: 'member' };
  }

  return { hasAccess: false, role: null };
}

/**
 * Get a workspace by ID (owner or member access)
 */
export async function getWorkspace(workspaceId: string, userId: string) {
  const access = await hasWorkspaceAccess(workspaceId, userId);
  if (!access.hasAccess) {
    throw new Error("Workspace not found or access denied");
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      files: {
        select: {
          fileId: true,
          addedAt: true,
        },
      },
      notes: {
        select: {
          id: true,
          title: true,
          content: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
      },
      chatSessions: {
        select: {
          chatSessionId: true,
          addedAt: true,
        },
      },
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
        },
      },
      _count: {
        select: {
          messages: true,
        },
      },
    },
  });

  if (!workspace) {
    throw new Error("Workspace not found");
  }

  // Update last accessed
  await prisma.workspace.update({
    where: { id: workspaceId },
    data: { lastAccessedAt: new Date() },
  });

  return { ...workspace, userRole: access.role };
}

/**
 * List user's workspaces (owned + member of)
 */
export async function listWorkspaces(userId: string) {
  // Get workspaces user owns
  const ownedWorkspaces = await prisma.workspace.findMany({
    where: { userId },
    include: {
      _count: {
        select: {
          files: true,
          notes: true,
          messages: true,
          members: true,
        },
      },
      user: {
        select: {
          id: true,
          name: true,
          image: true,
        },
      },
    },
  });

  // Get workspaces user is a member of
  const memberWorkspaces = await prisma.workspace.findMany({
    where: {
      members: {
        some: { userId },
      },
    },
    include: {
      _count: {
        select: {
          files: true,
          notes: true,
          messages: true,
          members: true,
        },
      },
      user: {
        select: {
          id: true,
          name: true,
          image: true,
        },
      },
    },
  });

  // Combine and dedupe (in case of overlap)
  const allWorkspaces = [
    ...ownedWorkspaces.map(w => ({ ...w, role: 'owner' as const })),
    ...memberWorkspaces
      .filter(w => !ownedWorkspaces.some(o => o.id === w.id))
      .map(w => ({ ...w, role: 'member' as const })),
  ];

  // Sort by last accessed
  return allWorkspaces.sort((a, b) => 
    new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime()
  );
}

/**
 * Update a workspace
 */
export async function updateWorkspace(params: {
  workspaceId: string;
  userId: string;
  name?: string;
  description?: string;
  color?: string;
  icon?: string;
}) {
  const workspace = await prisma.workspace.findFirst({
    where: {
      id: params.workspaceId,
      userId: params.userId,
    },
  });

  if (!workspace) {
    throw new Error("Workspace not found or access denied");
  }

  const updateData: Record<string, unknown> = {};
  if (params.name !== undefined) updateData.name = params.name;
  if (params.description !== undefined) updateData.description = params.description;
  if (params.color !== undefined) updateData.color = params.color;
  if (params.icon !== undefined) updateData.icon = params.icon;

  return prisma.workspace.update({
    where: { id: params.workspaceId },
    data: updateData,
  });
}

/**
 * Delete a workspace
 */
export async function deleteWorkspace(workspaceId: string, userId: string) {
  const workspace = await prisma.workspace.findFirst({
    where: {
      id: workspaceId,
      userId,
    },
  });

  if (!workspace) {
    throw new Error("Workspace not found or access denied");
  }

  await prisma.workspace.delete({
    where: { id: workspaceId },
  });
}

/**
 * Add a file to a workspace
 */
export async function addFileToWorkspace(workspaceId: string, fileId: string, userId: string) {
  // Verify workspace ownership
  const workspace = await prisma.workspace.findFirst({
    where: { id: workspaceId, userId },
  });

  if (!workspace) {
    throw new Error("Workspace not found or access denied");
  }

  // Verify file ownership
  const file = await prisma.userFile.findFirst({
    where: { id: fileId, userId },
  });

  if (!file) {
    throw new Error("File not found or access denied");
  }

  // Check if already added
  const existing = await prisma.workspaceFile.findUnique({
    where: {
      workspaceId_fileId: { workspaceId, fileId },
    },
  });

  if (existing) {
    return existing;
  }

  return prisma.workspaceFile.create({
    data: {
      id: generateId(),
      workspaceId,
      fileId,
    },
  });
}

/**
 * Remove a file from a workspace
 */
export async function removeFileFromWorkspace(workspaceId: string, fileId: string, userId: string) {
  // Verify workspace ownership
  const workspace = await prisma.workspace.findFirst({
    where: { id: workspaceId, userId },
  });

  if (!workspace) {
    throw new Error("Workspace not found or access denied");
  }

  await prisma.workspaceFile.delete({
    where: {
      workspaceId_fileId: { workspaceId, fileId },
    },
  });
}

/**
 * Create a note in a workspace
 */
export async function createWorkspaceNote(params: {
  workspaceId: string;
  userId: string;
  title?: string;
  content: string;
}) {
  // Verify workspace ownership
  const workspace = await prisma.workspace.findFirst({
    where: { id: params.workspaceId, userId: params.userId },
  });

  if (!workspace) {
    throw new Error("Workspace not found or access denied");
  }

  return prisma.workspaceNote.create({
    data: {
      id: generateId(),
      workspaceId: params.workspaceId,
      title: params.title,
      content: params.content,
    },
  });
}

/**
 * Update a workspace note
 */
export async function updateWorkspaceNote(params: {
  noteId: string;
  userId: string;
  title?: string;
  content?: string;
}) {
  // Verify ownership through workspace
  const note = await prisma.workspaceNote.findFirst({
    where: {
      id: params.noteId,
      workspace: { userId: params.userId },
    },
  });

  if (!note) {
    throw new Error("Note not found or access denied");
  }

  const updateData: Record<string, unknown> = {};
  if (params.title !== undefined) updateData.title = params.title;
  if (params.content !== undefined) updateData.content = params.content;

  return prisma.workspaceNote.update({
    where: { id: params.noteId },
    data: updateData,
  });
}

/**
 * Delete a workspace note
 */
export async function deleteWorkspaceNote(noteId: string, userId: string) {
  // Verify ownership through workspace
  const note = await prisma.workspaceNote.findFirst({
    where: {
      id: noteId,
      workspace: { userId },
    },
  });

  if (!note) {
    throw new Error("Note not found or access denied");
  }

  await prisma.workspaceNote.delete({
    where: { id: noteId },
  });
}

/**
 * Link a chat session to a workspace
 */
export async function linkChatToWorkspace(workspaceId: string, chatSessionId: string, userId: string) {
  // Verify workspace ownership
  const workspace = await prisma.workspace.findFirst({
    where: { id: workspaceId, userId },
  });

  if (!workspace) {
    throw new Error("Workspace not found or access denied");
  }

  // Verify chat session ownership
  const chatSession = await prisma.chatSession.findFirst({
    where: { id: chatSessionId, userId },
  });

  if (!chatSession) {
    throw new Error("Chat session not found or access denied");
  }

  // Check if already linked
  const existing = await prisma.workspaceChatSession.findUnique({
    where: {
      workspaceId_chatSessionId: { workspaceId, chatSessionId },
    },
  });

  if (existing) {
    return existing;
  }

  return prisma.workspaceChatSession.create({
    data: {
      id: generateId(),
      workspaceId,
      chatSessionId,
    },
  });
}

/**
 * Get workspace context for AI (files content, notes, etc.)
 */
export async function getWorkspaceContext(workspaceId: string, userId: string) {
  const workspace = await prisma.workspace.findFirst({
    where: { id: workspaceId, userId },
    include: {
      files: {
        include: {
          // Note: This would need a proper relation to UserFile
        },
      },
      notes: true,
    },
  });

  if (!workspace) {
    throw new Error("Workspace not found or access denied");
  }

  // Get file contents
  const fileIds = workspace.files.map(f => f.fileId);
  const files = await prisma.userFile.findMany({
    where: {
      id: { in: fileIds },
      userId,
    },
    select: {
      id: true,
      filename: true,
      extractedText: true,
    },
  });

  return {
    workspace: {
      id: workspace.id,
      name: workspace.name,
      description: workspace.description,
    },
    files: files.map(f => ({
      id: f.id,
      filename: f.filename,
      content: f.extractedText,
    })),
    notes: workspace.notes.map(n => ({
      id: n.id,
      title: n.title,
      content: n.content,
    })),
  };
}

/**
 * Get workspace statistics
 */
export async function getWorkspaceStats(userId: string) {
  const limits = await getWorkspaceLimits(userId);
  
  const count = await prisma.workspace.count({
    where: { userId },
  });

  return {
    workspacesEnabled: limits.workspacesEnabled,
    workspaceCount: count,
    maxWorkspaces: limits.maxWorkspaces,
    remainingWorkspaces: Math.max(0, limits.maxWorkspaces - count),
  };
}

// ============================================
// COLLABORATION: Member Management
// ============================================

/**
 * Generate an invite code for a workspace
 */
export async function generateInviteCode(workspaceId: string, userId: string) {
  const workspace = await prisma.workspace.findFirst({
    where: { id: workspaceId, userId }, // Only owner can generate
  });

  if (!workspace) {
    throw new Error("Workspace not found or you are not the owner");
  }

  const inviteCode = nanoid(12);

  await prisma.workspace.update({
    where: { id: workspaceId },
    data: { inviteCode },
  });

  return inviteCode;
}

/**
 * Revoke invite code for a workspace
 */
export async function revokeInviteCode(workspaceId: string, userId: string) {
  const workspace = await prisma.workspace.findFirst({
    where: { id: workspaceId, userId },
  });

  if (!workspace) {
    throw new Error("Workspace not found or you are not the owner");
  }

  await prisma.workspace.update({
    where: { id: workspaceId },
    data: { inviteCode: null },
  });
}

/**
 * Join a workspace via invite code
 */
export async function joinWorkspaceByCode(inviteCode: string, userId: string) {
  const workspace = await prisma.workspace.findUnique({
    where: { inviteCode },
    include: {
      _count: { select: { members: true } },
    },
  });

  if (!workspace) {
    throw new Error("Invalid invite code");
  }

  // Check if already owner
  if (workspace.userId === userId) {
    throw new Error("You are the owner of this workspace");
  }

  // Check if already a member
  const existingMember = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId: workspace.id, userId },
    },
  });

  if (existingMember) {
    throw new Error("You are already a member of this workspace");
  }

  // Add as member
  await prisma.workspaceMember.create({
    data: {
      id: generateId(),
      workspaceId: workspace.id,
      userId,
      role: "member",
      invitedBy: workspace.userId,
    },
  });

  return workspace;
}

/**
 * Remove a member from a workspace
 */
export async function removeMember(workspaceId: string, memberUserId: string, requestingUserId: string) {
  const workspace = await prisma.workspace.findFirst({
    where: { id: workspaceId, userId: requestingUserId }, // Only owner can remove
  });

  if (!workspace) {
    throw new Error("Workspace not found or you are not the owner");
  }

  // Cannot remove owner
  if (memberUserId === workspace.userId) {
    throw new Error("Cannot remove the workspace owner");
  }

  await prisma.workspaceMember.delete({
    where: {
      workspaceId_userId: { workspaceId, userId: memberUserId },
    },
  });
}

/**
 * Leave a workspace (for members)
 */
export async function leaveWorkspace(workspaceId: string, userId: string) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });

  if (!workspace) {
    throw new Error("Workspace not found");
  }

  // Owner cannot leave their own workspace
  if (workspace.userId === userId) {
    throw new Error("Owner cannot leave their own workspace. Delete it instead.");
  }

  await prisma.workspaceMember.delete({
    where: {
      workspaceId_userId: { workspaceId, userId },
    },
  });
}

/**
 * Get workspace members
 */
export async function getWorkspaceMembers(workspaceId: string, userId: string) {
  const access = await hasWorkspaceAccess(workspaceId, userId);
  if (!access.hasAccess) {
    throw new Error("Workspace not found or access denied");
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
        },
      },
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
        },
      },
    },
  });

  if (!workspace) {
    throw new Error("Workspace not found");
  }

  // Return owner + members
  return {
    owner: workspace.user,
    members: workspace.members.map(m => ({
      ...m.user,
      joinedAt: m.joinedAt,
      role: m.role,
    })),
  };
}

// ============================================
// WORKSPACE CHAT: Dedicated persistent chat
// ============================================

/**
 * Get workspace chat messages
 */
export async function getWorkspaceMessages(workspaceId: string, userId: string, options?: {
  limit?: number;
  before?: string; // Message ID for pagination
}) {
  const access = await hasWorkspaceAccess(workspaceId, userId);
  if (!access.hasAccess) {
    throw new Error("Workspace not found or access denied");
  }

  const limit = options?.limit || 50;

  const messages = await prisma.workspaceMessage.findMany({
    where: {
      workspaceId,
      ...(options?.before ? {
        createdAt: {
          lt: (await prisma.workspaceMessage.findUnique({
            where: { id: options.before },
            select: { createdAt: true },
          }))?.createdAt,
        },
      } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  // Return in chronological order
  return messages.reverse();
}

/**
 * Add a message to workspace chat
 */
export async function addWorkspaceMessage(params: {
  workspaceId: string;
  userId: string;
  role: "user" | "assistant";
  content: string;
  modelId?: string;
  toolCalls?: unknown;
}) {
  const access = await hasWorkspaceAccess(params.workspaceId, params.userId);
  if (!access.hasAccess) {
    throw new Error("Workspace not found or access denied");
  }

  const message = await prisma.workspaceMessage.create({
    data: {
      id: generateId(),
      workspaceId: params.workspaceId,
      userId: params.userId,
      role: params.role,
      content: params.content,
      modelId: params.modelId,
      toolCalls: params.toolCalls as never,
    },
  });

  // Update workspace lastAccessedAt
  await prisma.workspace.update({
    where: { id: params.workspaceId },
    data: { updatedAt: new Date() },
  });

  return message;
}

/**
 * Get full workspace context for AI (files content, notes, recent messages)
 * This is used to build the AI system prompt for workspace-scoped chat
 */
export async function getWorkspaceAIContext(workspaceId: string, userId: string) {
  const access = await hasWorkspaceAccess(workspaceId, userId);
  if (!access.hasAccess) {
    throw new Error("Workspace not found or access denied");
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      files: true,
      notes: true,
    },
  });

  if (!workspace) {
    throw new Error("Workspace not found");
  }

  // Get file contents
  const fileIds = workspace.files.map(f => f.fileId);
  const files = await prisma.userFile.findMany({
    where: {
      id: { in: fileIds },
    },
    select: {
      id: true,
      filename: true,
      extractedText: true,
    },
  });

  // Build context string for AI
  const contextParts: string[] = [];

  // Workspace info
  contextParts.push(`## Workspace: ${workspace.name}`);
  if (workspace.description) {
    contextParts.push(`Description: ${workspace.description}`);
  }

  // Files context
  if (files.length > 0) {
    contextParts.push(`\n## Files in this workspace (${files.length})`);
    for (const file of files) {
      if (file.extractedText) {
        contextParts.push(`\n### File: ${file.filename}\n${file.extractedText}`);
      }
    }
  }

  // Notes context
  if (workspace.notes.length > 0) {
    contextParts.push(`\n## Notes in this workspace (${workspace.notes.length})`);
    for (const note of workspace.notes) {
      contextParts.push(`\n### ${note.title || 'Untitled Note'}\n${note.content}`);
    }
  }

  return {
    workspace: {
      id: workspace.id,
      name: workspace.name,
      description: workspace.description,
    },
    contextText: contextParts.join('\n'),
    files: files.map(f => ({
      id: f.id,
      filename: f.filename,
      hasContent: !!f.extractedText,
    })),
    notes: workspace.notes.map(n => ({
      id: n.id,
      title: n.title,
    })),
  };
}
