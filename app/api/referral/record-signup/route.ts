// app/api/referral/record-signup/route.ts
// Captures the real server-side IP address on signup and records it against the user.
// Also accepts an optional referral code to associate with the signup checks.
//
// Called from UserBootstrap.tsx after the user record is confirmed to exist.

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { fetchMutation } from "convex/nextjs";
import { api } from "@/convex/_generated/api";

function extractIpAddress(req: NextRequest): string {
  // Prefer Cloudflare / Vercel forwarded headers
  const cfConnectingIp = req.headers.get("cf-connecting-ip");
  if (cfConnectingIp) return cfConnectingIp.trim();

  const xForwardedFor = req.headers.get("x-forwarded-for");
  if (xForwardedFor) {
    // x-forwarded-for can be a comma-separated list; take the first (client) IP
    return xForwardedFor.split(",")[0].trim();
  }

  const xRealIp = req.headers.get("x-real-ip");
  if (xRealIp) return xRealIp.trim();

  return "unknown";
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session.userId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const token = await session.getToken({ template: "convex" });
    if (!token) {
      return NextResponse.json({ error: "Could not obtain auth token" }, { status: 401 });
    }

    let body: { referralCode?: string; fingerprintHash?: string; userAgent?: string } = {};
    try {
      body = await req.json();
    } catch {
      // Body is optional — proceed with empty body
    }

    const ipAddress = extractIpAddress(req);

    // Call the Convex upsertUserFromAuth with the IP and optional referral code.
    // This triggers runSignupChecks non-blocking via the scheduler.
    // We use the public mutation here since the user is authenticated via Clerk.
    await fetchMutation(api.users.upsertUserFromAuth, {
      subject: session.userId,
      referralCode: body.referralCode ?? undefined,
      ipAddress,
    }, { token });

    // If a fingerprint hash was provided, record it separately
    if (body.fingerprintHash) {
      await fetchMutation(api.referral.signals.recordMyDeviceFingerprint, {
        fingerprintHash: body.fingerprintHash,
        userAgent: body.userAgent ?? undefined,
      }, { token });
    }

    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "referral.record_signup",
      userId: session.userId.substring(0, 8) + "...",
      ipAddress: ipAddress === "unknown" ? "unknown" : ipAddress.substring(0, 8) + "...",
      hasReferralCode: !!body.referralCode,
      hasFingerprint: !!body.fingerprintHash,
    }));

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[referral/record-signup] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
