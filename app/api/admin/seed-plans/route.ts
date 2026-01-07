import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const DEFAULT_PLANS = [
    {
        slug: "basic",
        name: "Basic",
        brand: "studentlyai",
        stripePriceId: process.env.STRIPE_PRICE_BASIC || null,
        monthlyPriceGbp: 999, // £9.99
        limits: {
            deepSearches: 50,
            fileUploads: 20,
            contextLength: 16000,
            agentAccess: false,
        },
        features: {
            exportNotes: true,
            priorityQueue: false,
            groupWorkspaces: false,
        },
        isActive: true,
        isHighlighted: false,
        displayOrder: 1,
    },
    {
        slug: "pro",
        name: "Pro",
        brand: "studentlyai",
        stripePriceId: process.env.STRIPE_PRICE_PRO || null,
        monthlyPriceGbp: 1999, // £19.99
        limits: {
            deepSearches: 200,
            fileUploads: 100,
            contextLength: 32000,
            agentAccess: true,
        },
        features: {
            exportNotes: true,
            priorityQueue: true,
            groupWorkspaces: true,
        },
        isActive: true,
        isHighlighted: true, // Most popular
        displayOrder: 2,
    },
    {
        slug: "elite",
        name: "Elite",
        brand: "studentlyai",
        stripePriceId: process.env.STRIPE_PRICE_ELITE || null,
        monthlyPriceGbp: 2999, // £29.99
        limits: {
            deepSearches: 500,
            fileUploads: 250,
            contextLength: 64000,
            agentAccess: true,
        },
        features: {
            exportNotes: true,
            priorityQueue: true,
            groupWorkspaces: true,
            advancedResearch: true,
        },
        isActive: true,
        isHighlighted: false,
        displayOrder: 3,
    },
    {
        slug: "vip",
        name: "VIP",
        brand: "studentlyai",
        stripePriceId: process.env.STRIPE_PRICE_VIP || null,
        monthlyPriceGbp: 3999, // £39.99
        limits: {
            deepSearches: 1000,
            fileUploads: 500,
            contextLength: 128000,
            agentAccess: true,
        },
        features: {
            exportNotes: true,
            priorityQueue: true,
            groupWorkspaces: true,
            advancedResearch: true,
            prioritySupport: true,
            earlyAccess: true,
        },
        isActive: true,
        isHighlighted: false,
        displayOrder: 4,
    },
    {
        slug: "max",
        name: "MAX",
        brand: "studentlyai",
        stripePriceId: process.env.STRIPE_PRICE_MAX || null,
        monthlyPriceGbp: 4999, // £49.99
        limits: {
            deepSearches: -1, // Unlimited (fair use)
            fileUploads: -1,
            contextLength: 200000,
            agentAccess: true,
        },
        features: {
            exportNotes: true,
            priorityQueue: true,
            groupWorkspaces: true,
            advancedResearch: true,
            prioritySupport: true,
            earlyAccess: true,
            collaborativeWorkspaces: true,
        },
        isActive: true,
        isHighlighted: false,
        displayOrder: 5,
    },
];

export async function GET() {
    try {
        const results = [];

        for (const plan of DEFAULT_PLANS) {
            // Only use fields that exist in the Plan model
            const created = await prisma.plan.upsert({
                where: { slug: plan.slug },
                create: {
                    slug: plan.slug,
                    name: plan.name,
                    brand: plan.brand,
                    isActive: plan.isActive,
                    isHighlighted: plan.isHighlighted,
                    displayOrder: plan.displayOrder,
                },
                update: {
                    name: plan.name,
                    isActive: plan.isActive,
                    isHighlighted: plan.isHighlighted,
                    displayOrder: plan.displayOrder,
                },
            });
            results.push({ slug: created.slug, id: created.id });
        }

        return NextResponse.json({
            message: "Plans seeded successfully",
            plans: results,
        });
    } catch (error) {
        console.error("Plan seeding error:", error);
        return NextResponse.json({ error: "Failed to seed plans" }, { status: 500 });
    }
}
