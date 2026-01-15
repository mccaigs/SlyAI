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
              {t('privacyPolicy')}
            </Link>
            <span className="text-muted-foreground/30">•</span>
            <Link
              href="/terms"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {t('termsOfService')}
            </Link>
            <span className="text-muted-foreground/30">•</span>
            <Link
              href="/cookies"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {t('cookiePolicy')}
            </Link>
            <span className="text-muted-foreground/30">•</span>
            <Link
              href="/contact"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {t('contact')}
            </Link>
          </div>

          {/* Copyright */}
          <div className="text-sm text-muted-foreground">
            {t('copyright')}
          </div>
        </div>

        {/* Company Info */}
        <div className="mt-4 text-xs text-muted-foreground">
          <p>{t('companyInfo')}</p>
        </div>
      </div>
    </footer>
  );
}
