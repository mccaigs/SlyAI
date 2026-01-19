import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { BlogEditor } from "../../components/blog-editor";

interface EditBlogPostPageProps {
    params: Promise<{ id: string }>;
}

export default async function EditBlogPostPage({ params }: EditBlogPostPageProps) {
    const { id } = await params;
    const post = await prisma.blogPost.findUnique({
        where: { id },
    });

    if (!post) {
        notFound();
    }

    return (
        <div className="p-6">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-foreground">Edit Blog Post</h1>
                <p className="text-sm text-muted-foreground">
                    Update your article content and SEO settings.
                </p>
            </div>

            <BlogEditor post={post} />
        </div>
    );
}
