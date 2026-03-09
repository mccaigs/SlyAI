import { NextRequest, NextResponse } from "next/server";
import React from "react";
import { render } from "@react-email/components";
import { resend } from "@/lib/resend";
import { WelcomeEmail } from "@/lib/emails/welcome";

export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-internal-secret");
  if (secret !== process.env.INTERNAL_API_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { email?: string; firstName?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { email, firstName } = body;

  if (!email || !firstName) {
    return NextResponse.json(
      { error: "email and firstName are required" },
      { status: 400 }
    );
  }

  try {
    const html = await render(React.createElement(WelcomeEmail, { firstName }));
    const { data, error } = await resend.emails.send({
      from: "StudentlyAI <hello@mail.studentlyai.com>",
      to: email,
      subject: `Welcome to StudentlyAI, ${firstName}!`,
      html,
    });

    if (error) {
      console.error("[email/welcome] Resend error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ id: data?.id }, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[email/welcome] Caught exception:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
