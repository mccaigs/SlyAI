import { History } from "lucide-react";

interface ChangelogEntry {
    version: string;
    title: string;
    date: string;
    changes: string[];
}

const CHANGELOG: ChangelogEntry[] = [
    {
        version: "v1.0",
        title: "Initial Launch",
        date: "February 2026",
        changes: [
            "Five AI model tiers: Quick, Smart, Deep, Research, Max",
            "Credit multiplier system across all tiers",
            "Writer, Sheets, and Presentations tools",
            "My Style personalised writing feature",
            "Research, Analyse Data, Create Images, Code, and Think modes",
            "Referral system with anti-cheat protection",
            "Pro (\u00A319), Elite (\u00A329), and Ultimate (\u00A339) plans",
        ],
    },
];

export default function ChangelogPage() {
    return (
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
            <h1 className="flex items-center gap-3 text-4xl font-bold text-foreground sm:text-5xl">
                <History className="h-8 w-8 text-orange-500 sm:h-10 sm:w-10" />
                Changelog
            </h1>
            <p className="mt-3 text-lg text-muted-foreground">
                What&apos;s new in StudentlyAI.
            </p>

            <div className="relative mt-12">
                {/* Timeline line */}
                <div className="absolute left-4 top-0 bottom-0 w-px bg-border sm:left-6" />

                <div className="space-y-12">
                    {CHANGELOG.map((entry) => (
                        <div key={entry.version} className="relative pl-12 sm:pl-16">
                            {/* Timeline dot */}
                            <div className="absolute left-2.5 top-1 h-3 w-3 rounded-full border-2 border-orange-500 bg-background sm:left-4.5" />

                            <div className="rounded-xl border border-border bg-card p-6">
                                <div className="flex flex-wrap items-baseline gap-3">
                                    <span className="rounded-full bg-orange-500/10 px-3 py-1 text-sm font-bold text-orange-600 dark:text-orange-400">
                                        {entry.version}
                                    </span>
                                    <h2 className="text-xl font-bold text-foreground">
                                        {entry.title}
                                    </h2>
                                </div>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {entry.date}
                                </p>
                                <ul className="mt-4 space-y-2">
                                    {entry.changes.map((change, i) => (
                                        <li
                                            key={i}
                                            className="flex items-start gap-2 text-sm text-muted-foreground"
                                        >
                                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                                            {change}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
