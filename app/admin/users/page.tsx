"use client";

import { useState, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  Loader2,
  User,
  Shield,
  Crown,
  Calendar,
  CreditCard,
  Package,
  ChevronDown,
  AlertTriangle,
  Search,
  Trash2,
  GitMerge,
  X,
  Copy,
  UserPlus,
  Mail,
  Clock,
  Ban,
  CheckCircle,
} from "lucide-react";

type UserStatus = "ACTIVE" | "PENDING_INVITE" | "DISABLED";

interface AdminUser {
  _id: string;
  subject: string;
  email?: string;
  name?: string;
  role: "USER" | "ADMIN" | "SUPERADMIN";
  status: UserStatus;
  plan?: string;
  planExpiresAt?: number;
  subscriptionStatus?: string;
  appKey?: string;
  onboardingCompleted: boolean;
  createdAt: number;
  updatedAt: number;
}

export default function AdminUsersPage() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [migrationResult, setMigrationResult] = useState<string | null>(null);
  const [showAddUser, setShowAddUser] = useState(false);

  // Debounce search
  const handleSearch = useCallback((value: string) => {
    setSearch(value);
    const timeout = setTimeout(() => setDebouncedSearch(value), 300);
    return () => clearTimeout(timeout);
  }, []);

  const result = useQuery(api.adminUsers.getAdminUsers, {
    limit: 100,
    search: debouncedSearch || undefined,
  });

  const userCount = useQuery(api.adminUsers.getUserCount);
  const duplicates = useQuery(api.adminMutations.userManagement.findDuplicateUsers);

  const runMigration = useMutation(api.adminMutations.userManagement.runDeduplicationMigration);

  if (result === undefined || userCount === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const displayUsers = result.users as AdminUser[];
  const hasDuplicates = duplicates && duplicates.duplicateGroups > 0;

  const handleRunMigration = async () => {
    if (!confirm("Run deduplication migration? This will merge duplicate users and promote mccaigsgroup@gmail.com to SUPERADMIN.")) {
      return;
    }
    try {
      const res = await runMigration({ confirmDangerous: true });
      setMigrationResult(
        `Migration complete: merged ${res.totalMerged} groups, deleted ${res.totalDeleted} duplicates. SuperAdmin: ${res.superAdminPromotion}`
      );
    } catch (error) {
      setMigrationResult(`Migration failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  };

  return (
    <div className="min-h-screen bg-background px-6 py-10">
      <header className="mb-8 flex items-start justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-foreground">Users</h1>
          <p className="text-muted-foreground">
            Manage user accounts, roles, and subscriptions.
          </p>
        </div>
        <button
          onClick={() => setShowAddUser(true)}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <UserPlus className="h-4 w-4" />
          Add User
        </button>
      </header>

      {/* Add User Modal */}
      {showAddUser && (
        <AddUserModal onClose={() => setShowAddUser(false)} />
      )}

      {/* Migration Result Banner */}
      {migrationResult && (
        <div className="mb-6 flex items-center justify-between rounded-xl border border-green-200 bg-green-50 p-4 dark:border-green-900 dark:bg-green-950/30">
          <p className="text-sm text-green-800 dark:text-green-200">{migrationResult}</p>
          <button onClick={() => setMigrationResult(null)} className="text-green-600 hover:text-green-800">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Duplicate Warning Banner */}
      {hasDuplicates && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                  {duplicates.duplicateGroups} duplicate group(s) detected
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  {duplicates.totalUsers} total users in database. Run migration to fix.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowDuplicates(!showDuplicates)}
                className="rounded-lg border border-amber-300 bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-200 dark:border-amber-800 dark:bg-amber-900/50 dark:text-amber-200"
              >
                {showDuplicates ? "Hide Details" : "View Details"}
              </button>
              <button
                onClick={handleRunMigration}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
              >
                <GitMerge className="mr-1 inline h-3 w-3" />
                Run Dedup Migration
              </button>
            </div>
          </div>

          {showDuplicates && duplicates.duplicates.length > 0 && (
            <div className="mt-4 space-y-3">
              {duplicates.duplicates.map((group, i) => (
                <DuplicateGroup key={i} group={group} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* User Statistics */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Users" value={userCount.total} icon={User} />
        <StatCard label="Regular Users" value={userCount.byRole.USER} icon={User} />
        <StatCard label="Admins" value={userCount.byRole.ADMIN} icon={Shield} />
        <StatCard label="Super Admins" value={userCount.byRole.SUPERADMIN} icon={Crown} />
      </div>

      {/* Search Bar */}
      <div className="mb-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by name, email, or subject..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="w-full rounded-lg border border-border bg-background py-2 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
          {search && (
            <button
              onClick={() => { setSearch(""); setDebouncedSearch(""); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-border bg-muted/50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">User</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Role</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Plan</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Status</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Joined</th>
                <th className="px-4 py-3 text-right text-sm font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {displayUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    {search ? "No users match your search." : "No users found."}
                  </td>
                </tr>
              ) : (
                displayUsers.map((user) => (
                  <UserRow key={user._id} user={user} />
                ))
              )}
            </tbody>
          </table>
        </div>

        {result.hasMore && (
          <div className="border-t border-border p-4 text-center">
            <span className="text-sm text-muted-foreground">
              Showing {displayUsers.length} of {userCount.total} users
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function DuplicateGroup({ group }: { group: { key: string; keyType: string; users: Array<{ _id: string; email?: string; name?: string; subject?: string; role: string; createdAt: number }> } }) {
  const mergeDuplicates = useMutation(api.adminMutations.userManagement.mergeDuplicateUsers);
  const [merging, setMerging] = useState(false);

  const handleMerge = async () => {
    if (!confirm(`Merge ${group.users.length} users with ${group.keyType} "${group.key}"?`)) return;
    setMerging(true);
    try {
      const ids = group.users.map((u) => u._id as Id<"users">);
      const res = await mergeDuplicates({ userIds: ids });
      alert(res.message);
      window.location.reload();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Merge failed");
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="rounded-lg border border-amber-200 bg-white p-3 dark:border-amber-800 dark:bg-amber-950/20">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-amber-800 dark:text-amber-200">
          {group.keyType}: {group.key} ({group.users.length} records)
        </p>
        <button
          onClick={handleMerge}
          disabled={merging}
          className="rounded bg-amber-600 px-2 py-1 text-xs text-white hover:bg-amber-700 disabled:opacity-50"
        >
          {merging ? "Merging..." : "Merge"}
        </button>
      </div>
      <div className="mt-2 space-y-1">
        {group.users.map((u) => (
          <div key={u._id} className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
            <span className="font-mono">{u._id.slice(0, 12)}...</span>
            <span>{u.email || "no email"}</span>
            <RoleBadge role={u.role as "USER" | "ADMIN" | "SUPERADMIN"} />
            <span>{new Date(u.createdAt).toLocaleDateString("en-GB")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: React.ElementType }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <Icon className="h-5 w-5 text-primary" />
        <div>
          <div className="text-2xl font-bold text-foreground">{value}</div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      </div>
    </div>
  );
}

function UserRow({ user }: { user: AdminUser }) {
  const [showActions, setShowActions] = useState(false);
  const [showConfirm, setShowConfirm] = useState<{
    type: "role" | "delete";
    action: string;
    fromRole?: string;
    toRole?: string;
  } | null>(null);
  const [isChanging, setIsChanging] = useState(false);

  const promoteToAdmin = useMutation(api.adminMutations.userRoles.promoteUserToAdmin);
  const demoteToUser = useMutation(api.adminMutations.userRoles.demoteAdminToUser);
  const promoteToSuperAdmin = useMutation(api.adminMutations.userRoles.promoteAdminToSuperAdmin);
  const demoteSuperAdminToAdmin = useMutation(api.adminMutations.userRoles.demoteSuperAdminToAdmin);
  const deleteUser = useMutation(api.adminMutations.userManagement.deleteUser);

  const handleRoleChange = async (action: string, confirmDangerous = false) => {
    setIsChanging(true);
    try {
      let result;
      switch (action) {
        case "promoteToAdmin":
          result = await promoteToAdmin({ targetUserId: user._id as Id<"users"> });
          break;
        case "demoteToUser":
          result = await demoteToUser({ targetUserId: user._id as Id<"users"> });
          break;
        case "promoteToSuperAdmin":
          result = await promoteToSuperAdmin({ targetUserId: user._id as Id<"users">, confirmDangerous });
          break;
        case "demoteToAdmin":
          result = await demoteSuperAdminToAdmin({ targetUserId: user._id as Id<"users"> });
          break;
      }
      if (result?.success) {
        setShowConfirm(null);
        setShowActions(false);
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to change role");
    } finally {
      setIsChanging(false);
    }
  };

  const handleDelete = async () => {
    setIsChanging(true);
    try {
      const result = await deleteUser({ targetUserId: user._id as Id<"users">, confirmDangerous: true });
      if (result.success) {
        setShowConfirm(null);
        setShowActions(false);
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to delete user");
    } finally {
      setIsChanging(false);
    }
  };

  return (
    <>
      <tr className="hover:bg-muted/50">
        <td className="px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-foreground">{user.name || "—"}</span>
              {user.role === "SUPERADMIN" && (
                <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                  Super Admin
                </span>
              )}
            </div>
            <div className="text-sm text-muted-foreground">{user.email || "No email"}</div>
            {user.subject ? (
              <button
                onClick={() => navigator.clipboard.writeText(user.subject)}
                className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground/60 hover:text-muted-foreground"
                title="Copy subject ID"
              >
                <Copy className="h-2.5 w-2.5" />
                {user.subject.slice(0, 20)}...
              </button>
            ) : (
              <span className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground/40">
                <Mail className="h-2.5 w-2.5" />
                No auth link yet
              </span>
            )}
          </div>
        </td>
        <td className="px-4 py-3">
          <RoleBadge role={user.role} />
        </td>
        <td className="px-4 py-3">
          <PlanInfo plan={user.plan} expiresAt={user.planExpiresAt} status={user.subscriptionStatus} />
        </td>
        <td className="px-4 py-3">
          <div className="flex flex-col gap-1">
            <StatusBadge status={user.status} />
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Calendar className="h-3 w-3" />
              {new Date(user.createdAt).toLocaleDateString("en-GB")}
            </div>
          </div>
        </td>
        <td className="px-4 py-3">
          <div className="text-sm text-muted-foreground">
            {new Date(user.createdAt).toLocaleDateString("en-GB")}
          </div>
        </td>
        <td className="px-4 py-3">
          <div className="relative flex justify-end">
            <button
              onClick={() => setShowActions(!showActions)}
              disabled={isChanging}
              className="flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50"
            >
              Actions
              <ChevronDown className="h-3 w-3" />
            </button>
            {showActions && (
              <div className="absolute right-0 top-full z-10 mt-1 w-52 rounded-lg border border-border bg-card shadow-lg">
                {/* Role changes */}
                {user.role === "USER" && (
                  <button
                    onClick={() => {
                      setShowConfirm({ type: "role", action: "promoteToAdmin", fromRole: "USER", toRole: "ADMIN" });
                      setShowActions(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
                  >
                    <Shield className="h-4 w-4 text-blue-600" />
                    Promote to ADMIN
                  </button>
                )}
                {user.role === "ADMIN" && (
                  <>
                    <button
                      onClick={() => {
                        setShowConfirm({ type: "role", action: "demoteToUser", fromRole: "ADMIN", toRole: "USER" });
                        setShowActions(false);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
                    >
                      <User className="h-4 w-4 text-gray-600" />
                      Demote to USER
                    </button>
                    <button
                      onClick={() => {
                        setShowConfirm({ type: "role", action: "promoteToSuperAdmin", fromRole: "ADMIN", toRole: "SUPERADMIN" });
                        setShowActions(false);
                      }}
                      className="flex w-full items-center gap-2 border-t border-border px-3 py-2 text-left text-sm hover:bg-accent"
                    >
                      <Crown className="h-4 w-4 text-purple-600" />
                      Promote to SUPERADMIN
                    </button>
                  </>
                )}
                {user.role === "SUPERADMIN" && (
                  <button
                    onClick={() => {
                      setShowConfirm({ type: "role", action: "demoteToAdmin", fromRole: "SUPERADMIN", toRole: "ADMIN" });
                      setShowActions(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
                  >
                    <Shield className="h-4 w-4 text-blue-600" />
                    Demote to ADMIN
                  </button>
                )}

                {/* Delete */}
                <button
                  onClick={() => {
                    setShowConfirm({ type: "delete", action: "delete" });
                    setShowActions(false);
                  }}
                  className="flex w-full items-center gap-2 border-t border-border px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete User
                </button>
              </div>
            )}
          </div>
        </td>
      </tr>

      {/* Confirmation Modal */}
      {showConfirm && (
        <tr>
          <td colSpan={6} className="p-0">
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
              <div className="rounded-xl border border-border bg-card p-6 shadow-lg" style={{ maxWidth: "450px" }}>
                {showConfirm.type === "delete" ? (
                  <>
                    <div className="flex items-center gap-2">
                      <Trash2 className="h-5 w-5 text-red-600" />
                      <h3 className="text-lg font-semibold text-foreground">Delete User?</h3>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Permanently delete <strong>{user.email || user.name || user._id}</strong> and all their data?
                    </p>
                    <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950/30">
                      <p className="text-xs text-red-700 dark:text-red-300">
                        This will delete all chat sessions, messages, notes, agents, documents, and files owned by this user. This action cannot be undone.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                      <h3 className="text-lg font-semibold text-foreground">Change User Role?</h3>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Change role for <strong>{user.email || user.name || user._id}</strong> from{" "}
                      <strong>{showConfirm.fromRole}</strong> to <strong>{showConfirm.toRole}</strong>?
                    </p>
                    {showConfirm.toRole === "SUPERADMIN" && (
                      <div className="mt-3 space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950/30">
                        <p className="text-xs font-medium text-red-800 dark:text-red-200">
                          SUPERADMIN grants full system access including bypassing all limits.
                        </p>
                      </div>
                    )}
                  </>
                )}

                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => setShowConfirm(null)}
                    disabled={isChanging}
                    className="flex-1 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      if (showConfirm.type === "delete") {
                        handleDelete();
                      } else {
                        handleRoleChange(showConfirm.action, showConfirm.toRole === "SUPERADMIN");
                      }
                    }}
                    disabled={isChanging}
                    className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                  >
                    {isChanging ? "Processing..." : showConfirm.type === "delete" ? "Delete" : "Confirm"}
                  </button>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function RoleBadge({ role }: { role: "USER" | "ADMIN" | "SUPERADMIN" }) {
  const styles = {
    USER: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    ADMIN: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    SUPERADMIN: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
  };

  const icons = {
    USER: User,
    ADMIN: Shield,
    SUPERADMIN: Crown,
  };

  const Icon = icons[role];

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${styles[role]}`}>
      <Icon className="h-3 w-3" />
      {role}
    </span>
  );
}

function StatusBadge({ status }: { status: UserStatus }) {
  const config: Record<UserStatus, { label: string; style: string; Icon: React.ElementType }> = {
    ACTIVE: {
      label: "Active",
      style: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
      Icon: CheckCircle,
    },
    PENDING_INVITE: {
      label: "Pending Invite",
      style: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
      Icon: Clock,
    },
    DISABLED: {
      label: "Disabled",
      style: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
      Icon: Ban,
    },
  };

  const { label, style, Icon } = config[status] ?? config.ACTIVE;

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${style}`}>
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

function AddUserModal({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"USER" | "ADMIN" | "SUPERADMIN">("USER");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const adminCreateUser = useMutation(api.adminMutations.userManagement.adminCreateUser);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setIsSubmitting(true);
    setResult(null);
    try {
      const res = await adminCreateUser({ email: email.trim(), role });
      setResult({ success: true, message: res.message });
      setEmail("");
    } catch (error) {
      setResult({
        success: false,
        message: error instanceof Error ? error.message : "Failed to create user",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-foreground">Add User</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-sm text-muted-foreground">
          Pre-create a user by email. They will be linked automatically when they sign in via Clerk.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="add-user-email" className="mb-1 block text-sm font-medium text-foreground">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="add-user-email"
                type="email"
                required
                placeholder="user@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-border bg-background py-2 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div>
            <label htmlFor="add-user-role" className="mb-1 block text-sm font-medium text-foreground">
              Role
            </label>
            <select
              id="add-user-role"
              value={role}
              onChange={(e) => setRole(e.target.value as "USER" | "ADMIN" | "SUPERADMIN")}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="USER">USER — Regular user</option>
              <option value="ADMIN">ADMIN — Admin access</option>
              <option value="SUPERADMIN">SUPERADMIN — Full system access</option>
            </select>
            {role === "SUPERADMIN" && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                SUPERADMIN grants full system access including bypassing all limits.
              </p>
            )}
          </div>

          {result && (
            <div
              className={`rounded-lg border p-3 text-sm ${
                result.success
                  ? "border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950/30 dark:text-green-200"
                  : "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200"
              }`}
            >
              {result.message}
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !email.trim()}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              {isSubmitting ? "Creating..." : "Add User"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PlanInfo({ plan, expiresAt, status }: { plan?: string; expiresAt?: number; status?: string }) {
  if (!plan) {
    return <span className="text-sm text-muted-foreground">Free</span>;
  }

  const isExpired = expiresAt && expiresAt < Date.now();
  const isExpiring = expiresAt && expiresAt < Date.now() + 7 * 24 * 60 * 60 * 1000;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <Package className="h-3 w-3 text-muted-foreground" />
        <span className="text-sm font-medium text-foreground">{plan}</span>
      </div>
      {status && (
        <span className={`text-xs ${status === "active" ? "text-green-600 dark:text-green-400" : "text-amber-600 dark:text-amber-400"}`}>
          {status}
        </span>
      )}
      {expiresAt && (
        <div className="flex items-center gap-1">
          <CreditCard className="h-3 w-3 text-muted-foreground" />
          <span
            className={`text-xs ${
              isExpired
                ? "text-red-600 dark:text-red-400"
                : isExpiring
                ? "text-amber-600 dark:text-amber-400"
                : "text-muted-foreground"
            }`}
          >
            {isExpired ? "Expired" : new Date(expiresAt).toLocaleDateString("en-GB")}
          </span>
        </div>
      )}
    </div>
  );
}
