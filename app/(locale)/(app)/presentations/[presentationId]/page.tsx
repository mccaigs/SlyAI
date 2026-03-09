"use client";

import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { Loader2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { PresentationsEditor } from "@/components/presentations/presentations-editor";

export default function PresentationDocumentPage() {
  const params = useParams();
  const presentationId = params.presentationId as string;

  const presentation = useQuery(
    api.presentations.getPresentation,
    { presentationId: presentationId as Id<"presentations"> }
  );

  if (presentation === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (presentation === null) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <p className="text-lg font-semibold text-foreground">Presentation not found</p>
        <p className="text-sm text-muted-foreground">
          This presentation may have been deleted or you don&apos;t have access to it.
        </p>
      </div>
    );
  }

  return (
    <PresentationsEditor
      presentationId={presentation._id}
      initialTitle={presentation.title}
      initialData={presentation.data}
      initialTheme={presentation.theme}
    />
  );
}
