"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
    BookOpen,
    Coins,
    Layers,
    Wrench,
    Shield,
    HelpCircle,
    Loader2,
    Search,
    BarChart3,
    ImageIcon,
    Code,
    Brain,
} from "lucide-react";

/** Map multiplier -> tier display metadata */
const TIER_DISPLAY: Record<number, { label: string; color: string }> = {
    1:  { label: "\u26A1 Quick",     color: "text-yellow-500" },
    2:  { label: "\uD83D\uDFE2 Smart",    color: "text-green-500" },
    4:  { label: "\uD83D\uDD35 Deep",     color: "text-blue-500" },
    8:  { label: "\uD83D\uDFE3 Research", color: "text-purple-500" },
    15: { label: "\uD83D\uDD34 Max",      color: "text-red-500" },
};

function getTierLabel(multiplier: number) {
    return TIER_DISPLAY[multiplier]?.label ?? `${multiplier}x`;
}

function formatModelName(modelId: string): string {
    const raw = modelId.includes("/") ? modelId.split("/").slice(1).join("/") : modelId;
    return raw
        .replace(/-/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function DocsPage() {
    const modelTiers = useQuery(api.adminModels.getPublicModelTiers, {});

    return (
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
            <h1 className="text-4xl font-bold text-foreground sm:text-5xl">
                Documentation
            </h1>
            <p className="mt-3 text-lg text-muted-foreground">
                Everything you need to know about StudentlyAI.
            </p>

            <nav className="mt-8 rounded-xl border border-border bg-card p-4">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    On this page
                </h2>
                <ul className="mt-3 space-y-2 text-sm">
                    {[
                        { href: "#getting-started", icon: BookOpen, label: "Getting Started" },
                        { href: "#credits", icon: Coins, label: "How Credits Work" },
                        { href: "#tiers", icon: Layers, label: "Model Tiers & Multipliers" },
                        { href: "#tools", icon: Wrench, label: "Tools Explained" },
                        { href: "#privacy", icon: Shield, label: "Data Privacy & GDPR" },
                        { href: "#faq", icon: HelpCircle, label: "FAQ" },
                    ].map(({ href, icon: Icon, label }) => (
                        <li key={href}>
                            <a
                                href={href}
                                className="flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
                            >
                                <Icon className="h-4 w-4" />
                                {label}
                            </a>
                        </li>
                    ))}
                </ul>
            </nav>

            {/* Getting Started */}
            <section id="getting-started" className="mt-16">
                <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
                    <BookOpen className="h-6 w-6 text-orange-500" />
                    Getting Started
                </h2>
                <div className="mt-4 space-y-4 text-muted-foreground">
                    <p>
                        Welcome to StudentlyAI — your personal AI-powered academic assistant.
                        After signing up and choosing a plan, you can immediately start chatting
                        with AI models tailored for academic work.
                    </p>
                    <ol className="ml-4 list-decimal space-y-2">
                        <li>
                            <strong className="text-foreground">Create an account</strong> — sign up at{" "}
                            <a href="/register" className="text-orange-500 underline hover:text-orange-400">
                                /register
                            </a>
                        </li>
                        <li>
                            <strong className="text-foreground">Choose your plan</strong> — Pro, Elite, or Ultimate.
                            Each plan comes with monthly credits.
                        </li>
                        <li>
                            <strong className="text-foreground">Start chatting</strong> — use the chat interface
                            to ask questions, write essays, analyse data, and more.
                        </li>
                        <li>
                            <strong className="text-foreground">Select your tier</strong> — choose a model tier
                            based on the complexity of your task. Higher tiers use more credits
                            but provide better results.
                        </li>
                    </ol>
                </div>
            </section>

            {/* How Credits Work */}
            <section id="credits" className="mt-16">
                <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
                    <Coins className="h-6 w-6 text-orange-500" />
                    How Credits Work
                </h2>
                <div className="mt-4 space-y-4 text-muted-foreground">
                    <p>
                        Every plan includes a monthly credit allocation. Each message you
                        send consumes credits based on the model tier you select.
                    </p>
                    <div className="rounded-xl border border-border bg-card p-4">
                        <h3 className="font-semibold text-foreground">Credit Multipliers</h3>
                        <p className="mt-2 text-sm">
                            The credit cost of a message is determined by the tier&apos;s
                            multiplier. A message on the <strong>Quick</strong> tier (1x)
                            costs one credit, while the same message on the <strong>Max</strong> tier
                            (15x) costs fifteen credits.
                        </p>
                        <p className="mt-2 text-sm">
                            Choose lower tiers for simple questions and save higher tiers
                            for complex essays, research, and analysis.
                        </p>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-4">
                        <h3 className="font-semibold text-foreground">Monthly Allocation</h3>
                        <ul className="mt-2 space-y-1 text-sm">
                            <li><strong>Pro</strong> — 800 credits/month</li>
                            <li><strong>Elite</strong> — 2,000 credits/month</li>
                            <li><strong>Ultimate</strong> — 5,000 credits/month</li>
                        </ul>
                        <p className="mt-2 text-sm">
                            Credits reset at the start of each billing cycle. Unused credits
                            do not roll over.
                        </p>
                    </div>
                </div>
            </section>

            {/* Model Tiers & Multipliers — dynamic from Convex */}
            <section id="tiers" className="mt-16">
                <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
                    <Layers className="h-6 w-6 text-orange-500" />
                    Model Tiers &amp; Multipliers
                </h2>
                <p className="mt-4 text-muted-foreground">
                    Models are grouped into tiers by capability. Each tier has a credit
                    multiplier — higher tiers deliver better results but cost more credits
                    per message.
                </p>

                {modelTiers === undefined ? (
                    <div className="mt-6 flex items-center justify-center py-12">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : modelTiers.length === 0 ? (
                    <p className="mt-6 text-muted-foreground">No models are currently available.</p>
                ) : (
                    <div className="mt-6 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-border">
                                    <th className="pb-3 pr-4 font-semibold text-foreground">Model</th>
                                    <th className="pb-3 pr-4 font-semibold text-foreground">Tier</th>
                                    <th className="pb-3 pr-4 font-semibold text-foreground">Multiplier</th>
                                    <th className="pb-3 pr-4 font-semibold text-foreground">Plans</th>
                                    <th className="pb-3 font-semibold text-foreground">Badge</th>
                                </tr>
                            </thead>
                            <tbody>
                                {modelTiers.map((model: { modelId: string; multiplier: number; plans: string[]; badge: string | null }) => (
                                    <tr key={model.modelId} className="border-b border-border/50">
                                        <td className="py-3 pr-4">
                                            <div className="font-medium text-foreground">
                                                {formatModelName(model.modelId)}
                                            </div>
                                            <div className="text-xs text-muted-foreground/60">
                                                {model.modelId}
                                            </div>
                                        </td>
                                        <td className="py-3 pr-4 font-medium">
                                            {getTierLabel(model.multiplier)}
                                        </td>
                                        <td className="py-3 pr-4">
                                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">
                                                {model.multiplier}x
                                            </span>
                                        </td>
                                        <td className="py-3 pr-4">
                                            <div className="flex flex-wrap gap-1">
                                                {model.plans.map((plan: string) => (
                                                    <span
                                                        key={plan}
                                                        className="rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-semibold capitalize text-orange-600 dark:text-orange-400"
                                                    >
                                                        {plan}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="py-3">
                                            {model.badge && (
                                                <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                                                    {model.badge}
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* Tools Explained */}
            <section id="tools" className="mt-16">
                <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
                    <Wrench className="h-6 w-6 text-orange-500" />
                    Tools Explained
                </h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    {[
                        {
                            icon: Search,
                            name: "Research",
                            description:
                                "Deep web search that synthesises sources into structured, cited answers. Perfect for literature reviews and fact-checking.",
                        },
                        {
                            icon: BarChart3,
                            name: "Analyse Data",
                            description:
                                "Upload datasets and get AI-powered analysis with charts, insights, and statistical summaries.",
                        },
                        {
                            icon: ImageIcon,
                            name: "Create Images",
                            description:
                                "Generate diagrams, illustrations, and visual aids for your academic work.",
                        },
                        {
                            icon: Code,
                            name: "Code",
                            description:
                                "Write, debug, and explain code in any programming language. Great for computer science coursework.",
                        },
                        {
                            icon: Brain,
                            name: "Think",
                            description:
                                "Extended reasoning mode that shows step-by-step thinking. Ideal for maths, logic, and complex problem-solving.",
                        },
                    ].map(({ icon: Icon, name, description }) => (
                        <div
                            key={name}
                            className="rounded-xl border border-border bg-card p-4"
                        >
                            <div className="flex items-center gap-2">
                                <Icon className="h-5 w-5 text-orange-500" />
                                <h3 className="font-semibold text-foreground">{name}</h3>
                            </div>
                            <p className="mt-2 text-sm text-muted-foreground">{description}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Data Privacy & GDPR */}
            <section id="privacy" className="mt-16">
                <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
                    <Shield className="h-6 w-6 text-orange-500" />
                    Data Privacy &amp; GDPR
                </h2>
                <div className="mt-4 space-y-4 text-muted-foreground">
                    <p>
                        StudentlyAI is committed to protecting your data in compliance with
                        the UK GDPR and EU GDPR.
                    </p>
                    <ul className="ml-4 list-disc space-y-2 text-sm">
                        <li>
                            <strong className="text-foreground">No training on your data</strong> — your
                            conversations and files are never used to train AI models.
                        </li>
                        <li>
                            <strong className="text-foreground">Explicit consent</strong> — any optional
                            data usage (such as style analysis) requires your explicit opt-in.
                        </li>
                        <li>
                            <strong className="text-foreground">Right to deletion</strong> — you can
                            request deletion of all your data at any time via Settings.
                        </li>
                        <li>
                            <strong className="text-foreground">Data encryption</strong> — all data is
                            encrypted in transit and at rest.
                        </li>
                        <li>
                            <strong className="text-foreground">UK-based</strong> — StudentlyAI is a
                            UK company subject to UK data protection law.
                        </li>
                    </ul>
                    <p className="text-sm">
                        For full details, see our{" "}
                        <a href="/privacy" className="text-orange-500 underline hover:text-orange-400">
                            Privacy Policy
                        </a>
                        .
                    </p>
                </div>
            </section>

            {/* FAQ */}
            <section id="faq" className="mt-16 mb-16">
                <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
                    <HelpCircle className="h-6 w-6 text-orange-500" />
                    FAQ
                </h2>
                <div className="mt-6 space-y-4">
                    {[
                        {
                            q: "What happens when I run out of credits?",
                            a: "You won't be able to send new messages until your credits reset at the start of your next billing cycle. You can also purchase credit top-ups from Settings.",
                        },
                        {
                            q: "Can I change my plan?",
                            a: "Yes. You can upgrade or downgrade your plan at any time from the Settings page. Changes take effect at the start of your next billing cycle.",
                        },
                        {
                            q: "Which tier should I use?",
                            a: "Use Quick for simple questions, Smart for everyday homework, Deep for essays and analysis, Research for long research tasks, and Max for the most challenging problems.",
                        },
                        {
                            q: "Is my data shared with third parties?",
                            a: "Your messages are sent to AI providers (via OpenRouter) for processing. We do not sell or share your data for any other purpose. See our Privacy Policy for details.",
                        },
                        {
                            q: "Can I cancel my subscription?",
                            a: "Yes. Cancel at any time from Settings. You'll retain access until the end of your current billing period.",
                        },
                        {
                            q: "What is My Style?",
                            a: "My Style analyses a sample of your writing to learn your tone, structure, and vocabulary. When enabled, AI responses match your personal writing style.",
                        },
                    ].map(({ q, a }) => (
                        <div key={q} className="rounded-xl border border-border bg-card p-4">
                            <h3 className="font-semibold text-foreground">{q}</h3>
                            <p className="mt-2 text-sm text-muted-foreground">{a}</p>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    );
}
