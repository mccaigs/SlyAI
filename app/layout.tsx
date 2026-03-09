import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "@/styles/globals.css";

import { Providers } from "@/providers/app-providers";
import { ThemeScript } from "@/components/theme/theme-script";
import { UserBootstrap } from "@/components/auth/UserBootstrap";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "StudentlyAI",
  description: "Modern AI workspace for students",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // 🛡️ Ensure i18n flag is reset for this request branch in dev mode
  if (process.env.NODE_ENV !== "production") {
    const intlState = globalThis as typeof globalThis & { __NEXT_INTL_ACTIVE__?: boolean };
    intlState.__NEXT_INTL_ACTIVE__ = false;
  }

  return (
    <html lang="en" suppressHydrationWarning className="overflow-x-hidden">
      <head>
        <ThemeScript />
      </head>
      <body className={`${inter.variable} w-full min-w-0 overflow-x-hidden font-sans antialiased`}>
        <Providers>
          <UserBootstrap />
          {children}
        </Providers>
      </body>
    </html>
  );
}
