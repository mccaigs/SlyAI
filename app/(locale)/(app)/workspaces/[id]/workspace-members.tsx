"use client";

import { useState, useEffect, useCallback } from "react";
import { Users, Copy, Check, Loader2, UserMinus, Crown } from "lucide-react";

interface WorkspaceMembersProps {
  workspaceId: string;
  isOwner: boolean;
  inviteCode: string | null;
  onGenerateInvite: () => void;
  isGeneratingInvite: boolean;
}

interface MemberData {
  owner: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
  members: Array<{
    id: string;
    name: string | null;
    email: string;
    image: string | null;
    joinedAt: string;
    role: string;
  }>;
}

export function WorkspaceMembers({
  workspaceId,
  isOwner,
  inviteCode,
  onGenerateInvite,
  isGeneratingInvite,
}: WorkspaceMembersProps) {
  const [memberData, setMemberData] = useState<MemberData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [removingMember, setRemovingMember] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/members`);
      if (res.ok) {
        const data = await res.json();
        setMemberData(data);
      }
    } catch (err) {
      console.error("Failed to fetch members:", err);
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const handleCopyInvite = async () => {
    if (!inviteCode) return;
    await navigator.clipboard.writeText(inviteCode);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleRemoveMember = async (userId: string) => {
    setRemovingMember(userId);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/members?userId=${userId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchMembers();
      }
    } catch (err) {
      console.error("Failed to remove member:", err);
    } finally {
      setRemovingMember(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!memberData) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        Failed to load members
      </div>
    );
  }

  const allMembers = [
    { ...memberData.owner, isOwner: true },
    ...memberData.members.map((m) => ({ ...m, isOwner: false })),
  ];

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Invite Section */}
      {isOwner && (
        <div className="rounded-xl border border-border p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-muted-foreground" />
            <h3 className="font-medium">Invite Teammates</h3>
          </div>
          <p className="text-sm text-muted-foreground">
            Share this code with classmates to collaborate on this workspace.
          </p>
          {inviteCode ? (
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-lg bg-muted px-3 py-2 text-sm font-mono">
                {inviteCode}
              </code>
              <button
                onClick={handleCopyInvite}
                className="rounded-lg border border-border p-2 hover:bg-muted transition"
                title="Copy invite code"
              >
                {copiedInvite ? (
                  <Check className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
          ) : (
            <button
              onClick={onGenerateInvite}
              disabled={isGeneratingInvite}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition disabled:opacity-50"
            >
              {isGeneratingInvite && <Loader2 className="h-4 w-4 animate-spin" />}
              Generate Invite Code
            </button>
          )}
        </div>
      )}

      {/* Members List */}
      <div>
        <h3 className="font-medium mb-3">Members ({allMembers.length})</h3>
        <div className="space-y-2">
          {allMembers.map((member) => (
            <div
              key={member.id}
              className="flex items-center gap-3 rounded-xl border border-border p-3"
            >
              {member.image ? (
                <img
                  src={member.image}
                  alt={member.name || "Member"}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-sm font-medium">
                  {(member.name || member.email)[0].toUpperCase()}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium truncate">{member.name || member.email}</p>
                  {member.isOwner && (
                    <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                      <Crown className="h-3 w-3" />
                      Owner
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground truncate">{member.email}</p>
              </div>
              {isOwner && !member.isOwner && (
                <button
                  onClick={() => handleRemoveMember(member.id)}
                  disabled={removingMember === member.id}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition disabled:opacity-50"
                  title="Remove member"
                >
                  {removingMember === member.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserMinus className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
