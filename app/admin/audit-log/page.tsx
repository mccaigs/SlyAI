"use client";

import { FileText, AlertCircle, Clock } from "lucide-react";

/**
 * Admin Audit Log Page (Read-Only)
 * 
 * This page displays admin action audit logs for accountability and traceability.
 * 
 * Current state:
 * - AdminAuditLog data exists in Prisma exports (AdminAuditLog.json)
 * - No adminAuditLog table exists in Convex schema
 * - Audit log data was not included in Phase 2 Prisma import
 * 
 * This is a read-only observational view with no mutations.
 * Audit logs are immutable history and cannot be edited, deleted, or replayed.
 */
export default function AdminAuditLogPage() {
  return (
    <div className="min-h-screen bg-background px-6 py-10">
      <header className="mb-8 space-y-2">
        <div className="flex items-center gap-3">
          <FileText className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold text-foreground">Audit Log</h1>
        </div>
        <p className="text-muted-foreground">
          View chronological history of admin actions for accountability and traceability.
        </p>
      </header>

      {/* Audit Log Status Notice */}
      <div className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-muted-foreground mt-0.5" />
          <div>
            <h3 className="font-semibold text-foreground">Audit Log Data Status</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Admin audit log data exists in Prisma exports (AdminAuditLog.json) but was not imported 
              during Phase 2 migration.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              The Convex schema does not currently include an adminAuditLog table.
            </p>
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
              <p className="text-xs text-amber-800 dark:text-amber-200">
                <strong>Note:</strong> To enable audit logging, the adminAuditLog table would need to be 
                added to the Convex schema and historical data imported from Prisma exports.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Expected Audit Log Structure */}
      <div className="mt-8 rounded-xl border border-dashed border-border bg-card/50 p-8">
        <div className="flex items-start gap-3">
          <Clock className="h-6 w-6 text-muted-foreground mt-1" />
          <div className="flex-1">
            <h3 className="font-semibold text-foreground">Expected Audit Log Structure</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              When audit log data is available, this page will display:
            </p>
            
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-card p-3">
                <h4 className="text-sm font-medium text-foreground">Per Log Entry</h4>
                <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                  <li>• Timestamp (newest first)</li>
                  <li>• Admin user identifier</li>
                  <li>• Action type (e.g., model.enable)</li>
                  <li>• Target type (e.g., AiModel, Plan)</li>
                  <li>• Target identifier</li>
                  <li>• Human-readable summary</li>
                  <li>• IP address (if present)</li>
                  <li>• Metadata (expandable JSON)</li>
                </ul>
              </div>
              
              <div className="rounded-lg border border-border bg-card p-3">
                <h4 className="text-sm font-medium text-foreground">Features</h4>
                <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                  <li>• Chronological ordering</li>
                  <li>• Cursor-based pagination</li>
                  <li>• 50 entries per page</li>
                  <li>• Load more (append-only)</li>
                  <li>• Read-only (no edits/deletes)</li>
                  <li>• No replay/rollback controls</li>
                  <li>• Immutable history</li>
                </ul>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950/30">
              <p className="text-xs text-blue-800 dark:text-blue-200">
                <strong>Sample Actions from Prisma Exports:</strong>
              </p>
              <ul className="mt-2 space-y-1 text-xs text-blue-700 dark:text-blue-300">
                <li>• <code className="rounded bg-blue-100 px-1 dark:bg-blue-900">model.enable</code> - Enabled AI model</li>
                <li>• <code className="rounded bg-blue-100 px-1 dark:bg-blue-900">ENABLE_PLAN_FEATURE</code> - Enabled plan feature</li>
                <li>• <code className="rounded bg-blue-100 px-1 dark:bg-blue-900">provider.syncModels</code> - Synced provider models</li>
                <li>• <code className="rounded bg-blue-100 px-1 dark:bg-blue-900">provider.balance.error</code> - Provider balance error</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Placeholder for Future Audit Log Table */}
      <div className="mt-8 rounded-xl border border-border bg-card">
        <div className="border-b border-border bg-muted/50 px-4 py-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-medium text-foreground">Audit Log Entries</h3>
          </div>
        </div>
        <div className="p-8 text-center">
          <FileText className="mx-auto h-12 w-12 text-muted-foreground/50" />
          <p className="mt-4 text-sm text-muted-foreground">
            No audit log data available in Convex.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Import AdminAuditLog data to enable audit trail visibility.
          </p>
        </div>
      </div>
    </div>
  );
}
