import { NextRequest, NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";

/**
 * POST /api/user/bootstrap
 *
 * Server-side user bootstrap endpoint.  The client-side UserBootstrap component
 * calls this instead of the Convex mutation directly, because the Clerk ↔ Convex
 * JWT handshake (ConvexProviderWithClerk) may fail when the "convex" JWT template
 * is missing or misconfigured in Clerk.
 *
 * Flow:
 *   1. Verify Clerk session server-side (always works)
 *   2. POST to the Convex httpAction /api/bootstrap-user with a shared secret
 *   3. The Convex httpAction calls the internalMutation (no JWT auth needed)
 */
export async function POST(_req: NextRequest) {
  try {
    const session = await auth();
    if (!session.userId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const user = await currentUser();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 401 });
    }

    const subject = user.id;
    const email = user.primaryEmailAddress?.emailAddress ?? "";
    const name = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
    const imageUrl = user.imageUrl;

    const convexSiteUrl = process.env.CONVEX_SITE_URL;
    const bootstrapSecret = process.env.BOOTSTRAP_SECRET;

    if (!convexSiteUrl || !bootstrapSecret) {
      console.error(
        "[bootstrap] Missing env vars:",
        { hasConvexSiteUrl: !!convexSiteUrl, hasBootstrapSecret: !!bootstrapSecret }
      );
      return NextResponse.json(
        { error: "Server misconfigured" },
        { status: 500 }
      );
    }

    const res = await fetch(`${convexSiteUrl}/api/bootstrap-user`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bootstrap-secret": bootstrapSecret,
      },
      body: JSON.stringify({ subject, email, name, imageUrl }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error("[bootstrap] Convex httpAction failed:", res.status, body);
      return NextResponse.json(
        { error: "Bootstrap failed", detail: body },
        { status: 502 }
      );
    }

    const data = await res.json();
    return NextResponse.json({ ok: true, userId: data.userId });
  } catch (err) {
    console.error("[bootstrap] Unexpected error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
