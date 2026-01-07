"use client";

import { useState } from "react";
import {
  Eye,
  Type,
  Brain,
  Contrast,
  Volume2,
  Mic,
  Loader2,
  Check,
  User,
  Bell,
  Shield,
  Accessibility,
  Pencil,
  Mail,
  GraduationCap,
  MapPin,
} from "lucide-react";

interface AccessibilitySettings {
  dyslexiaFontEnabled: boolean;
  simplifiedLanguageEnabled: boolean;
  reducedCognitiveLoadEnabled: boolean;
  highContrastEnabled: boolean;
  textToSpeechEnabled: boolean;
  speechToTextEnabled: boolean;
}

interface ProfileData {
  displayName: string;
  email: string;
  primarySubject: string | null;
  educationalStage: string | null;
  academicYear: string | null;
  townCity: string | null;
  region: string | null;
  learningStyle: string | null;
  learningGoals: string | null;
  challengingTopics: string | null;
}

interface SettingsClientProps {
  initialSettings: AccessibilitySettings;
  initialProfile: ProfileData;
}

const ACCESSIBILITY_TOGGLES = [
  {
    key: "dyslexiaFontEnabled" as const,
    label: "Dyslexia-friendly font",
    description: "Use OpenDyslexic font for improved readability",
    icon: Type,
  },
  {
    key: "simplifiedLanguageEnabled" as const,
    label: "Simplified language mode",
    description: "AI responses will use simpler, shorter sentences",
    icon: Brain,
  },
  {
    key: "reducedCognitiveLoadEnabled" as const,
    label: "Reduced cognitive load",
    description: "Less clutter, larger spacing, fewer simultaneous actions",
    icon: Eye,
  },
  {
    key: "highContrastEnabled" as const,
    label: "High contrast mode",
    description: "Increased contrast for better visibility",
    icon: Contrast,
  },
  {
    key: "textToSpeechEnabled" as const,
    label: "Text-to-speech",
    description: "Enable audio playback of AI responses",
    icon: Volume2,
  },
  {
    key: "speechToTextEnabled" as const,
    label: "Speech-to-text",
    description: "Enable voice input for chat messages",
    icon: Mic,
  },
];

const SETTINGS_SECTIONS = [
  { id: "account", label: "Account", icon: User },
  { id: "accessibility", label: "Accessibility & ASN/SEND", icon: Accessibility },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "privacy", label: "Privacy & Data", icon: Shield },
];

