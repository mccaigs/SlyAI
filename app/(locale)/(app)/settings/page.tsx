import { auth } from "@/lib/convex-auth-server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SettingsClient } from "./settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await auth();
  
  if (!session || !session.user) {
    return redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { userProfile: true },
  });

  if (!user) {
    return redirect("/login");
  }

  const userProfile = user?.userProfile;

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">
          Manage your StudentlyAI account and preferences.
        </p>
        
        <SettingsClient
          initialSettings={{
            dyslexiaFontEnabled: userProfile?.dyslexiaFontEnabled ?? false,
            simplifiedLanguageEnabled: userProfile?.simplifiedLanguageEnabled ?? false,
            reducedCognitiveLoadEnabled: userProfile?.reducedCognitiveLoadEnabled ?? false,
            highContrastEnabled: userProfile?.highContrastEnabled ?? false,
            textToSpeechEnabled: userProfile?.textToSpeechEnabled ?? false,
            speechToTextEnabled: userProfile?.speechToTextEnabled ?? false,
          }}
          initialProfile={{
            displayName: user?.name || "",
            email: user?.email || "",
            primarySubject: userProfile?.primarySubject ?? null,
            educationalStage: userProfile?.educationalStage ?? null,
            academicYear: userProfile?.academicYear ?? null,
            townCity: userProfile?.townCity ?? null,
            region: userProfile?.region ?? null,
            learningStyle: userProfile?.learningStyle ?? null,
            learningGoals: userProfile?.learningGoals ?? null,
            challengingTopics: userProfile?.challengingTopics ?? null,
          }}
        />
      </div>
    </div>
  );
}
