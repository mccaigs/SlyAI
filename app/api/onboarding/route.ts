import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const session = await auth();
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const data = await request.json();

    // Find the user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Create or update the user profile (legacy endpoint)
    await prisma.userProfile.upsert({
      where: { userId: user.id },
      create: {
        id: crypto.randomUUID(),
        userId: user.id,
        updatedAt: new Date(),
        primarySubject: data.primarySubject || null,
        educationalStage: data.educationalStage || null,
        academicYear: data.academicYear || null,
        townCity: data.townCity || null,
        region: data.region || null,
        learningNeeds: data.learningNeeds || [],
        learningSupportTools: data.learningSupportTools || [],
        learningStyle: data.learningStyle || null,
        learningGoals: data.learningGoals || null,
        challengingTopics: data.challengingTopics || null,
        studyFrequency: data.studyFrequency || null,
        primaryDevice: data.primaryDevice || null,
        internetAccess: data.internetAccess || null,
        dataPolicyAccepted: data.dataPolicyAccepted || false,
        modelImprovementConsent: data.modelImprovementConsent || false,
        // Set default accessibility settings based on support tools
        dyslexiaFontEnabled: data.learningSupportTools?.includes("Dyslexia-friendly fonts") || false,
        simplifiedLanguageEnabled: data.learningSupportTools?.includes("Simplified language") || false,
        reducedCognitiveLoadEnabled: data.learningSupportTools?.includes("Reduced cognitive load mode") || false,
        textToSpeechEnabled: data.learningSupportTools?.includes("Text-to-speech") || false,
        speechToTextEnabled: data.learningSupportTools?.includes("Speech-to-text") || false,
      },
      update: {
        primarySubject: data.primarySubject || null,
        educationalStage: data.educationalStage || null,
        academicYear: data.academicYear || null,
        townCity: data.townCity || null,
        region: data.region || null,
        learningNeeds: data.learningNeeds || [],
        learningSupportTools: data.learningSupportTools || [],
        learningStyle: data.learningStyle || null,
        learningGoals: data.learningGoals || null,
        challengingTopics: data.challengingTopics || null,
        studyFrequency: data.studyFrequency || null,
        primaryDevice: data.primaryDevice || null,
        internetAccess: data.internetAccess || null,
        dataPolicyAccepted: data.dataPolicyAccepted || false,
        modelImprovementConsent: data.modelImprovementConsent || false,
      },
    });

    // Mark onboarding as completed
    await prisma.user.update({
      where: { id: user.id },
      data: { onboardingCompleted: true },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Onboarding error:", error);
    return NextResponse.json(
      { error: "Failed to save onboarding data" },
      { status: 500 }
    );
  }
}
