"use client";

export const dynamic = "force-dynamic";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useState } from "react";
import {
  Shield,
  Flag,
  CheckCircle,
  XCircle,
  Clock,
  Ban,
  Globe,
  Mail,
  Activity,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Health Dashboard
// ---------------------------------------------------------------------------

function HealthDashboard() {
  const health = useQuery(api.referral.flags.getReferralProgrammeHealth);

  if (!health) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 animate-pulse">
        <div className="h-4 bg-muted rounded w-1/3 mb-4" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-16 bg-muted rounded" />
          ))}
        </div>
      </div>
    );
  }

  const stats = [
    { label: "Total Attempts (30d)", value: health.totalAttempts, icon: Activity, color: "text-foreground" },
    { label: "Approval Rate", value: `${health.approvalRate}%`, icon: CheckCircle, color: "text-green-500" },
    { label: "Flag Rate", value: `${health.flagRate}%`, icon: Flag, color: "text-yellow-500" },
    { label: "Pending Review", value: health.pendingReviewCount, icon: Clock, color: "text-orange-500" },
    { label: "Credits Issued", value: health.creditsIssued.toLocaleString(), icon: CheckCircle, color: "text-blue-500" },
    { label: "Credits Pending", value: health.creditsPending.toLocaleString(), icon: Clock, color: "text-muted-foreground" },
    { label: "Passed", value: health.passed, icon: CheckCircle, color: "text-green-500" },
    { label: "Rejected", value: health.rejected, icon: XCircle, color: "text-red-500" },
  ];

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
        <Activity className="h-5 w-5 text-primary" />
        Programme Health (Last 30 Days)
      </h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border border-border bg-background p-4">
            <p className="text-xs text-muted-foreground mb-1">{s.label}</p>
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Flagged Referrals
// ---------------------------------------------------------------------------

function statusBadge(status: string) {
  if (status === "pending_review") return <span className="rounded-full bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 px-2 py-0.5 text-xs font-medium">Pending</span>;
  if (status === "approved") return <span className="rounded-full bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 px-2 py-0.5 text-xs font-medium">Approved</span>;
  if (status === "rejected") return <span className="rounded-full bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 px-2 py-0.5 text-xs font-medium">Rejected</span>;
  return <span className="rounded-full bg-muted text-muted-foreground px-2 py-0.5 text-xs">{status}</span>;
}

