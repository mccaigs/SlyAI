import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { requireActiveSubscription } from "@/lib/subscription";

const AGENT_CORE_URL = process.env.AGENT_CORE_URL ?? "http://localhost:8000";

interface DeepSearchRequest {
  userId?: string;
  sessionId?: string;
  query: string;
  attachments?: unknown[];
}

export interface DeepSearchSource {
  id: string;
  title: string;
  snippet: string;
  url: string;
  confidence: number;
  tags?: string[];
}

interface DeepSearchResponse {
  sources: DeepSearchSource[];
  summary?: string;
}

export async function POST(req: Request) {
  const body = (await req.json()) as DeepSearchRequest | null;

  if (!body || !body.query?.trim()) {
    return NextResponse.json({ error: "Query is required" }, { status: 400 });
  }

  // Authenticate user
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  // Guard: Require active subscription
  const hasAccess = await requireActiveSubscription(session.user.id);
  if (!hasAccess) {
    return NextResponse.json(
      { error: "Active subscription required", code: "SUBSCRIPTION_REQUIRED" },
      { status: 402 }
    );
  }

  const payload: DeepSearchRequest = {
    userId: session.user.id,
    sessionId: body.sessionId ?? "default",
    query: body.query,
    attachments: body.attachments,
  };

  const response = await fetch(`${AGENT_CORE_URL}/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    return NextResponse.json(
      { error: "Agent core search error", details: errorText },
      { status: 502 }
    );
  }

  const data = (await response.json()) as DeepSearchResponse;
  return NextResponse.json(data);
}
