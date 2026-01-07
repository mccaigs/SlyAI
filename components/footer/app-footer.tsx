import Link from 'next/link';
import { useTranslations } from 'next-intl';

export function AppFooter() {
  const t = useTranslations('footer');

  return (
    <footer className="border-t bg-muted/40">
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          {/* Legal Links */}
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <Link
              href="/privacy"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Privacy Policy
            </Link>
            <span className="text-muted-foreground/30">•</span>
            <Link
              href="/terms"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Terms of Service
            </Link>
            <span className="text-muted-foreground/30">•</span>
            <Link
              href="/cookies"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Cookie Policy
            </Link>
            <span className="text-muted-foreground/30">•</span>
            <Link
              href="/contact"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Contact
            </Link>
          </div>

          {/* Copyright */}
          <div className="text-sm text-muted-foreground">
            © 2026 McCaigs Group Ltd. All rights reserved.
          </div>
        </div>

        {/* Company Info */}
        <div className="mt-4 text-xs text-muted-foreground">
          <p>McCaigs Group Ltd • 93 George Street • Edinburgh • EH2 3ES • United Kingdom</p>
        </div>
      </div>
    </footer>
  );
}
