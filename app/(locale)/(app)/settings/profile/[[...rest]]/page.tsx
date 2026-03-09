"use client";

import { UserProfile } from "@clerk/nextjs";

export default function SettingsProfilePage() {
  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8 bg-[#0d1117]">
      <div className="mx-auto w-full max-w-screen-xl">
        <UserProfile
          path="/settings/profile"
          routing="path"
          appearance={{
            variables: {
              colorPrimary: "#f97316",
              colorBackground: "#161b22",
              colorText: "#ede9e0",
              colorTextSecondary: "#939aa3",
              colorInputBackground: "#1c2128",
              colorInputText: "#ede9e0",
              colorDanger: "#ef4444",
              colorSuccess: "#22c55e",
              colorWarning: "#f59e0b",
              colorNeutral: "#939aa3",
              borderRadius: "0.75rem",
              fontFamily: "inherit",
            },
            elements: {
              rootBox: "w-full",
              card: "shadow-none border border-[#2a3140] bg-[#161b22] rounded-xl w-full",
              navbar: "bg-[#0d1117] border-r border-[#2a3140]",
              navbarButton: "text-[#939aa3] hover:text-[#ede9e0]",
              navbarButtonActive: "text-[#f97316]",
              pageScrollBox: "p-0 bg-[#161b22]",
              page: "bg-[#161b22]",
              headerTitle: "text-[#ede9e0]",
              headerSubtitle: "text-[#939aa3]",
              formButtonPrimary:
                "bg-[#f97316] hover:bg-[#fb923c] text-white shadow-none",
              formButtonReset: "text-[#939aa3] hover:text-[#ede9e0]",
              formFieldLabel: "text-[#939aa3]",
              formFieldInput:
                "bg-[#1c2128] border border-[#2a3140] text-[#ede9e0]",
              formFieldInputShowPasswordButton: "text-[#939aa3]",
              profileSectionTitleText: "text-[#ede9e0]",
              profileSectionContent: "border-[#2a3140]",
              profileSectionPrimaryButton:
                "text-[#f97316] hover:text-[#fb923c]",
              accordionTriggerButton: "text-[#939aa3] hover:text-[#ede9e0]",
              accordionContent: "bg-[#161b22]",
              badge: "bg-[#f97316]/10 text-[#f97316] border-[#f97316]/20",
              menuButton: "text-[#939aa3] hover:text-[#ede9e0]",
              menuList: "bg-[#161b22] border border-[#2a3140]",
              menuItem: "text-[#ede9e0] hover:bg-[#1c2128]",
              modalBackdrop: "bg-black/60",
              modalContent: "bg-[#161b22] border border-[#2a3140]",
              footer: "bg-[#161b22] border-t border-[#2a3140]",
              footerAction: "text-[#939aa3]",
              footerActionLink: "text-[#f97316] hover:text-[#fb923c]",
              avatarBox: "border border-[#2a3140]",
              scrollBox: "bg-[#161b22]",
              internal: "bg-[#161b22]",
            },
          }}
        />
      </div>
    </div>
  );
}
