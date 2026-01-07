import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cookie Policy | StudentlyAI',
  description: 'Cookie Policy for StudentlyAI',
};

export default function CookiesPage() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <article className="prose prose-slate dark:prose-invert max-w-none">
        <h1>🍪 COOKIE POLICY</h1>
        <p><strong>Last updated: 7 January 2026</strong></p>

        <h2>1. What Are Cookies?</h2>
        <p>Cookies are small text files stored on your device when you use our website.</p>

        <h2>2. Cookies We Use</h2>
        <h3>Essential Cookies</h3>
        <p>Required for:</p>
        <ul>
          <li>Authentication</li>
          <li>Security</li>
          <li>Core functionality</li>
        </ul>
        <p>These cannot be disabled.</p>

        <h3>Analytics & Performance Cookies</h3>
        <p>Used to:</p>
        <ul>
          <li>Measure usage</li>
          <li>Improve reliability and performance</li>
        </ul>
        <p>These require your consent.</p>

        <h2>3. Managing Cookies</h2>
        <p>You can:</p>
        <ul>
          <li>Accept or reject non-essential cookies</li>
          <li>Change preferences at any time via your browser or cookie banner</li>
        </ul>

        <h2>4. Third-Party Cookies</h2>
        <p>Some cookies may be set by trusted third-party services such as analytics or payment providers.</p>

        <h2>5. Contact</h2>
        <p>Questions about cookies?</p>
        <p>📧 info@mccaigs.ai</p>
      </article>
    </div>
  );
}
