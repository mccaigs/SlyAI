import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

export async function GET() {
    const { userId } = await auth();
    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const allowedModels = [
        {
            id: "anthropic/claude-3.5-sonnet",
            name: "Claude 3.5 Sonnet",
            description: "Fast and intelligent",
            capabilities: { reasoning: true, vision: true, tools: true },
        },
        {
            id: "google/gemini-pro-1.5",
            name: "Gemini 1.5 Pro",
            description: "Balanced performance",
            capabilities: { reasoning: true, vision: true, tools: true },
        },
        {
            id: "openai/gpt-4o",
            name: "GPT-4o",
            description: "Versatile and powerful",
            capabilities: { reasoning: true, vision: true, tools: true },
        },
        {
            id: "meta-llama/llama-3.1-70b",
            name: "Llama 3.1 70B",
            description: "Strong open-source model",
            capabilities: { reasoning: true, vision: false, tools: true },
        },
    ];

    return NextResponse.json({
        allowedModels,
        defaultAutoModelId: "anthropic/claude-3.5-sonnet",
    });
}
