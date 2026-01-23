import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { format } from "date-fns";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Blog | StudentlyAI",
    description: "The latest news, tips, and articles from StudentlyAI.",
};

export default async function BlogIndex() {
    const posts = await prisma.blogPost.findMany({
        where: { published: true },
        orderBy: { publishedAt: "desc" },
    });

    const t = await getTranslations("blog");

    return (
        <div className="mx-auto w-full max-w-screen-xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4">
                <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
                    StudentlyAI <span className="hero-accent">{t("title").replace("StudentlyAI ", "")}</span>
                </h1>
                <p className="max-w-2xl text-lg text-muted-foreground">
                    {t("subtitle")}
                </p>
            </div>

            <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                {posts.length === 0 ? (
                    <div className="col-span-full py-20 text-center">
                        <p className="text-muted-foreground">{t("noPosts")}</p>
                    </div>
                ) : (
                    posts.map((post) => (
                        <Link
                            key={post.id}
                            href={`/blog/${post.slug}`}
                            className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:border-accent/50 hover:shadow-lg"
                        >
                            <div className="flex flex-1 flex-col p-6">
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    {post.publishedAt && (
                                        <time dateTime={post.publishedAt.toISOString()}>
                                            {format(post.publishedAt, "MMMM d, yyyy")}
                                        </time>
                                    )}
                                </div>
                                <h2 className="mt-3 text-xl font-semibold text-foreground group-hover:text-accent transition-colors">
                                    {post.title}
                                </h2>
                                {post.excerpt && (
                                    <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">
                                        {post.excerpt}
                                    </p>
                                )}
                                <div className="mt-6 flex items-center text-sm font-medium text-accent">
                                    {t("readMore")}
                                    <svg
                                        className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M9 5l7 7-7 7"
                                        />
                                    </svg>
                                </div>
                            </div>
                        </Link>
                    ))
                )}
            </div>
        </div>
    );
}
