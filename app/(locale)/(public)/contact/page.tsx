import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Contact Us | StudentlyAI',
  description: 'Contact StudentlyAI - McCaigs Group Ltd',
};

export default function ContactPage() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <article className="prose prose-slate dark:prose-invert max-w-none">
        <h1>Contact Us</h1>
        <p>We&apos;re here to help! Get in touch with our team.</p>

        <h2>General Support</h2>
        <p>For general support questions:</p>
        <p>📧 info@mccaigs.ai</p>

        <h2>Privacy & Data Requests</h2>
        <p>For privacy concerns or GDPR requests:</p>
        <p>📧 info@mccaigs.ai</p>
        <p>You can also manage your data directly from your account settings:</p>
        <ul>
          <li><Link href="/dashboard" className="text-orange-600 hover:underline">Export Your Data</Link></li>
          <li><Link href="/dashboard" className="text-orange-600 hover:underline">Delete Your Account</Link></li>
        </ul>

        <h2>Billing & Subscriptions</h2>
        <p>For billing questions or subscription issues:</p>
        <p>📧 info@mccaigs.ai</p>
        <p>Payments are processed securely by Stripe Europe.</p>

        <h2>Company Information</h2>
        <ul>
          <li><strong>McCaigs Group Ltd</strong></li>
          <li>93 George Street</li>
          <li>Edinburgh</li>
          <li>EH2 3ES</li>
          <li>United Kingdom</li>
        </ul>

        <h2>Legal Documents</h2>
        <ul>
          <li><Link href="/privacy" className="text-orange-600 hover:underline">Privacy Policy</Link></li>
          <li><Link href="/terms" className="text-orange-600 hover:underline">Terms of Service</Link></li>
          <li><Link href="/cookies" className="text-orange-600 hover:underline">Cookie Policy</Link></li>
        </ul>

        <div className="mt-8 rounded-lg bg-muted p-6">
          <p className="text-sm text-muted-foreground">
            <strong>Note:</strong> For urgent security issues, please email info@mccaigs.ai
          </p>
        </div>
      </article>
    </div>
  );
}
