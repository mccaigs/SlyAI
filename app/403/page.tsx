import Link from "next/link";
import { ShieldX } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "403 - Forbidden | StudentlyAI",
    description: "You do not have permission to access this page.",
};

export default function ForbiddenPage() {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
            <div className="mx-auto max-w-md text-center">
                <div className="mb-6 flex justify-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
                        <ShieldX className="h-8 w-8 text-destructive" />
                    </div>
                </div>
                <h1 className="mb-2 text-4xl font-bold tracking-tight text-foreground">
                    403
                </h1>
                <h2 className="mb-4 text-xl font-semibold text-foreground">
                    Forbidden
                </h2>
                <p className="mb-8 text-muted-foreground">
                    You do not have permission to access this page. If you believe this is an error, please contact support.
                </p>
                <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
                    <Link
                        href="/"
                        className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                    >
                        Go to Home
                    </Link>
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-6 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                    >
                        Go to Dashboard
                    </Link>
                </div>
            </div>
        </div>
    );
}
