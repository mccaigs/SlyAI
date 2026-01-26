import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request) {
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

    // Update accessibility settings
    const allowedFields = [
      "dyslexiaFontEnabled",
      "simplifiedLanguageEnabled",
      "reducedCognitiveLoadEnabled",
      "highContrastEnabled",
      "textToSpeechEnabled",
      "speechToTextEnabled",
    ];

    const updateData: Record<string, boolean> = {};
    for (const field of allowedFields) {
      if (typeof data[field] === "boolean") {
        updateData[field] = data[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
    }

    await prisma.userProfile.update({
      where: { userId: user.id },
      data: updateData,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Settings update error:", error);
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const session = await auth();
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { userProfile: true },
    });

    if (!user?.userProfile) {
      return NextResponse.json({
        dyslexiaFontEnabled: false,
        simplifiedLanguageEnabled: false,
        reducedCognitiveLoadEnabled: false,
        highContrastEnabled: false,
        textToSpeechEnabled: false,
        speechToTextEnabled: false,
      });
    }

    return NextResponse.json({
      dyslexiaFontEnabled: user.userProfile.dyslexiaFontEnabled,
      simplifiedLanguageEnabled: user.userProfile.simplifiedLanguageEnabled,
      reducedCognitiveLoadEnabled: user.userProfile.reducedCognitiveLoadEnabled,
      highContrastEnabled: user.userProfile.highContrastEnabled,
      textToSpeechEnabled: user.userProfile.textToSpeechEnabled,
      speechToTextEnabled: user.userProfile.speechToTextEnabled,
    });
  } catch (error) {
    console.error("Settings fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch settings" },
      { status: 500 }
    );
  }
}
