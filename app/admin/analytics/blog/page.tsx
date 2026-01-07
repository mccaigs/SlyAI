import { prisma } from "@/lib/prisma";
import { format, subDays } from "date-fns";
import {
    Eye,
    TrendingUp,
    FileText,
    MousePointer2,
    AlertTriangle
} from "lucide-react";

export default async function BlogAnalyticsPage() {
    try {
        const now = new Date();
        const thirtyDaysAgo = subDays(now, 30);

        // Check if GA is configured (requested by user)
        const gaConfigured = !!(
            process.env.GOOGLE_ANALYTICS_PROPERTY_ID &&
            process.env.GOOGLE_ANALYTICS_CLIENT_EMAIL &&
            process.env.GOOGLE_ANALYTICS_PRIVATE_KEY
        );

        // Total views - Handle empty DB safely
        const totalViewsResult = await prisma.blogPost.aggregate({
            _sum: { viewCount: true },
        }).catch(() => null);

        const totalViews = totalViewsResult?._sum?.viewCount || 0;

        // Top performing posts - Handle empty DB safely
        const topPosts = await prisma.blogPost.findMany({
            orderBy: { viewCount: "desc" },
            take: 5,
            select: {
                id: true,
                title: true,
                slug: true,
                viewCount: true,
                publishedAt: true,
            }
        }).catch(() => []);

        // Views over time (last 30 days) - Handle empty DB safely
        const viewsOverTime = await prisma.blogPostView.findMany({
            where: {
                viewedAt: {
                    gte: thirtyDaysAgo,
                },
            },
            select: {
                viewedAt: true,
            },
        }).catch(() => []);

        // Group views by day - Always 30 days
        const dailyViews: Record<string, number> = {};
        for (let i = 0; i < 30; i++) {
            const day = format(subDays(now, i), "MMM d");
            dailyViews[day] = 0;
        }

        if (Array.isArray(viewsOverTime)) {
            viewsOverTime.forEach((view) => {
                const day = format(view.viewedAt, "MMM d");
                if (dailyViews[day] !== undefined) {
                    dailyViews[day]++;
                }
            });
        }

        // Convert to array and reverse for chronological order
        const chartData = Object.entries(dailyViews)
            .map(([date, views]) => ({ date, views }))
            .reverse();

        const maxDailyViews = Math.max(...chartData.map(d => d.views), 1);

        return (
            <div className="p-6">
                <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-foreground">Blog Performance</h1>
                        <p className="text-sm text-muted-foreground">
                            Analyze reader engagement and traffic trends for your articles.
                        </p>
                    </div>
                    {!gaConfigured && (
                        <div className="flex items-center gap-2 rounded-full border border-yellow-500/20 bg-yellow-500/10 px-3 py-1 text-xs font-medium text-yellow-500">
                            <AlertTriangle className="h-3 w-3" />
                            GA Not Configured
                        </div>
                    )}
                </div>

                {/* Stats Overview */}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                        <div className="flex items-center gap-3 text-muted-foreground mb-2">
                            <Eye className="h-4 w-4" />
                            <span className="text-sm font-medium">Total Page Views</span>
                        </div>
                        <div className="text-3xl font-bold">{totalViews.toLocaleString()}</div>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                        <div className="flex items-center gap-3 text-muted-foreground mb-2">
                            <TrendingUp className="h-4 w-4" />
                            <span className="text-sm font-medium">Avg. Views per Post</span>
                        </div>
                        <div className="text-3xl font-bold">
                            {topPosts.length > 0 ? Math.round(totalViews / topPosts.length) : 0}
                        </div>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                        <div className="flex items-center gap-3 text-muted-foreground mb-2">
                            <FileText className="h-4 w-4" />
                            <span className="text-sm font-medium">Tracked Posts</span>
                        </div>
                        <div className="text-3xl font-bold">{topPosts.length}</div>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                        <div className="flex items-center gap-3 text-muted-foreground mb-2">
                            <MousePointer2 className="h-4 w-4" />
                            <span className="text-sm font-medium">Last 30 Days</span>
                        </div>
                        <div className="text-3xl font-bold">{(viewsOverTime?.length || 0).toLocaleString()}</div>
                    </div>
                </div>

                <div className="mt-8 grid gap-8 lg:grid-cols-3">
                    {/* Trend Chart */}
                    <div className="lg:col-span-2 rounded-xl border border-border bg-card p-6 shadow-sm">
                        <h2 className="text-lg font-semibold mb-6">Traffic Trend (Last 30 Days)</h2>
                        <div className="h-[300px] flex items-end gap-1 sm:gap-2">
                            {chartData.map((day) => (
                                <div key={day.date} className="group relative flex flex-1 flex-col items-center">
                                    <div
                                        className="w-full bg-primary/20 rounded-t-sm transition-all hover:bg-primary/40"
                                        style={{ height: `${(day.views / maxDailyViews) * 100}%` }}
                                    />
                                    <div className="mt-2 text-[10px] text-muted-foreground rotate-45 origin-left hidden sm:block">
                                        {day.date}
                                    </div>
                                    {/* Tooltip */}
                                    <div className="absolute bottom-full mb-2 hidden group-hover:block z-10 w-20 text-center rounded bg-popover px-2 py-1 text-[10px] border border-border shadow-lg">
                                        {day.views} views
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Top Posts */}
                    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                        <h2 className="text-lg font-semibold mb-6">Top Performing Posts</h2>
                        <div className="space-y-6">
                            {(topPosts || []).map((post, index) => (
                                <div key={post.id} className="flex items-center gap-4">
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-bold text-muted-foreground">
                                        {index + 1}
                                    </div>
                                    <div className="flex-1 overflow-hidden">
                                        <p className="truncate text-sm font-medium text-foreground">{post.title}</p>
                                        <p className="text-xs text-muted-foreground">{post.viewCount} views</p>
                                    </div>
                                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                                        <div
                                            className="h-full bg-primary"
                                            style={{ width: `${(post.viewCount / (topPosts[0]?.viewCount || 1)) * 100}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                            {(!topPosts || topPosts.length === 0) && (
                                <p className="text-sm text-muted-foreground text-center py-4">No data available yet.</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    } catch (error) {
        console.error("Critical Blog Analytics Error:", error);
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] p-6 text-center">
                <AlertTriangle className="h-12 w-12 text-destructive mb-4" />
                <h2 className="text-xl font-bold text-foreground">Analytics Temporarily Unavailable</h2>
                <p className="text-muted-foreground max-w-md mt-2">
                    We encountered an error while trying to load the blog performance data.
                    This could be due to a temporary database issue or missing configuration.
                </p>
            </div>
        );
    }
}
