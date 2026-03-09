import { NextRequest, NextResponse } from "next/server";
import React from "react";
import { render } from "@react-email/components";
import { resend } from "@/lib/resend";
import { SubscriptionConfirmationEmail } from "@/lib/emails/subscription-confirmation";

export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-internal-secret");
  if (secret !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { email, firstName, planName, credits } = body as {
    email?: string;
    firstName?: string;
    planName?: string;
    credits?: number;
  };

  if (!email || !firstName || !planName || credits === undefined) {
    return NextResponse.json(
      { error: "email, firstName, planName, and credits are required" },
      { status: 400 }
    );
  }

  const html = await render(React.createElement(SubscriptionConfirmationEmail, { firstName, planName, credits }));
  const { data, error } = await resend.emails.send({
    from: "StudentlyAI <hello@mail.studentlyai.com>",
    to: email,
    subject: `Your ${planName} subscription is confirmed!`,
    html,
  });

  if (error) {
    console.error("[email/subscription-confirmation] Resend error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ id: data?.id }, { status: 200 });
}
