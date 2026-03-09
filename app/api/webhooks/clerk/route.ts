// app/api/webhooks/clerk/route.ts
// Clerk webhook handler — sends welcome email on user.created
import { NextRequest, NextResponse } from "next/server";
import { Webhook } from "svix";
import React from "react";
import { render } from "@react-email/components";
import { resend } from "@/lib/resend";
import { WelcomeEmail } from "@/lib/emails/welcome";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ ok: true }, { status: 200 });
}

export async function POST(req: NextRequest) {
  const svixId = req.headers.get("svix-id");
  const svixTimestamp = req.headers.get("svix-timestamp");
  const svixSignature = req.headers.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json(
      { error: "Missing svix headers" },
      { status: 400 },
    );
  }

  const secret = process.env.CLERK_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[webhooks/clerk] CLERK_WEBHOOK_SECRET is not set");
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 400 },
    );
  }

  const rawBody = await req.text();

  let evt: { type: string; data: Record<string, unknown> };
  try {
    const wh = new Webhook(secret);
    evt = wh.verify(rawBody, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as typeof evt;
  } catch (err) {
    console.error(
      "[webhooks/clerk] Signature verification failed:",
      err instanceof Error ? err.message : String(err),
    );
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 400 },
    );
  }

  if (evt.type !== "user.created") {
    return NextResponse.json({ received: true }, { status: 200 });
  }

  // Extract primary email address
  const emailAddresses = evt.data.email_addresses as
    | Array<{ email_address: string; id: string }>
    | undefined;
  const primaryEmailId = evt.data.primary_email_address_id as string | undefined;

  const primaryEmail = emailAddresses?.find((e) => e.id === primaryEmailId);
  const email = primaryEmail?.email_address;
  const firstName = (evt.data.first_name as string | null | undefined) || undefined;

  if (!email) {
    console.error("[webhooks/clerk] user.created event missing primary email", {
      userId: evt.data.id,
    });
    return NextResponse.json({ received: true }, { status: 200 });
  }

  // Send welcome email — failure must never cause a non-200 response
  try {
    const html = await render(
      React.createElement(WelcomeEmail, { firstName: firstName ?? "there" }),
    );
    const { error } = await resend.emails.send({
      from: "StudentlyAI <hello@mail.studentlyai.com>",
      to: email,
      subject: firstName
        ? `Welcome to StudentlyAI, ${firstName}!`
        : "Welcome to StudentlyAI!",
      html,
    });

    if (error) {
      console.error("[webhooks/clerk] Resend error:", error);
    }
  } catch (err) {
    console.error(
      "[webhooks/clerk] Welcome email failed:",
      err instanceof Error ? err.message : String(err),
    );
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
