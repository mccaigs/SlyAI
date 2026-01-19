import Image from "next/image";
import Link from "next/link";

export function MarketingLogo() {
  return (
    <Link href="/" className="flex items-center gap-2">
      {/* Light theme logo - hidden in dark mode */}
      <Image
        src="/full-studentlyai-logo-light.svg"
        alt="StudentlyAI"
        width={180}
        height={40}
        priority
        className="block dark:hidden"
      />
      {/* Dark theme logo - hidden in light mode */}
      <Image
        src="/full-studentlyai-logo-dark.svg"
        alt="StudentlyAI"
        width={180}
        height={40}
        priority
        className="hidden dark:block"
      />
    </Link>
  );
}