function FlaggedReferrals() {
  const [statusFilter, setStatusFilter] = useState<"pending_review" | "approved" | "rejected" | undefined>("pending_review");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  const flags = useQuery(api.referral.flags.listReferralFlags, {
    status: statusFilter,
    limit: 100,
  });

  const approve = useMutation(api.referral.flags.approveReferralFlag);
  const reject = useMutation(api.referral.flags.rejectReferralFlag);

  async function handleApprove(flagId: string) {
    await approve({ flagId: flagId as any, reviewNote: reviewNote || undefined });
    setExpandedId(null);
    setReviewNote("");
  }

  async function handleReject(flagId: string) {
    await reject({ flagId: flagId as any, reviewNote: reviewNote || undefined });
    setExpandedId(null);
    setReviewNote("");
  }

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <Flag className="h-5 w-5 text-yellow-500" />
          Flagged Referrals
        </h2>
        <div className="flex gap-2">
          {(["pending_review", "approved", "rejected"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s === statusFilter ? undefined : s)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                statusFilter === s
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {s === "pending_review" ? "Pending" : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {!flags ? (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-16 bg-muted rounded animate-pulse" />
          ))}
        </div>
      ) : flags.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">No flags found.</p>
      ) : (
        <div className="space-y-2">
          {flags.map((flag) => (
            <div key={flag._id} className="rounded-lg border border-border bg-background">
              <button
                className="w-full flex items-center justify-between p-4 text-left"
                onClick={() => setExpandedId(expandedId === flag._id ? null : flag._id)}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {statusBadge(flag.status)}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {flag.referredEmail ?? "Unknown"} ← {flag.referrerEmail ?? "Unknown"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {flag.reasonCodes.join(", ")} · {new Date(flag.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                {expandedId === flag._id ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                )}
              </button>

              {expandedId === flag._id && (
                <div className="border-t border-border p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Referred</p>
                      <p className="font-medium">{flag.referredEmail ?? "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Referrer</p>
                      <p className="font-medium">{flag.referrerEmail ?? "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Referral Code</p>
                      <p className="font-mono text-xs">{flag.referralCode ?? "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Reason Codes</p>
                      <div className="flex flex-wrap gap-1">
                        {flag.reasonCodes.map((r) => (
                          <span key={r} className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">{r}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {flag.signals && (
                    <div className="rounded bg-muted/50 p-3 text-xs font-mono space-y-1">
                      <p className="text-muted-foreground font-sans font-medium mb-2">Signals</p>
                      {Object.entries(flag.signals).map(([k, v]) =>
                        v !== undefined && v !== null ? (
                          <p key={k}><span className="text-muted-foreground">{k}:</span> {String(v)}</p>
                        ) : null
                      )}
                    </div>
                  )}

                  {flag.status === "pending_review" && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder="Review note (optional)"
                        value={reviewNote}
                        onChange={(e) => setReviewNote(e.target.value)}
                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleApprove(flag._id)}
                          className="flex items-center gap-1.5 rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 transition-colors"
                        >
                          <CheckCircle className="h-4 w-4" />
                          Approve & Release Credits
                        </button>
                        <button
                          onClick={() => handleReject(flag._id)}
                          className="flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 transition-colors"
                        >
                          <XCircle className="h-4 w-4" />
                          Reject & Forfeit Credits
                        </button>
                      </div>
                    </div>
                  )}

                  {flag.reviewNote && (
                    <p className="text-xs text-muted-foreground">Review note: {flag.reviewNote}</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Referral-Restricted Users
// ---------------------------------------------------------------------------

function RestrictedUsers() {
  const users = useQuery(api.referral.admin.listReferralRestrictedUsers);
  const unban = useMutation(api.referral.admin.unbanUserFromReferrals);
  const unpause = useMutation(api.referral.admin.unpauseUserReferrals);

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
        <Ban className="h-5 w-5 text-red-500" />
        Referral-Restricted Users
      </h2>

      {!users ? (
        <div className="h-16 bg-muted rounded animate-pulse" />
      ) : users.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">No restricted users.</p>
      ) : (
        <div className="space-y-2">
          {users.map((u) => (
            <div key={u._id} className="flex items-center justify-between rounded-lg border border-border bg-background p-3">
              <div>
                <p className="text-sm font-medium text-foreground">{u.email ?? u._id}</p>
                <div className="flex gap-2 mt-1">
                  {u.referralBanned && (
                    <span className="rounded-full bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 px-2 py-0.5 text-xs font-medium">Banned</span>
                  )}
                  {u.referralPaused && (
                    <span className="rounded-full bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400 px-2 py-0.5 text-xs font-medium">Paused</span>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                {u.referralPaused && !u.referralBanned && (
                  <button
                    onClick={() => unpause({ targetUserId: u._id as any })}
                    className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                  >
                    Unpause
                  </button>
                )}
                {u.referralBanned && (
                  <button
                    onClick={() => unban({ targetUserId: u._id as any })}
                    className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                  >
                    Unban
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// IP Whitelist
// ---------------------------------------------------------------------------

function IpWhitelist() {
  const [newIp, setNewIp] = useState("");
  const [newReason, setNewReason] = useState("");
  const whitelisted = useQuery(api.referral.admin.listWhitelistedIps);
  const whitelist = useMutation(api.referral.admin.whitelistIp);
  const removeWhitelist = useMutation(api.referral.admin.removeIpWhitelist);

  async function handleAdd() {
    if (!newIp.trim() || !newReason.trim()) return;
    await whitelist({ ipAddress: newIp.trim(), reason: newReason.trim() });
    setNewIp("");
    setNewReason("");
  }

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
        <Globe className="h-5 w-5 text-blue-500" />
        IP Whitelist
      </h2>

      <div className="flex gap-2 mb-4">
        <input
          type="text"
          placeholder="IP address"
          value={newIp}
          onChange={(e) => setNewIp(e.target.value)}
          className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <input
          type="text"
          placeholder="Reason (e.g. University of Edinburgh)"
          value={newReason}
          onChange={(e) => setNewReason(e.target.value)}
          className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          onClick={handleAdd}
          disabled={!newIp.trim() || !newReason.trim()}
          className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </div>

      {!whitelisted ? (
        <div className="h-16 bg-muted rounded animate-pulse" />
      ) : whitelisted.length === 0 ? (
        <p className="text-sm text-muted-foreground py-2 text-center">No whitelisted IPs.</p>
      ) : (
        <div className="space-y-2">
          {whitelisted.map((ip) => (
            <div key={ip.ipAddress} className="flex items-center justify-between rounded-lg border border-border bg-background p-3">
              <div>
                <p className="text-sm font-mono font-medium text-foreground">{ip.ipAddress}</p>
                <p className="text-xs text-muted-foreground">{ip.reason ?? "No reason"}</p>
              </div>
              <button
                onClick={() => removeWhitelist({ ipAddress: ip.ipAddress })}
                className="rounded-md border border-border p-1.5 text-muted-foreground hover:text-red-500 hover:border-red-500 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Disposable Email Blocklist
// ---------------------------------------------------------------------------

function DisposableEmailBlocklist() {
  const [newDomain, setNewDomain] = useState("");
  const [search, setSearch] = useState("");
  const domains = useQuery(api.referral.admin.listDisposableEmailDomains, { limit: 500 });
  const addDomain = useMutation(api.referral.admin.addDisposableEmailDomain);
  const removeDomain = useMutation(api.referral.admin.removeDisposableEmailDomain);
  const seed = useMutation(api.referral.admin.seedDisposableEmailDomains);

  async function handleAdd() {
    if (!newDomain.trim()) return;
    await addDomain({ domain: newDomain.trim() });
    setNewDomain("");
  }

  const filtered = domains?.filter((d) =>
    d.domain.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <Mail className="h-5 w-5 text-orange-500" />
          Disposable Email Blocklist
          {domains && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground font-normal">
              {domains.length}
            </span>
          )}
        </h2>
        <button
          onClick={() => seed()}
          className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
        >
          Seed Known Domains
        </button>
      </div>

      <div className="flex gap-2 mb-4">
        <input
          type="text"
          placeholder="Add domain (e.g. mailinator.com)"
          value={newDomain}
          onChange={(e) => setNewDomain(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          onClick={handleAdd}
          disabled={!newDomain.trim()}
          className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </div>

      <input
        type="text"
        placeholder="Search domains..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary mb-3"
      />

      {!domains ? (
        <div className="h-32 bg-muted rounded animate-pulse" />
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground py-2 text-center">
          {search ? "No matching domains." : "Blocklist is empty. Click 'Seed Known Domains' to populate."}
        </p>
      ) : (
        <div className="max-h-64 overflow-y-auto space-y-1">
          {filtered.map((d) => (
            <div key={d._id} className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2">
              <span className="text-sm font-mono text-foreground">{d.domain}</span>
              <button
                onClick={() => removeDomain({ domain: d.domain })}
                className="text-muted-foreground hover:text-red-500 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ReferralsAdminPage() {
  return (
    <div className="flex min-h-screen flex-col gap-6 bg-background px-6 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
          <Shield className="h-8 w-8 text-primary" />
          Referral Anti-Cheat
        </h1>
        <p className="text-muted-foreground">
          Monitor and manage the referral programme integrity, flagged referrals, and anti-abuse controls.
        </p>
      </header>

      <HealthDashboard />
      <FlaggedReferrals />
      <RestrictedUsers />
      <IpWhitelist />
      <DisposableEmailBlocklist />
    </div>
  );
}