export function SettingsClient({ initialSettings, initialProfile }: SettingsClientProps) {
  const [activeSection, setActiveSection] = useState("account");
  const [settings, setSettings] = useState<AccessibilitySettings>(initialSettings);
  const [profile, setProfile] = useState<ProfileData>(initialProfile);
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [tempValue, setTempValue] = useState<string>("");

  const startEditing = (field: string, currentValue: string | null) => {
    setEditingField(field);
    setTempValue(currentValue || "");
  };

  const cancelEditing = () => {
    setEditingField(null);
    setTempValue("");
  };

  const saveProfileField = async (field: keyof ProfileData) => {
    setSaving(field);
    
    try {
      const response = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: tempValue }),
      });

      if (response.ok) {
        setProfile((prev) => ({ ...prev, [field]: tempValue }));
        setSaved(field);
        setTimeout(() => setSaved(null), 2000);
      }
    } catch (error) {
      console.error("Failed to save profile:", error);
    } finally {
      setSaving(null);
      setEditingField(null);
      setTempValue("");
    }
  };

  const handleToggle = async (key: keyof AccessibilitySettings) => {
    const newValue = !settings[key];
    setSettings((prev) => ({ ...prev, [key]: newValue }));
    setSaving(key);

    try {
      const response = await fetch("/api/settings/accessibility", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: newValue }),
      });

      if (response.ok) {
        setSaved(key);
        setTimeout(() => setSaved(null), 2000);
        
        // Apply visual changes immediately
        if (key === "dyslexiaFontEnabled") {
          document.documentElement.classList.toggle("dyslexia-font", newValue);
        }
        if (key === "highContrastEnabled") {
          document.documentElement.classList.toggle("high-contrast", newValue);
        }
        if (key === "reducedCognitiveLoadEnabled") {
          document.documentElement.classList.toggle("reduced-cognitive-load", newValue);
        }
      }
    } catch (error) {
      console.error("Failed to save setting:", error);
      // Revert on error
      setSettings((prev) => ({ ...prev, [key]: !newValue }));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="mt-6 sm:mt-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
        {/* Sidebar navigation */}
        <nav className="shrink-0 lg:w-56">
          <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            {SETTINGS_SECTIONS.map((section) => (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => setActiveSection(section.id)}
                  className={`flex w-full items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm transition ${
                    activeSection === section.id
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <section.icon className="h-4 w-4 shrink-0" />
                  {section.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* Content area */}
        <div className="min-w-0 flex-1">
          {activeSection === "accessibility" && (
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-lg font-semibold text-foreground">
                Accessibility & Support Needs (ASN/SEND)
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Customise your experience to match your learning needs.
              </p>

              <div className="mt-6 space-y-4">
                {ACCESSIBILITY_TOGGLES.map((toggle) => (
                  <div
                    key={toggle.key}
                    className="flex items-start justify-between gap-4 rounded-lg border border-border p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <toggle.icon className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">{toggle.label}</p>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {toggle.description}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggle(toggle.key)}
                      disabled={saving === toggle.key}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                        settings[toggle.key] ? "bg-primary" : "bg-muted"
                      }`}
                    >
                      <span
                        className={`absolute left-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm transition-transform ${
                          settings[toggle.key] ? "translate-x-5" : "translate-x-0"
                        }`}
                      >
                        {saving === toggle.key && (
                          <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                        )}
                        {saved === toggle.key && (
                          <Check className="h-3 w-3 text-primary" />
                        )}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === "account" && (
            <div className="space-y-6">
              {/* Profile section */}
              <div className="rounded-2xl border border-border bg-card p-6">
                <h2 className="text-lg font-semibold text-foreground">Your Profile</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Manage how you appear to the AI and personalise your experience.
                </p>

                <div className="mt-6 space-y-4">
                  {/* Display Name */}
                  <div className="rounded-lg border border-border p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                          <User className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-muted-foreground">Display Name</p>
                          {editingField === "displayName" ? (
                            <div className="mt-1 flex items-center gap-2">
                              <input
                                type="text"
                                value={tempValue}
                                onChange={(e) => setTempValue(e.target.value)}
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                                placeholder="Enter your name"
                                autoFocus
                              />
                              <button
                                onClick={() => saveProfileField("displayName")}
                                disabled={saving === "displayName"}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
                              >
                                {saving === "displayName" ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Check className="h-4 w-4" />
                                )}
                              </button>
                              <button
                                onClick={cancelEditing}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <p className="mt-0.5 text-foreground">
                              {profile.displayName || "Not set"}
                              {saved === "displayName" && (
                                <span className="ml-2 text-sm text-green-500">Saved!</span>
                              )}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-muted-foreground">
                            This is how the AI will address you in conversations.
                          </p>
                        </div>
                      </div>
                      {editingField !== "displayName" && (
                        <button
                          onClick={() => startEditing("displayName", profile.displayName)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Email (read-only) */}
                  <div className="rounded-lg border border-border p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <Mail className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Email Address</p>
                        <p className="mt-0.5 text-foreground">{profile.email}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Academic Profile section */}
              <div className="rounded-2xl border border-border bg-card p-6">
                <h2 className="text-lg font-semibold text-foreground">Academic Profile</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Update your learning context to get more relevant suggestions.
                </p>

                <div className="mt-6 space-y-4">
                  {/* Primary Subject */}
                  <div className="rounded-lg border border-border p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                          <GraduationCap className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-muted-foreground">Primary Subject</p>
                          {editingField === "primarySubject" ? (
                            <div className="mt-1 flex items-center gap-2">
                              <input
                                type="text"
                                value={tempValue}
                                onChange={(e) => setTempValue(e.target.value)}
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                                placeholder="e.g. GCSE English Literature"
                                autoFocus
                              />
                              <button
                                onClick={() => saveProfileField("primarySubject")}
                                disabled={saving === "primarySubject"}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
                              >
                                {saving === "primarySubject" ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Check className="h-4 w-4" />
                                )}
                              </button>
                              <button
                                onClick={cancelEditing}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <p className="mt-0.5 text-foreground">
                              {profile.primarySubject || "Not set"}
                              {saved === "primarySubject" && (
                                <span className="ml-2 text-sm text-green-500">Saved!</span>
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                      {editingField !== "primarySubject" && (
                        <button
                          onClick={() => startEditing("primarySubject", profile.primarySubject)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Educational Stage & Year */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-border p-4">
                      <p className="text-sm font-medium text-muted-foreground">Educational Stage</p>
                      <p className="mt-0.5 text-foreground">{profile.educationalStage || "Not set"}</p>
                    </div>
                    <div className="rounded-lg border border-border p-4">
                      <p className="text-sm font-medium text-muted-foreground">Academic Year</p>
                      <p className="mt-0.5 text-foreground">{profile.academicYear || "Not set"}</p>
                    </div>
                  </div>

                  {/* Location */}
                  <div className="rounded-lg border border-border p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <MapPin className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Location</p>
                        <p className="mt-0.5 text-foreground">
                          {profile.townCity && profile.region
                            ? `${profile.townCity}, ${profile.region}`
                            : profile.townCity || profile.region || "Not set"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Learning Goals */}
                  <div className="rounded-lg border border-border p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-muted-foreground">Learning Goals</p>
                        {editingField === "learningGoals" ? (
                          <div className="mt-1 flex flex-col gap-2">
                            <textarea
                              value={tempValue}
                              onChange={(e) => setTempValue(e.target.value)}
                              className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                              placeholder="What do you want to achieve?"
                              rows={3}
                              autoFocus
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() => saveProfileField("learningGoals")}
                                disabled={saving === "learningGoals"}
                                className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground hover:bg-primary/90"
                              >
                                {saving === "learningGoals" ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Check className="h-4 w-4" />
                                )}
                                Save
                              </button>
                              <button
                                onClick={cancelEditing}
                                className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-muted"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-0.5 text-foreground">
                            {profile.learningGoals || "Not set"}
                            {saved === "learningGoals" && (
                              <span className="ml-2 text-sm text-green-500">Saved!</span>
                            )}
                          </p>
                        )}
                      </div>
                      {editingField !== "learningGoals" && (
                        <button
                          onClick={() => startEditing("learningGoals", profile.learningGoals)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Challenging Topics */}
                  <div className="rounded-lg border border-border p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-muted-foreground">Challenging Topics</p>
                        {editingField === "challengingTopics" ? (
                          <div className="mt-1 flex flex-col gap-2">
                            <textarea
                              value={tempValue}
                              onChange={(e) => setTempValue(e.target.value)}
                              className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                              placeholder="What topics do you find difficult?"
                              rows={2}
                              autoFocus
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() => saveProfileField("challengingTopics")}
                                disabled={saving === "challengingTopics"}
                                className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground hover:bg-primary/90"
                              >
                                {saving === "challengingTopics" ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Check className="h-4 w-4" />
                                )}
                                Save
                              </button>
                              <button
                                onClick={cancelEditing}
                                className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-muted"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-0.5 text-foreground">
                            {profile.challengingTopics || "Not set"}
                            {saved === "challengingTopics" && (
                              <span className="ml-2 text-sm text-green-500">Saved!</span>
                            )}
                          </p>
                        )}
                      </div>
                      {editingField !== "challengingTopics" && (
                        <button
                          onClick={() => startEditing("challengingTopics", profile.challengingTopics)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSection === "notifications" && (
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-lg font-semibold text-foreground">Notification Preferences</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Control how and when you receive notifications.
              </p>
              <div className="mt-6 flex min-h-[200px] items-center justify-center rounded-xl border border-dashed border-border">
                <p className="text-sm text-muted-foreground">Notification settings coming soon</p>
              </div>
            </div>
          )}

          {activeSection === "privacy" && (
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-lg font-semibold text-foreground">Privacy & Data</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Manage your data and privacy preferences.
              </p>
              <div className="mt-6 flex min-h-[200px] items-center justify-center rounded-xl border border-dashed border-border">
                <p className="text-sm text-muted-foreground">Privacy settings coming soon</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
