"use client";

import { ShieldCheck, FileCheck, Eye, Lock, UserCheck } from "lucide-react";

interface CommitmentItemProps {
  icon: React.ReactNode;
  title: string;
  description: string;
}

function CommitmentItem({ icon, title, description }: CommitmentItemProps) {
  return (
    <div className="flex gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3">
      <div className="mt-0.5 shrink-0 text-muted-foreground">{icon}</div>
      <div>
        <h4 className="text-sm font-medium">{title}</h4>
        <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
      </div>
    </div>
  );
}

export function AcademicIntegritySection() {
  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center gap-2 mb-4">
        <ShieldCheck className="h-5 w-5 text-muted-foreground" />
        <h2 className="text-lg font-medium text-foreground">
          Academic Integrity &amp; Privacy
        </h2>
      </div>
      <p className="text-sm text-muted-foreground mb-6">
        StudentlyAI is designed to support your learning with transparency and trust. The following commitments apply to all users.
      </p>

      <div className="space-y-3">
        <CommitmentItem
          icon={<UserCheck className="h-4 w-4" />}
          title="You remain responsible for your work"
          description="AI-generated content is provided as a learning aid. All submitted work must be reviewed, understood, and approved by you before use."
        />
        <CommitmentItem
          icon={<Eye className="h-4 w-4" />}
          title="AI assistance is transparent"
          description="Responses are clearly identified as AI-generated. StudentlyAI encourages honest disclosure of AI assistance in academic submissions."
        />
        <CommitmentItem
          icon={<FileCheck className="h-4 w-4" />}
          title="Drafts require your confirmation"
          description="The AI will not finalise or submit work on your behalf. All drafts and suggestions require your explicit review and approval."
        />
        <CommitmentItem
          icon={<Lock className="h-4 w-4" />}
          title="Your files are private by default"
          description="Uploaded documents and conversation history are private to your account. Your data is not used to train AI models unless you have explicitly opted in."
        />
      </div>

      <div className="mt-6 rounded-lg bg-muted/50 px-4 py-3">
        <p className="text-xs text-muted-foreground leading-relaxed">
          StudentlyAI is committed to supporting academic integrity across all levels of education.
          If you have questions about how your data is handled, please contact our support team.
        </p>
      </div>
    </section>
  );
}
