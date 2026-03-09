"use client";

import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { Loader2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { WriterEditor } from "@/components/writer/writer-editor";

export default function WriterDocumentPage() {
  const params = useParams();
  const documentId = params.documentId as string;

  const document = useQuery(
    api.writerDocuments.getDocument,
    { documentId: documentId as Id<"writerDocuments"> }
  );

  // Loading state
  if (document === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Not found
  if (document === null) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <p className="text-lg font-semibold text-foreground">Document not found</p>
        <p className="text-sm text-muted-foreground">
          This document may have been deleted or you don&apos;t have access to it.
        </p>
      </div>
    );
  }

  return (
    <WriterEditor
      documentId={document._id}
      initialTitle={document.title}
      initialContent={document.content}
    />
  );
}
