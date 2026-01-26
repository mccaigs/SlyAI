"use server";

import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/convex-auth-server";
import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";

async function ensureAdmin() {
    let session = null;
    try {
        session = await auth();
    } catch (error) {
        console.error("[Admin Actions] Auth error:", error);
        throw new Error("Unauthorized");
    }
    if (!session?.user?.email) throw new Error("Unauthorized");

    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { role: true }
    });

    if (!user || (user.role !== Role.ADMIN && user.role !== Role.SUPERADMIN)) {
        throw new Error("Unauthorized");
    }
}

export async function createBlogPost(data: {
    title: string;
    slug: string;
    excerpt?: string;
    content: string;
    published: boolean;
    seoTitle?: string;
    seoDescription?: string;
}) {
    await ensureAdmin();

    const post = await prisma.blogPost.create({
        data: {
            ...data,
            publishedAt: data.published ? new Date() : null,
        },
    });

    revalidatePath("/blog");
    revalidatePath("/admin/blog");
    return post;
}

export async function updateBlogPost(id: string, data: {
    title?: string;
    slug?: string;
    excerpt?: string;
    content?: string;
    published?: boolean;
    seoTitle?: string;
    seoDescription?: string;
}) {
    await ensureAdmin();

    const current = await prisma.blogPost.findUnique({ where: { id } });
    if (!current) throw new Error("Post not found");

    const publishedAt =
        data.published === true && !current.published
            ? new Date()
            : data.published === false
                ? null
                : current.publishedAt;

    const post = await prisma.blogPost.update({
        where: { id },
        data: {
            ...data,
            publishedAt,
        },
    });

    revalidatePath("/blog");
    revalidatePath(`/blog/${post.slug}`);
    revalidatePath("/admin/blog");
    return post;
}

export async function deleteBlogPost(id: string) {
    await ensureAdmin();

    const post = await prisma.blogPost.delete({
        where: { id },
    });

    revalidatePath("/blog");
    revalidatePath("/admin/blog");
    return post;
}
