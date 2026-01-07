import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function testLogin(email: string, password: string) {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
    });

    if (!user || !user.password) {
        console.log(`❌ User not found or no password`);
        return false;
    }

    const isValid = await bcrypt.compare(password, user.password);
    console.log(`Testing "${password}": ${isValid ? "✅ MATCH" : "❌ NO MATCH"}`);
    return isValid;
}

async function main() {
    console.log("=== Testing password: Admin123! ===");
    await testLogin("david@mccaigs.ai", "Admin123!");
}

main().finally(() => prisma.$disconnect());
