import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";

const prisma = new PrismaClient();

async function main() {
    const email = process.env.ADMIN_EMAIL || "david@mccaigs.ai";
    const password = process.env.ADMIN_PASSWORD;

    if (!password) {
        console.error("❌ Error: ADMIN_PASSWORD environment variable is required.");
        console.error('Please run: ADMIN_PASSWORD="your_password" npm run db:seed');
        process.exit(1);
    }

    console.log(`🌱 Seeding admin user: ${email}...`);

    const hashedPassword = await bcrypt.hash(password, 12);

    const existingUser = await prisma.user.findUnique({
        where: { email },
    });

    const admin = await prisma.user.upsert({
        where: { email },
        update: {
            role: "ADMIN",
            password: hashedPassword,
            status: "active",
            emailVerified: new Date(),
        },
        create: {
            id: randomUUID(),
            email,
            name: "Admin",
            password: hashedPassword,
            role: "ADMIN",
            status: "active",
            onboardingCompleted: true,
            emailVerified: new Date(),
        },
    });

    if (existingUser) {
        console.log(`✅ Admin user updated: ${admin.email}`);
    } else {
        console.log(`✅ Admin user created: ${admin.email}`);
    }
}

main()
    .catch((e) => {
        console.error("❌ Error seeding database:", e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
