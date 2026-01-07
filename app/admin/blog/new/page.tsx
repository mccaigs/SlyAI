import { BlogEditor } from "../components/blog-editor";

export default function NewBlogPostPage() {
    return (
        <div className="p-6">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-foreground">Create New Blog Post</h1>
                <p className="text-sm text-muted-foreground">
                    Draft a new article for your marketing site.
                </p>
            </div>

            <BlogEditor />
        </div>
    );
}
