import { NextResponse } from "next/server";

export async function POST() {
  const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const redirectUrl = new URL("/sign-out", origin);
  redirectUrl.searchParams.set("redirect_url", "/");

  return NextResponse.redirect(redirectUrl, {
    status: 303, // See Other - prevents caching and ensures redirect stays POST -> GET
  });
}
