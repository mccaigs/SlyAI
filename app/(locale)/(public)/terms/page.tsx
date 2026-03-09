import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service | StudentlyAI',
  description: 'Terms of Service for StudentlyAI - McCaigs Group Ltd',
};

export default function TermsPage() {
  return (
    <div className="max-w-[800px] mx-auto px-6 py-8">
      <div>
        <h1 className="text-xl font-semibold text-foreground mb-1 tracking-tight">Terms of Service</h1>
        <p className="text-xs text-muted-foreground mb-6"><strong>Last updated: 7 January 2026</strong></p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">1. About Us</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">StudentlyAI is operated by:</p>
        <ul className="text-sm text-muted-foreground list-none pl-0 mb-3 space-y-0">
          <li><strong>McCaigs Group Ltd</strong></li>
          <li>93 George Street</li>
          <li>Edinburgh</li>
          <li>EH2 3ES</li>
          <li>United Kingdom</li>
          <li>📧 info@mccaigs.ai</li>
        </ul>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">These Terms of Service (&quot;Terms&quot;) govern your use of the StudentlyAI platform (&quot;the Service&quot;).</p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">2. Acceptance of Terms</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">By creating an account or using the Service, you agree to be bound by these Terms. If you do not agree, you must not use the Service.</p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">3. The Service</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">StudentlyAI provides AI-powered tools for learning, research, writing, and productivity. AI responses are generated automatically and may be inaccurate or incomplete.</p>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">You acknowledge that:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>AI outputs are not guaranteed to be correct</li>
          <li>The Service does not replace professional advice</li>
          <li>You are responsible for verifying outputs before relying on them</li>
        </ul>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">4. Accounts &amp; Eligibility</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">You must:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>Be at least 16 years old</li>
          <li>Provide accurate registration information</li>
          <li>Keep your login credentials secure</li>
        </ul>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">You are responsible for all activity under your account.</p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">5. Subscriptions &amp; Payments</h2>
        <h3 className="text-sm font-medium text-foreground mt-4 mb-1">Subscription Model</h3>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>Subscriptions are month-to-month</li>
          <li>No long-term commitment</li>
          <li>You may cancel at any time</li>
        </ul>

        <h3 className="text-sm font-medium text-foreground mt-4 mb-1">Payments</h3>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>Payments are processed by Stripe Europe on behalf of McCaigs Group Ltd</li>
          <li>Pricing and billing cycles are displayed at checkout</li>
          <li>VAT is applied where legally required</li>
        </ul>

        <h3 className="text-sm font-medium text-foreground mt-4 mb-1">Cancellation</h3>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>Cancelling stops future billing</li>
          <li>Access remains until the end of the current billing period</li>
          <li>No refunds for partially used months unless required by law</li>
        </ul>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">6. Acceptable Use</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">You must not:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>Use the Service for unlawful purposes</li>
          <li>Attempt to bypass usage limits or safeguards</li>
          <li>Reverse-engineer or abuse AI systems</li>
          <li>Upload content that is illegal, harmful, or infringing</li>
        </ul>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">We reserve the right to suspend or terminate accounts for misuse.</p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">7. Intellectual Property</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">The StudentlyAI platform, branding, and software are owned by McCaigs Group Ltd</p>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">AI-generated content may be used by you, but:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>We do not guarantee exclusivity</li>
          <li>Similar outputs may be generated for other users</li>
        </ul>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">8. Availability &amp; Changes</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">We may:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>Modify or discontinue features</li>
          <li>Update pricing with reasonable notice</li>
          <li>Temporarily suspend access for maintenance or security</li>
        </ul>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">9. Limitation of Liability</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">To the maximum extent permitted by law:</p>
        <ul className="text-sm text-muted-foreground list-disc pl-5 mb-3 space-y-0.5">
          <li>The Service is provided &quot;as is&quot;</li>
          <li>McCaigs Group Ltd is not liable for indirect or consequential losses</li>
          <li>Total liability is limited to the amount paid by you in the previous 12 months</li>
          <li>Nothing limits liability for death, personal injury, or fraud</li>
        </ul>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">10. Governing Law</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">These Terms are governed by Scots Law. The courts of Scotland have exclusive jurisdiction.</p>

        <h2 className="text-sm font-semibold text-foreground mt-6 mb-2 uppercase tracking-wide">11. Contact</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-2">For questions about these Terms:</p>
        <p className="text-sm text-muted-foreground">📧 info@mccaigs.ai</p>
      </div>
    </div>
  );
}
