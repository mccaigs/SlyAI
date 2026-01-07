import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function check() {
    const users = await prisma.user.findMany({
        where: {
            email: {
                contains: "mccaigs",
                mode: "insensitive",
            },
        },
        select: {
            id: true,
            email: true,
            role: true,
            password: true,
        },
    });

    console.log("Found users:");
    users.forEach((u) => {
        console.log(`  - Email: ${u.email}`);
        console.log(`    Role: ${u.role}`);
        console.log(`    Has password: ${!!u.password}`);
        console.log(`    Password hash (first 20 chars): ${u.password?.substring(0, 20)}...`);
    });

    if (users.length === 0) {
        console.log("No admin user found! Try running: npm run db:seed");
    }
}

check()
    .finally(() => prisma.$disconnect());
