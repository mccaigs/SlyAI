// app/admin/kill-switches/page.tsx
// Admin page for managing feature flags (kill switches)
"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useState } from "react";

export default function KillSwitchesPage() {
    const featureFlags = useQuery(api.featureFlags.getAllFeatureFlags);
    const setFeatureFlag = useMutation(api.featureFlags.setFeatureFlag);
    const initializeFlags = useMutation(api.featureFlags.initializeFeatureFlags);

    const [isUpdating, setIsUpdating] = useState<string | null>(null);

    const handleToggle = async (key: string, currentValue: boolean) => {
        setIsUpdating(key);
        try {
            await setFeatureFlag({ key, enabled: !currentValue });
        } catch (error) {
            console.error("Failed to update feature flag:", error);
            alert("Failed to update feature flag. Check console for details.");
        } finally {
            setIsUpdating(null);
        }
    };

    const handleInitialize = async () => {
        try {
            await initializeFlags({});
            alert("Feature flags initialized successfully!");
        } catch (error) {
            console.error("Failed to initialize feature flags:", error);
            alert("Failed to initialize feature flags. Check console for details.");
        }
    };

    const flagDisplayNames: Record<string, { name: string; description: string; critical: boolean }> = {
        ai_global_enabled: {
            name: "🛑 Master AI Kill Switch",
            description: "Disables ALL AI features instantly. Use in emergency only.",
            critical: true,
        },
        chat_enabled: {
            name: "💬 Chat Feature",
            description: "Controls access to the AI chat functionality.",
            critical: false,
        },
        agents_enabled: {
            name: "🤖 Agents Feature",
            description: "Controls access to AI agent functionality.",
            critical: false,
        },
    };

    if (!featureFlags) {
        return (
            <div className="p-6">
                <h1 className="text-2xl font-bold mb-4">Kill Switches</h1>
                <p className="text-gray-400">Loading feature flags...</p>
            </div>
        );
    }

    const hasFlags = Object.keys(featureFlags).length > 0;

    return (
        <div className="p-6 max-w-4xl">
            <div className="mb-8">
                <h1 className="text-2xl font-bold mb-2">Kill Switches</h1>
                <p className="text-gray-400">
                    Emergency controls to disable AI features without redeploying.
                    Changes take effect immediately.
                </p>
            </div>

            {!hasFlags && (
                <div className="mb-6 p-4 bg-yellow-900/20 border border-yellow-600 rounded-lg">
                    <p className="text-yellow-400 mb-3">
                        Feature flags have not been initialized. Click below to set up default values.
                    </p>
                    <button
                        onClick={handleInitialize}
                        className="px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded-md font-medium"
                    >
                        Initialize Feature Flags
                    </button>
                </div>
            )}

            <div className="space-y-4">
                {Object.entries(flagDisplayNames).map(([key, display]) => {
                    const flag = featureFlags[key];
                    const isEnabled = flag?.enabled ?? false;
                    const isLoading = isUpdating === key;

                    return (
                        <div
                            key={key}
                            className={`p-4 rounded-lg border ${display.critical
                                    ? "border-red-600 bg-red-900/10"
                                    : "border-gray-700 bg-gray-800/50"
                                }`}
                        >
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-lg font-semibold">{display.name}</h3>
                                    <p className="text-sm text-gray-400">{display.description}</p>
                                    {flag?.updatedAt && (
                                        <p className="text-xs text-gray-500 mt-1">
                                            Last updated: {new Date(flag.updatedAt).toLocaleString()}
                                            {flag.updatedBy && ` by ${flag.updatedBy}`}
                                        </p>
                                    )}
                                </div>
                                <button
                                    onClick={() => handleToggle(key, isEnabled)}
                                    disabled={isLoading}
                                    className={`relative w-14 h-8 rounded-full transition-colors ${isLoading
                                            ? "opacity-50 cursor-not-allowed"
                                            : ""
                                        } ${isEnabled
                                            ? "bg-green-600"
                                            : "bg-red-600"
                                        }`}
                                >
                                    <span
                                        className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow transition-transform ${isEnabled ? "left-7" : "left-1"
                                            }`}
                                    />
                                    <span className="sr-only">
                                        {isEnabled ? "Enabled" : "Disabled"}
                                    </span>
                                </button>
                            </div>
                            <div className="mt-2">
                                <span
                                    className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${isEnabled
                                            ? "bg-green-900/50 text-green-300"
                                            : "bg-red-900/50 text-red-300"
                                        }`}
                                >
                                    {isEnabled ? "✓ ENABLED" : "✗ DISABLED"}
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="mt-8 p-4 bg-gray-800/50 border border-gray-700 rounded-lg">
                <h3 className="font-semibold mb-2">⚠️ Important Notes</h3>
                <ul className="text-sm text-gray-400 space-y-1 list-disc list-inside">
                    <li>Changes take effect immediately for all users</li>
                    <li>The Master Kill Switch overrides all other feature flags</li>
                    <li>Disabled features will return a clear error message to users</li>
                    <li>All toggle changes are logged for audit purposes</li>
                </ul>
            </div>
        </div>
    );
}
