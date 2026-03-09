import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | StudentlyAI',
  description: 'Privacy Policy for StudentlyAI - GDPR Compliant',
};

export default function PrivacyPage() {
  return (
    <div className="max-w-[800px] mx-auto px-6 py-8">
      <div>
        <h1 className="text-xl font-semibold text-foreground mb-1 tracking-tight">🔐 Privacy Policy (GDPR Articles 13 &amp; 14)</h1>
        <p className="text-xs text-muted-foreground mb-6"><strong>Last updated: 7 January 2026</strong></p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">1. Data Controller</h2>
        <ul className="text-sm text-muted-foreground list-none pl-0 mb-3 space-y-0">
          <li><strong>McCaigs Group Ltd</strong></li>
          <li>93 George Street</li>
          <li>Edinburgh</li>
          <li>EH2 3ES</li>
          <li>United Kingdom</li>
          <li>📧 info@mccaigs.ai</li>
        </ul>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">We are the data controller for personal data processed via StudentlyAI.</p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">2. Personal Data We Collect</h2>
        <h3 className="text-sm font-medium text-foreground mt-4 mb-1">Data You Provide</h3>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>Name and email address</li>
          <li>Account credentials</li>
          <li>Subscription and billing details (processed by Stripe)</li>
          <li>Content you submit (chats, notes, files)</li>
        </ul>

        <h3 className="text-sm font-medium text-foreground mt-4 mb-1">Automatically Collected Data</h3>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>IP address</li>
          <li>Device and browser information</li>
          <li>Usage and interaction logs</li>
          <li>Request identifiers and error logs</li>
        </ul>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">3. Legal Basis for Processing</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">We process personal data under:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li><strong>Contract</strong> – to provide the Service</li>
          <li><strong>Legitimate interests</strong> – platform security, improvement</li>
          <li><strong>Legal obligation</strong> – accounting and compliance</li>
          <li><strong>Consent</strong> – cookies and optional communications</li>
        </ul>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">4. How We Use Your Data</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">Your data is used to:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>Provide and operate the Service</li>
          <li>Process payments and subscriptions</li>
          <li>Enforce plan limits and prevent abuse</li>
          <li>Improve system performance and reliability</li>
          <li>Meet legal and regulatory obligations</li>
        </ul>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">5. AI Processing</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">Content you submit may be processed by third-party AI providers solely to deliver the Service. We do not sell your data or use it for advertising.</p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">6. Data Sharing</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">We may share data with:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>Stripe Europe (payments)</li>
          <li>Cloud infrastructure and AI providers (service delivery)</li>
          <li>Legal authorities where required by law</li>
        </ul>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">All processors are subject to appropriate safeguards.</p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">7. Data Retention</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">We retain data only as long as necessary:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>Account data: until deletion</li>
          <li>Billing records: as required by law</li>
          <li>Logs and metrics: limited retention for security and reliability</li>
        </ul>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">8. Your GDPR Rights</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">You have the right to:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li><strong>Access</strong> your data</li>
          <li><strong>Correct</strong> inaccurate data</li>
          <li><strong>Request deletion</strong> (&quot;right to be forgotten&quot;)</li>
          <li><strong>Export</strong> your data</li>
          <li><strong>Object to</strong> or restrict processing</li>
        </ul>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">Requests can be made via your account or by emailing info@mccaigs.ai</p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">9. Security</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">We use:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>Encryption at rest and in transit</li>
          <li>Access controls</li>
          <li>Audit logging</li>
          <li>Incident response procedures</li>
        </ul>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">No system is 100% secure, but we take appropriate technical and organisational measures.</p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">10. International Transfers</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">Where data is processed outside the UK/EU, appropriate safeguards are in place.</p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">11. Governing Law</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">This Privacy Policy is governed by Scots Law.</p>
      </div>
    </div>
  );
}
