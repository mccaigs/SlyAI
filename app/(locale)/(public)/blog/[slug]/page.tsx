import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

interface BlogPostProps {
    params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogPostProps): Promise<Metadata> {
    const { slug } = await params;
    const post = await prisma.blogPost.findUnique({
        where: { slug },
    });

    if (!post) return { title: "Post Not Found" };

    return {
        title: `${post.seoTitle || post.title} | StudentlyAI Blog`,
        description: post.seoDescription || post.excerpt,
        openGraph: {
            title: post.title,
            description: post.excerpt || undefined,
            type: "article",
            publishedTime: post.publishedAt?.toISOString(),
        },
    };
}

export default async function BlogPostPage({ params }: BlogPostProps) {
    const { slug } = await params;
    const post = await prisma.blogPost.findUnique({
        where: { slug },
    });

    if (!post || !post.published) {
        notFound();
    }

    // Increment view count
    await prisma.blogPost.update({
        where: { id: post.id },
        data: {
            viewCount: { increment: 1 },
            views: {
                create: {}
            }
        },
    });

    return (
        <article className="mx-auto w-full max-w-screen-md px-4 py-12 sm:px-6 lg:py-20">
            <Link
                href="/blog"
                className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground mb-8"
            >
                <svg
                    className="mr-2 h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 19l-7-7 7-7"
                    />
                </svg>
                Back to blog
            </Link>

            <header className="flex flex-col">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                    {post.publishedAt && (
                        <time dateTime={post.publishedAt.toISOString()}>
                            {format(post.publishedAt, "MMMM d, yyyy")}
                        </time>
                    )}
                    <span>•</span>
                    <span>{Math.ceil(post.content.length / 1000)} min read</span>
                </div>
                <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                    {post.title}
                </h1>
                {post.excerpt && (
                    <p className="mt-6 text-xl text-muted-foreground leading-relaxed">
                        {post.excerpt}
                    </p>
                )}
            </header>

            <div className="mt-12 prose prose-invert prose-orange max-w-none">
                {/* Basic rendering of content. In a real app we might use react-markdown or MDXRemote */}
                <div className="whitespace-pre-wrap text-foreground/90 leading-loose text-lg">
                    {post.content}
                </div>
            </div>
        </article>
    );
}
