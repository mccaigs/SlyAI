"use client";

import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { Loader2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { SheetsEditor } from "@/components/sheets/sheets-editor";

export default function SheetDocumentPage() {
  const params = useParams();
  const spreadsheetId = params.spreadsheetId as string;

  const spreadsheet = useQuery(
    api.spreadsheets.getSpreadsheet,
    { spreadsheetId: spreadsheetId as Id<"spreadsheets"> }
  );

  if (spreadsheet === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (spreadsheet === null) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <p className="text-lg font-semibold text-foreground">Spreadsheet not found</p>
        <p className="text-sm text-muted-foreground">
          This spreadsheet may have been deleted or you don&apos;t have access to it.
        </p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-hidden">
      <SheetsEditor
        spreadsheetId={spreadsheet._id}
        initialTitle={spreadsheet.title}
        initialData={spreadsheet.data}
      />
    </div>
  );
}
