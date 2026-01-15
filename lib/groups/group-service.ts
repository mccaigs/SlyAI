/**
 * Groups & Collaboration Service
 * 
 * Basic group collaboration with:
 * - Shared documents and files
 * - Role-based access control
 * - Optimistic locking for concurrent edits
 * - Plan-aware limits
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { assertNotReadOnly } from "@/lib/emergency";
import { Logger } from "@/lib/observability/logger";
import crypto from "crypto";

export class GroupLimitError extends Error {
  constructor(message: string, public readonly limitType: string) {
    super(message);
    this.name = "GroupLimitError";
  }
}

/**
 * Get plan limits for groups
 */
async function getGroupLimits(userId: string) {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = await prisma.plan.findUnique({
    where: { slug: subscription?.plan || "free" },
    include: { planLimits: true },
  });

  return plan?.planLimits || {
    maxGroups: 1,
    maxGroupMembers: 5,
  };
}

/**
 * Check if user can create more groups
 */
async function checkGroupLimit(userId: string): Promise<void> {
  const limits = await getGroupLimits(userId);
  
  const count = await prisma.group.count({
    where: { ownerId: userId },
  });

  if (count >= limits.maxGroups) {
    throw new GroupLimitError(
      `You've reached your group limit (${limits.maxGroups}). Upgrade your plan for more groups.`,
      "max_groups"
    );
  }
}

/**
 * Create a group
 */
export async function createGroup(params: {
  userId: string;
  name: string;
  description?: string;
  isPublic?: boolean;
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);
  
  // Check feature flag
  const enabled = await isFeatureEnabled("groups_enabled", {
    userId: params.userId,
  });
  
  if (!enabled) {
    throw new Error("Groups feature is not available on your plan");
  }

  // Check limits
  await checkGroupLimit(params.userId);

  const limits = await getGroupLimits(params.userId);

  // Generate invite code
  const inviteCode = crypto.randomBytes(8).toString("hex");

  const group = await prisma.group.create({
    data: {
      id: generateId(),
      ownerId: params.userId,
      name: params.name,
      description: params.description,
      isPublic: params.isPublic || false,
      inviteCode,
      maxMembers: limits.maxGroupMembers,
    },
  });

  // Add owner as member
  await prisma.groupMember.create({
    data: {
      id: generateId(),
      groupId: group.id,
      userId: params.userId,
      role: "owner",
      invitedBy: params.userId,
    },
  });

  params.logger?.info("Group created", {
    groupId: group.id,
    name: params.name,
  });

  return group;
}

/**
 * Get group
 */
export async function getGroup(groupId: string, userId: string) {
  const group = await prisma.group.findFirst({
    where: {
      id: groupId,
      OR: [
        { ownerId: userId },
        {
          members: {
            some: { userId },
          },
        },
        { isPublic: true },
      ],
    },
    include: {
      owner: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
      documents: {
        select: {
          id: true,
          title: true,
          wordCount: true,
          updatedAt: true,
        },
      },
      files: {
        select: {
          id: true,
          filename: true,
          fileSize: true,
          uploadedAt: true,
        },
      },
    },
  });

  if (!group) {
    throw new Error("Group not found or access denied");
  }

  return group;
}

/**
 * List user's groups
 */
