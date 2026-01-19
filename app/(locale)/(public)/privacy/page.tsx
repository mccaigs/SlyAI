import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | StudentlyAI',
  description: 'Privacy Policy for StudentlyAI - GDPR Compliant',
};

export default function PrivacyPage() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <article className="prose prose-slate dark:prose-invert max-w-none">
        <h1>🔐 PRIVACY POLICY (GDPR Articles 13 & 14)</h1>
        <p><strong>Last updated: 7 January 2026</strong></p>

        <h2>1. Data Controller</h2>
        <ul>
          <li><strong>McCaigs Group Ltd</strong></li>
          <li>93 George Street</li>
          <li>Edinburgh</li>
          <li>EH2 3ES</li>
          <li>United Kingdom</li>
          <li>📧 info@mccaigs.ai</li>
        </ul>
        <p>We are the data controller for personal data processed via StudentlyAI.</p>

        <h2>2. Personal Data We Collect</h2>
        <h3>Data You Provide</h3>
        <ul>
          <li>Name and email address</li>
          <li>Account credentials</li>
          <li>Subscription and billing details (processed by Stripe)</li>
          <li>Content you submit (chats, notes, files)</li>
        </ul>

        <h3>Automatically Collected Data</h3>
        <ul>
          <li>IP address</li>
          <li>Device and browser information</li>
          <li>Usage and interaction logs</li>
          <li>Request identifiers and error logs</li>
        </ul>

        <h2>3. Legal Basis for Processing</h2>
        <p>We process personal data under:</p>
        <ul>
          <li><strong>Contract</strong> – to provide the Service</li>
          <li><strong>Legitimate interests</strong> – platform security, improvement</li>
          <li><strong>Legal obligation</strong> – accounting and compliance</li>
          <li><strong>Consent</strong> – cookies and optional communications</li>
        </ul>

        <h2>4. How We Use Your Data</h2>
        <p>Your data is used to:</p>
        <ul>
          <li>Provide and operate the Service</li>
          <li>Process payments and subscriptions</li>
          <li>Enforce plan limits and prevent abuse</li>
          <li>Improve system performance and reliability</li>
          <li>Meet legal and regulatory obligations</li>
        </ul>

        <h2>5. AI Processing</h2>
        <p>Content you submit may be processed by third-party AI providers solely to deliver the Service. We do not sell your data or use it for advertising.</p>

        <h2>6. Data Sharing</h2>
        <p>We may share data with:</p>
        <ul>
          <li>Stripe Europe (payments)</li>
          <li>Cloud infrastructure and AI providers (service delivery)</li>
          <li>Legal authorities where required by law</li>
        </ul>
        <p>All processors are subject to appropriate safeguards.</p>

        <h2>7. Data Retention</h2>
        <p>We retain data only as long as necessary:</p>
        <ul>
          <li>Account data: until deletion</li>
          <li>Billing records: as required by law</li>
          <li>Logs and metrics: limited retention for security and reliability</li>
        </ul>

        <h2>8. Your GDPR Rights</h2>
        <p>You have the right to:</p>
        <ul>
          <li><strong>Access</strong> your data</li>
          <li><strong>Correct</strong> inaccurate data</li>
          <li><strong>Request deletion</strong> (&quot;right to be forgotten&quot;)</li>
          <li><strong>Export</strong> your data</li>
          <li><strong>Object to</strong> or restrict processing</li>
        </ul>
        <p>Requests can be made via your account or by emailing info@mccaigs.ai</p>

        <h2>9. Security</h2>
        <p>We use:</p>
        <ul>
          <li>Encryption at rest and in transit</li>
          <li>Access controls</li>
          <li>Audit logging</li>
          <li>Incident response procedures</li>
        </ul>
        <p>No system is 100% secure, but we take appropriate technical and organisational measures.</p>

        <h2>10. International Transfers</h2>
        <p>Where data is processed outside the UK/EU, appropriate safeguards are in place.</p>

        <h2>11. Governing Law</h2>
        <p>This Privacy Policy is governed by Scots Law.</p>
      </article>
    </div>
  );
}
