import { redirect } from "next/navigation";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { PlagiarismClient } from "./plagiarism-client";

export const dynamic = "force-dynamic";

interface PlagiarismReportRow {
  id: string;
  similarityScore: number;
  riskLevel: string;
  createdAt: Date;
  originalText: string;
}

export default async function PlagiarismPage() {
  const session = await auth();

  if (!session?.user?.email) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
  });

  const recentReports: PlagiarismReportRow[] = user
    ? await prisma.plagiarismReport.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 5,
      })
    : [];

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
          Plagiarism Check
        </h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">
          Check your work for potential plagiarism and get suggestions for improvement.
        </p>

        <PlagiarismClient
          recentReports={recentReports.map((r: PlagiarismReportRow) => ({
            id: r.id,
            similarityScore: r.similarityScore,
            riskLevel: r.riskLevel,
            createdAt: r.createdAt.toISOString(),
            textPreview: r.originalText.slice(0, 100) + (r.originalText.length > 100 ? "..." : ""),
          }))}
        />
      </div>
    </div>
  );
}
