import { NextRequest, NextResponse } from "next/server";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { ApiErrors } from "@/lib/api-error";

export const dynamic = "force-dynamic";

// GET /api/plans?currency=GBP — List available subscription plans with prices
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const currency = searchParams.get("currency") ?? "GBP";

    const data = await fetchQuery(api.publicPlans.getPublicPlans, { currency });

    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] Failed to fetch plans:", error);
    return ApiErrors.internal("Failed to fetch subscription plans.");
  }
}
