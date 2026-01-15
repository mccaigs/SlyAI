/**
 * Seed script for pre-built agents
 * Run with: npx ts-node prisma/seed-agents.ts
 */

import { PrismaClient } from "@prisma/client";
import { PREBUILT_AGENTS } from "../lib/agents/prebuilt-agents";

const prisma = new PrismaClient();

async function seedAgents() {
  console.log("🤖 Seeding pre-built agents...");

  for (const agentData of PREBUILT_AGENTS) {
    const existing = await prisma.agent.findUnique({
      where: { slug: agentData.slug },
    });

    if (existing) {
      // Update existing agent
      await prisma.agent.update({
        where: { slug: agentData.slug },
        data: {
          name: agentData.name,
          description: agentData.description,
          icon: agentData.icon,
          color: agentData.color,
          systemPrompt: agentData.systemPrompt,
          welcomeMessage: agentData.welcomeMessage,
          tone: agentData.tone,
          academicLevel: agentData.academicLevel,
          allowedTools: agentData.allowedTools,
          category: agentData.category,
          tags: agentData.tags,
          status: agentData.status,
          isPrebuilt: true,
          isPublic: true,
          isFeatured: true,
        },
      });
      console.log(`  ✅ Updated: ${agentData.name}`);
    } else {
      // Create new agent
      await prisma.agent.create({
        data: {
          slug: agentData.slug,
          name: agentData.name,
          description: agentData.description,
          icon: agentData.icon,
          color: agentData.color,
          systemPrompt: agentData.systemPrompt,
          welcomeMessage: agentData.welcomeMessage,
          tone: agentData.tone,
          academicLevel: agentData.academicLevel,
          allowedTools: agentData.allowedTools,
          category: agentData.category,
          tags: agentData.tags,
          status: agentData.status,
          isPrebuilt: true,
          isPublic: true,
          isFeatured: true,
          userId: null, // System agent
        },
      });
      console.log(`  ✨ Created: ${agentData.name}`);
    }
  }

  console.log(`\n✅ Seeded ${PREBUILT_AGENTS.length} pre-built agents`);
}

seedAgents()
  .catch((e) => {
    console.error("❌ Failed to seed agents:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
