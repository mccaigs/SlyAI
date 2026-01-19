"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBlogPost, updateBlogPost, deleteBlogPost } from "../actions";
import { Save, Trash2, Globe, Archive, ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { BlogPost } from "@prisma/client";

interface BlogEditorProps {
    post?: Partial<BlogPost>;
}

export function BlogEditor({ post }: BlogEditorProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        title: post?.title || "",
        slug: post?.slug || "",
        excerpt: post?.excerpt || "",
        content: post?.content || "",
        published: post?.published || false,
        seoTitle: post?.seoTitle || "",
        seoDescription: post?.seoDescription || "",
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));

        // Auto-generate slug from title if empty
        if (name === "title" && !post) {
            const generatedSlug = value
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/(^-|-$)/g, "");
            setFormData((prev) => ({ ...prev, slug: generatedSlug }));
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            if (post?.id) {
                await updateBlogPost(post.id, formData);
            } else {
                await createBlogPost(formData);
            }
            router.push("/admin/blog");
            router.refresh();
        } catch (error) {
            console.error(error);
            alert("Failed to save post");
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!post?.id) return;
        if (!confirm("Are you sure you want to delete this post?")) return;
        setLoading(true);
        try {
            await deleteBlogPost(post.id);
            router.push("/admin/blog");
            router.refresh();
        } catch (error) {
            console.error(error);
            alert("Failed to delete post");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-col gap-6 max-w-4xl mx-auto p-6">
            <div className="flex items-center justify-between">
                <Link
                    href="/admin/blog"
                    className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                >
                    <ChevronLeft className="h-4 w-4" />
                    Back to list
                </Link>
                <div className="flex items-center gap-3">
                    {post?.id && (
                        <button
                            onClick={handleDelete}
                            disabled={loading}
                            className="flex items-center gap-2 rounded-lg border border-destructive/50 px-4 py-2 text-sm font-medium text-destructive transition-all hover:bg-destructive/10"
                        >
                            <Trash2 className="h-4 w-4" />
                            Delete
                        </button>
                    )}
                    <button
                        onClick={handleSave}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-all hover:bg-primary/90"
                    >
                        <Save className="h-4 w-4" />
                        {loading ? "Saving..." : "Save Post"}
                    </button>
                </div>
            </div>

            <form onSubmit={handleSave} className="grid gap-8">
                {/* Main Content Card */}
                <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                    <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
                        <Globe className="h-5 w-5 text-primary" />
                        Post Content
                    </h2>

                    <div className="grid gap-6">
                        <div className="grid gap-2">
                            <label htmlFor="title" className="text-sm font-medium">Title</label>
                            <input
                                id="title"
                                name="title"
                                value={formData.title}
                                onChange={handleChange}
                                required
                                className="rounded-lg border border-border bg-background px-4 py-2 text-base outline-none focus:ring-2 focus:ring-primary/20"
                                placeholder="The Future of AI in Higher Education"
                            />
                        </div>

                        <div className="grid gap-2">
                            <label htmlFor="slug" className="text-sm font-medium">Slug</label>
                            <input
                                id="slug"
                                name="slug"
                                value={formData.slug}
                                onChange={handleChange}
                                required
                                className="rounded-lg border border-border bg-background px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                                placeholder="future-ai-higher-education"
                            />
                        </div>

                        <div className="grid gap-2">
                            <label htmlFor="excerpt" className="text-sm font-medium">Excerpt (Short Summary)</label>
                            <textarea
                                id="excerpt"
                                name="excerpt"
                                value={formData.excerpt}
                                onChange={handleChange}
                                rows={3}
                                className="rounded-lg border border-border bg-background px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                                placeholder="Briefly describe what this post is about..."
                            />
                        </div>

                        <div className="grid gap-2">
                            <label htmlFor="content" className="text-sm font-medium">Content (Text/Markdown)</label>
                            <textarea
                                id="content"
                                name="content"
                                value={formData.content}
                                onChange={handleChange}
                                required
                                rows={12}
                                className="rounded-lg border border-border bg-background px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/20 font-mono"
                                placeholder="Write your post content here..."
                            />
                        </div>

                        <div className="flex items-center gap-3 py-2">
                            <input
                                type="checkbox"
                                id="published"
                                name="published"
                                checked={formData.published}
                                onChange={(e) => setFormData(prev => ({ ...prev, published: e.target.checked }))}
                                className="h-4 w-4 rounded border-border bg-background text-primary focus:ring-primary/20"
                            />
                            <label htmlFor="published" className="text-sm font-medium select-none">
                                Publish this post immediately
                            </label>
                        </div>
                    </div>
                </div>

                {/* SEO Metadata Card */}
                <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                    <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
                        <Archive className="h-5 w-5 text-muted-foreground" />
                        SEO Metadata
                    </h2>

                    <div className="grid gap-6">
                        <div className="grid gap-2">
                            <label htmlFor="seoTitle" className="text-sm font-medium">SEO Title (Optional)</label>
                            <input
                                id="seoTitle"
                                name="seoTitle"
                                value={formData.seoTitle}
                                onChange={handleChange}
                                className="rounded-lg border border-border bg-background px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                                placeholder="Leave blank to use main title"
                            />
                        </div>

                        <div className="grid gap-2">
                            <label htmlFor="seoDescription" className="text-sm font-medium">SEO Description (Optional)</label>
                            <textarea
                                id="seoDescription"
                                name="seoDescription"
                                value={formData.seoDescription}
                                onChange={handleChange}
                                rows={2}
                                className="rounded-lg border border-border bg-background px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                                placeholder="Recommended: Under 160 characters"
                            />
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
}