export async function listGroups(userId: string) {
  return prisma.group.findMany({
    where: {
      OR: [
        { ownerId: userId },
        {
          members: {
            some: { userId },
          },
        },
      ],
    },
    include: {
      owner: {
        select: {
          id: true,
          name: true,
        },
      },
      _count: {
        select: {
          members: true,
          documents: true,
          files: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Update group
 */
export async function updateGroup(params: {
  groupId: string;
  userId: string;
  name?: string;
  description?: string;
  isPublic?: boolean;
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);

  // Verify ownership or admin role
  const membership = await prisma.groupMember.findFirst({
    where: {
      groupId: params.groupId,
      userId: params.userId,
      role: { in: ["owner", "admin"] },
    },
  });

  if (!membership) {
    throw new Error("Group not found or insufficient permissions");
  }

  const updateData: Record<string, unknown> = {};
  if (params.name !== undefined) updateData.name = params.name;
  if (params.description !== undefined) updateData.description = params.description;
  if (params.isPublic !== undefined) updateData.isPublic = params.isPublic;

  const updated = await prisma.group.update({
    where: { id: params.groupId },
    data: updateData,
  });

  params.logger?.info("Group updated", { groupId: params.groupId });

  return updated;
}

/**
 * Delete group
 */
export async function deleteGroup(groupId: string, userId: string, logger?: Logger) {
  await assertNotReadOnly(logger);

  const group = await prisma.group.findFirst({
    where: {
      id: groupId,
      ownerId: userId, // Only owner can delete
    },
  });

  if (!group) {
    throw new Error("Group not found or access denied");
  }

  await prisma.group.delete({
    where: { id: groupId },
  });

  logger?.info("Group deleted", { groupId });
}

/**
 * Add member to group
 */
export async function addGroupMember(params: {
  groupId: string;
  inviterId: string;
  memberEmail: string;
  role?: "admin" | "editor" | "viewer";
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);

  // Verify inviter has permission
  const inviterMembership = await prisma.groupMember.findFirst({
    where: {
      groupId: params.groupId,
      userId: params.inviterId,
      role: { in: ["owner", "admin"] },
    },
  });

  if (!inviterMembership) {
    throw new Error("Insufficient permissions to add members");
  }

  // Get group
  const group = await prisma.group.findUnique({
    where: { id: params.groupId },
    include: {
      _count: {
        select: { members: true },
      },
    },
  });

  if (!group) {
    throw new Error("Group not found");
  }

  // Check member limit
  if (group._count.members >= group.maxMembers) {
    throw new GroupLimitError(
      `Group has reached maximum members (${group.maxMembers})`,
      "max_members"
    );
  }

  // Find user by email
  const user = await prisma.user.findUnique({
    where: { email: params.memberEmail },
  });

  if (!user) {
    throw new Error("User not found");
  }

  // Check if already a member
  const existing = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: {
        groupId: params.groupId,
        userId: user.id,
      },
    },
  });

  if (existing) {
    throw new Error("User is already a member of this group");
  }

  const member = await prisma.groupMember.create({
    data: {
      id: generateId(),
      groupId: params.groupId,
      userId: user.id,
      role: params.role || "member",
      invitedBy: params.inviterId,
    },
  });

  params.logger?.info("Member added to group", {
    groupId: params.groupId,
    userId: user.id,
    role: params.role,
  });

  return member;
}

/**
 * Join group via invite code
 */
export async function joinGroupByInvite(params: {
  userId: string;
  inviteCode: string;
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);

  const group = await prisma.group.findUnique({
    where: { inviteCode: params.inviteCode },
    include: {
      _count: {
        select: { members: true },
      },
    },
  });

  if (!group) {
    throw new Error("Invalid invite code");
  }

  // Check member limit
  if (group._count.members >= group.maxMembers) {
    throw new GroupLimitError(
      `Group has reached maximum members (${group.maxMembers})`,
      "max_members"
    );
  }

  // Check if already a member
  const existing = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: {
        groupId: group.id,
        userId: params.userId,
      },
    },
  });

  if (existing) {
    return group; // Already a member
  }

  await prisma.groupMember.create({
    data: {
      id: generateId(),
      groupId: group.id,
      userId: params.userId,
      role: "member",
      invitedBy: group.ownerId,
    },
  });

  params.logger?.info("User joined group via invite", {
    groupId: group.id,
    userId: params.userId,
  });

  return group;
}

/**
 * Remove member from group
 */
