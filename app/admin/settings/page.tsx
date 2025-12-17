export default function AdminSettingsPage() {
    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold">Admin Settings</h1>
                <p className="text-muted-foreground">Configure global admin preferences</p>
            </div>

            <div className="max-w-2xl space-y-6">
                {/* Emergency Kill Switch */}
                <div className="rounded-xl border border-red-500/50 bg-red-500/5 p-6">
                    <h2 className="mb-2 text-lg font-semibold text-red-500">Emergency Controls</h2>
                    <p className="mb-4 text-sm text-muted-foreground">
                        Use these controls only in emergency situations. They will immediately affect all users.
                    </p>
                    <div className="flex gap-4">
                        <button className="rounded-lg border border-red-500 bg-red-500/10 px-4 py-2 text-sm font-medium text-red-500 hover:bg-red-500/20">
                            Kill All AI Providers
                        </button>
                        <button className="rounded-lg border border-yellow-500 bg-yellow-500/10 px-4 py-2 text-sm font-medium text-yellow-500 hover:bg-yellow-500/20">
                            Enable Maintenance Mode
                        </button>
                    </div>
                </div>

                {/* General Settings */}
                <div className="rounded-xl border border-border bg-card p-6">
                    <h2 className="mb-4 text-lg font-semibold">General</h2>
                    <div className="space-y-4">
                        <div>
                            <label className="mb-1 block text-sm font-medium">Default Brand</label>
                            <select className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
                                <option value="studentlyai">StudentlyAI</option>
                                <option value="pupilsai">PupilsAI</option>
                                <option value="teachersai">TeachersAI</option>
                            </select>
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-medium">Admin Notification Email</label>
                            <input
                                type="email"
                                placeholder="admin@example.com"
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                            />
                        </div>
                    </div>
                </div>

                <div className="flex justify-end">
                    <button className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                        Save Settings
                    </button>
                </div>
            </div>
        </div>
    );
}
