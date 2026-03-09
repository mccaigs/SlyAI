"use client";

import { User, Settings } from "lucide-react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

export function ProfileSection() {
  const user = useQuery(api.users.getMe);

  if (!user) return null;

  const onboardingData = (user.onboardingData ?? {}) as Record<string, any>;
  const academicContext = onboardingData.academicContext as
    | { educationalStage?: string; courseName?: string; subjects?: string[] }
    | undefined;

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center gap-2 mb-4">
        <User className="h-5 w-5 text-muted-foreground" />
        <h2 className="text-lg font-medium text-foreground">Profile</h2>
      </div>

      <div className="space-y-4">
        {/* Name */}
        <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
          <div>
            <span className="text-xs text-muted-foreground">Name</span>
            <p className="text-sm font-medium">{user.name || "Not set"}</p>
          </div>
        </div>

        {/* Email */}
        <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
          <div>
            <span className="text-xs text-muted-foreground">Email</span>
            <p className="text-sm font-medium">{user.email || "Not set"}</p>
          </div>
        </div>

        {/* Education Level (from onboarding) */}
        {academicContext?.educationalStage && (
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
            <div>
              <span className="text-xs text-muted-foreground">Education Level</span>
              <p className="text-sm font-medium">{academicContext.educationalStage}</p>
            </div>
          </div>
        )}

        {/* Course */}
        {academicContext?.courseName && (
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
            <div>
              <span className="text-xs text-muted-foreground">Course</span>
              <p className="text-sm font-medium">{academicContext.courseName}</p>
            </div>
          </div>
        )}

        {/* Subjects */}
        {academicContext?.subjects && academicContext.subjects.length > 0 && (
          <div className="rounded-lg border border-border px-4 py-3">
            <span className="text-xs text-muted-foreground">Subjects</span>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {academicContext.subjects.map((subject: string) => (
                <span
                  key={subject}
                  className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium"
                >
                  {subject}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Education information can be updated by completing onboarding again.
        </p>
        <a
          href="/settings/profile"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          <Settings className="h-3.5 w-3.5" />
          Manage Profile
        </a>
      </div>
    </section>
  );
}