export async function removeGroupMember(params: {
  groupId: string;
  removerId: string;
  memberUserId: string;
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);

  // Verify remover has permission
  const removerMembership = await prisma.groupMember.findFirst({
    where: {
      groupId: params.groupId,
      userId: params.removerId,
      role: { in: ["owner", "admin"] },
    },
  });

  if (!removerMembership) {
    throw new Error("Insufficient permissions to remove members");
  }

  // Cannot remove owner
  const memberToRemove = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: {
        groupId: params.groupId,
        userId: params.memberUserId,
      },
    },
  });

  if (!memberToRemove) {
    throw new Error("Member not found");
  }

  if (memberToRemove.role === "owner") {
    throw new Error("Cannot remove group owner");
  }

  await prisma.groupMember.delete({
    where: {
      groupId_userId: {
        groupId: params.groupId,
        userId: params.memberUserId,
      },
    },
  });

  params.logger?.info("Member removed from group", {
    groupId: params.groupId,
    userId: params.memberUserId,
  });
}

/**
 * Leave group
 */
export async function leaveGroup(groupId: string, userId: string, logger?: Logger) {
  await assertNotReadOnly(logger);

  const membership = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: {
        groupId,
        userId,
      },
    },
  });

  if (!membership) {
    throw new Error("Not a member of this group");
  }

  if (membership.role === "owner") {
    throw new Error("Owner cannot leave group. Transfer ownership or delete the group.");
  }

  await prisma.groupMember.delete({
    where: {
      groupId_userId: {
        groupId,
        userId,
      },
    },
  });

  logger?.info("User left group", { groupId, userId });
}

/**
 * Update member role
 */
export async function updateMemberRole(params: {
  groupId: string;
  updaterId: string;
  memberUserId: string;
  newRole: "admin" | "editor" | "viewer" | "member";
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);

  // Verify updater is owner or admin
  const updaterMembership = await prisma.groupMember.findFirst({
    where: {
      groupId: params.groupId,
      userId: params.updaterId,
      role: { in: ["owner", "admin"] },
    },
  });

  if (!updaterMembership) {
    throw new Error("Insufficient permissions to update roles");
  }

  // Cannot change owner role
  const memberToUpdate = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: {
        groupId: params.groupId,
        userId: params.memberUserId,
      },
    },
  });

  if (!memberToUpdate) {
    throw new Error("Member not found");
  }

  if (memberToUpdate.role === "owner") {
    throw new Error("Cannot change owner role");
  }

  await prisma.groupMember.update({
    where: {
      groupId_userId: {
        groupId: params.groupId,
        userId: params.memberUserId,
      },
    },
    data: { role: params.newRole },
  });

  params.logger?.info("Member role updated", {
    groupId: params.groupId,
    userId: params.memberUserId,
    newRole: params.newRole,
  });
}

/**
 * Check if user has permission in group
 */
export async function checkGroupPermission(
  groupId: string,
  userId: string,
  requiredRole: "owner" | "admin" | "editor" | "viewer" | "member"
): Promise<boolean> {
  const roleHierarchy = {
    owner: 5,
    admin: 4,
    editor: 3,
    member: 2,
    viewer: 1,
  };

  const membership = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: {
        groupId,
        userId,
      },
    },
  });

  if (!membership) {
    return false;
  }

  const userRoleLevel = roleHierarchy[membership.role as keyof typeof roleHierarchy] || 0;
  const requiredRoleLevel = roleHierarchy[requiredRole];

  return userRoleLevel >= requiredRoleLevel;
}

/**
 * Get group statistics
 */
export async function getGroupStats(userId: string) {
  const limits = await getGroupLimits(userId);
  
  const ownedGroups = await prisma.group.count({
    where: { ownerId: userId },
  });

  const memberGroups = await prisma.groupMember.count({
    where: { userId },
  });

  return {
    ownedGroups,
    maxGroups: limits.maxGroups,
    memberOfGroups: memberGroups,
    maxGroupMembers: limits.maxGroupMembers,
    remainingGroups: Math.max(0, limits.maxGroups - ownedGroups),
  };
}
