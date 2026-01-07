# Legal Pages Templates for StudentlyAI

**CRITICAL:** These are TEMPLATES ONLY. Must be reviewed by a qualified lawyer before use.

**Status:** 🚨 DRAFT - NOT LEGAL ADVICE - REQUIRES LEGAL REVIEW

---

## Implementation Checklist

- [ ] Review templates with UK/EU lawyer
- [ ] Customize with actual company details
- [ ] Create routes: `/privacy`, `/terms`, `/cookies`, `/contact`
- [ ] Add footer links to all legal pages
- [ ] Add "Last Updated" dates
- [ ] Test GDPR export/delete links
- [ ] Add cookie consent banner (if needed)

---

## 1. Privacy Policy Template

**Route:** `/privacy`  
**File:** `app/(locale)/(public)/privacy/page.tsx`

```markdown
# Privacy Policy

**Last Updated:** [DATE]

## 1. Introduction

Welcome to StudentlyAI ("we," "our," or "us"). We respect your privacy and are committed to protecting your personal data. This privacy policy explains how we collect, use, and safeguard your information when you use our AI-powered study platform.

**Data Controller:**
- Company Name: [YOUR COMPANY NAME]
- Registered Address: [YOUR ADDRESS]
- Company Number: [YOUR COMPANY NUMBER]
- Contact Email: privacy@studentlyai.com
- Data Protection Officer: [NAME/EMAIL if applicable]

## 2. Information We Collect

### 2.1 Information You Provide
- **Account Information:** Email address, password (encrypted), name
- **Profile Information:** Study preferences, education level, learning goals
- **Content:** Notes, chat messages, uploaded documents, writing samples
- **Payment Information:** Processed by Stripe (we do not store card details)

### 2.2 Information We Collect Automatically
- **Usage Data:** Pages visited, features used, time spent
- **Device Information:** Browser type, operating system, IP address
- **Cookies:** Session cookies, preference cookies (see Cookie Policy)

### 2.3 AI-Generated Data
- **AI Interactions:** Your questions and AI responses
- **Usage Metrics:** Token usage, model preferences, response quality ratings

## 3. Legal Basis for Processing (GDPR)

We process your personal data under the following legal bases:

- **Contract Performance:** To provide our services (Art. 6(1)(b) GDPR)
- **Consent:** For marketing communications (Art. 6(1)(a) GDPR)
- **Legitimate Interests:** To improve our services, prevent fraud (Art. 6(1)(f) GDPR)
- **Legal Obligation:** To comply with tax and accounting laws (Art. 6(1)(c) GDPR)

## 4. How We Use Your Information

We use your information to:

- Provide and improve our AI study assistance services
- Process payments and manage subscriptions
- Personalize your learning experience
- Send service updates and educational content (with consent)
- Analyze usage patterns to improve our platform
- Prevent fraud and ensure platform security
- Comply with legal obligations

## 5. Data Sharing and Third Parties

We share your data only with:

### 5.1 Service Providers
- **OpenAI / OpenRouter:** AI model providers (your prompts are sent to generate responses)
- **Stripe:** Payment processing (PCI-DSS compliant)
- **Neon / Vercel:** Hosting and database services (EU/UK data centers)

### 5.2 Legal Requirements
We may disclose your data if required by law, court order, or to protect our legal rights.

### 5.3 No Selling of Data
We do NOT sell your personal data to third parties.

## 6. Data Retention

- **Active Accounts:** Data retained while your account is active
- **Deleted Accounts:** Data deleted within 30 days of account deletion
- **Legal Requirements:** Some data retained for tax/legal purposes (7 years)
- **Anonymized Analytics:** May be retained indefinitely

## 7. Your Rights (GDPR)

You have the right to:

- **Access:** Request a copy of your data (see below)
- **Rectification:** Correct inaccurate data
- **Erasure:** Request deletion of your data (see below)
- **Restriction:** Limit how we process your data
- **Portability:** Receive your data in a machine-readable format
- **Object:** Object to processing based on legitimate interests
- **Withdraw Consent:** Opt out of marketing at any time

### 7.1 How to Exercise Your Rights

**Data Export (GDPR Article 20):**
- Log in to your account
- Go to Settings → Privacy → Export My Data
- Or visit: [https://studentlyai.com/api/gdpr/export](https://studentlyai.com/api/gdpr/export)

**Account Deletion (GDPR Article 17):**
- Log in to your account
- Go to Settings → Privacy → Delete My Account
- Or visit: [https://studentlyai.com/api/gdpr/delete](https://studentlyai.com/api/gdpr/delete)
- Deletion is permanent and cannot be undone

**Other Requests:**
- Email: privacy@studentlyai.com
- We will respond within 30 days

## 8. Data Security

We implement industry-standard security measures:

- **Encryption:** Data encrypted in transit (TLS) and at rest (AES-256)
- **Access Controls:** Role-based access, admin audit logs
- **Password Security:** Bcrypt hashing with salt
- **API Key Security:** Encrypted storage of third-party API keys
- **Regular Audits:** Security reviews and penetration testing

## 9. International Data Transfers

- **Primary Storage:** EU/UK data centers (Neon PostgreSQL)
- **AI Processing:** OpenAI (US), OpenRouter (US) - covered by Standard Contractual Clauses
- **Your Rights:** You have the right to object to international transfers

## 10. Children's Privacy

StudentlyAI is intended for users aged 13 and above. We do not knowingly collect data from children under 13. If you believe we have collected data from a child under 13, please contact us immediately.

## 11. Cookies and Tracking

See our [Cookie Policy](/cookies) for details on cookies we use.

## 12. Changes to This Policy

We may update this policy from time to time. We will notify you of significant changes via email or platform notification. Continued use after changes constitutes acceptance.

## 13. Contact Us

For privacy questions or concerns:

- **Email:** privacy@studentlyai.com
- **Address:** [YOUR COMPANY ADDRESS]
- **Data Protection Officer:** [NAME/EMAIL if applicable]

For complaints about our data practices, you may also contact your local data protection authority:
- **UK:** Information Commissioner's Office (ICO) - https://ico.org.uk
- **EU:** Your national data protection authority

---

**Effective Date:** [DATE]
```

---

## 2. Terms of Service Template

**Route:** `/terms`  
**File:** `app/(locale)/(public)/terms/page.tsx`

```markdown
# Terms of Service

**Last Updated:** [DATE]

## 1. Agreement to Terms

By accessing or using StudentlyAI ("Service"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree, do not use the Service.

**Service Provider:**
- Company Name: [YOUR COMPANY NAME]
- Registered Address: [YOUR ADDRESS]
- Company Number: [YOUR COMPANY NUMBER]
- Contact: support@studentlyai.com

## 2. Description of Service

StudentlyAI is an AI-powered study assistance platform that provides:
- AI chat for homework help and explanations
- Note-taking and organization tools
- Writing assistance and feedback
- Study planning and progress tracking

## 3. Eligibility

You must be at least 13 years old to use this Service. Users under 18 require parental consent.

## 4. Account Registration

- You must provide accurate and complete information
- You are responsible for maintaining account security
- You must not share your account credentials
- You must notify us immediately of any unauthorized access

## 5. Acceptable Use

### 5.1 You May:
- Use the Service for personal educational purposes
- Create and store notes and study materials
- Interact with AI assistants for learning support

### 5.2 You May NOT:
- Use the Service for academic dishonesty or plagiarism
- Violate any applicable laws or regulations
- Attempt to reverse engineer or hack the Service
- Share or resell access to the Service
- Use the Service to generate harmful, illegal, or inappropriate content
- Abuse or overload our systems (rate limits apply)
- Impersonate others or create fake accounts

## 6. Intellectual Property

### 6.1 Our Rights
- StudentlyAI owns all rights to the platform, code, and branding
- AI models are licensed from third parties (OpenAI, OpenRouter)

### 6.2 Your Rights
- You retain ownership of content you create (notes, uploads)
- You grant us a license to process your content to provide the Service
- AI-generated content is provided "as-is" with no ownership claims

## 7. Subscription and Payment

### 7.1 Plans
- **Free Plan:** Limited features and usage
- **Paid Plans:** Monthly/annual subscriptions via Stripe

### 7.2 Billing
- Subscriptions auto-renew unless cancelled
- Prices are in GBP/EUR/USD based on your location
- No refunds for partial months (except as required by law)

### 7.3 Cancellation
- You may cancel anytime via Settings → Subscription
- Access continues until end of billing period
- No refund for unused time (except as required by law)

### 7.4 Price Changes
- We may change prices with 30 days' notice
- Existing subscribers retain current price for their billing cycle

## 8. AI-Generated Content

### 8.1 No Guarantees
- AI responses may contain errors or inaccuracies
- We do not guarantee correctness, completeness, or suitability
- Always verify AI-generated information independently

### 8.2 Academic Integrity
- You are responsible for ensuring your use complies with your institution's policies
- We do not condone plagiarism or academic dishonesty
- Use AI assistance as a learning tool, not a replacement for your own work

## 9. Data and Privacy

Your use of the Service is governed by our [Privacy Policy](/privacy).

Key points:
- We collect and process data as described in our Privacy Policy
- You have rights under GDPR (access, deletion, portability)
- We use third-party AI providers (data may be processed in US)

## 10. Service Availability

### 10.1 Uptime
- We strive for high availability but do not guarantee 100% uptime
- Maintenance windows may be scheduled with notice

### 10.2 Service Changes
- We may modify, suspend, or discontinue features at any time
- We will provide reasonable notice for significant changes

### 10.3 Rate Limits
- Usage limits apply based on your plan
- Excessive use may result in throttling or suspension

## 11. Termination

### 11.1 By You
- You may delete your account at any time via Settings
- Deletion is permanent and cannot be undone

### 11.2 By Us
- We may suspend or terminate accounts for:
  - Violation of these Terms
  - Fraudulent activity
  - Abusive behavior
  - Non-payment
- We will provide notice except in cases of serious violations

## 12. Disclaimers

### 12.1 "AS IS" Service
THE SERVICE IS PROVIDED "AS IS" WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.

### 12.2 AI Limitations
- AI responses are generated by third-party models
- We do not control or guarantee AI output
- AI may produce biased, incorrect, or inappropriate content

## 13. Limitation of Liability

TO THE MAXIMUM EXTENT PERMITTED BY LAW:

- WE ARE NOT LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, OR CONSEQUENTIAL DAMAGES
- OUR TOTAL LIABILITY SHALL NOT EXCEED THE AMOUNT YOU PAID IN THE LAST 12 MONTHS
- WE ARE NOT LIABLE FOR THIRD-PARTY ACTIONS (AI PROVIDERS, PAYMENT PROCESSORS)

**Exception:** Nothing in these Terms limits liability for death, personal injury, fraud, or other liabilities that cannot be limited by law.

## 14. Indemnification

You agree to indemnify and hold us harmless from claims arising from:
- Your use of the Service
- Your violation of these Terms
- Your violation of any third-party rights

## 15. Dispute Resolution

### 15.1 Governing Law
These Terms are governed by the laws of [England and Wales / Your Jurisdiction].

### 15.2 Jurisdiction
Disputes shall be resolved in the courts of [England and Wales / Your Jurisdiction].

### 15.3 Informal Resolution
Before filing a claim, please contact us at support@studentlyai.com to resolve the issue informally.

## 16. Changes to Terms

We may update these Terms from time to time. We will notify you of material changes via email or platform notification. Continued use after changes constitutes acceptance.

## 17. Contact Us

For questions about these Terms:

- **Email:** support@studentlyai.com
- **Address:** [YOUR COMPANY ADDRESS]

---

**Effective Date:** [DATE]
```

---

## 3. Cookie Policy Template

**Route:** `/cookies`  
**File:** `app/(locale)/(public)/cookies/page.tsx`

```markdown
# Cookie Policy

**Last Updated:** [DATE]

## 1. What Are Cookies?

Cookies are small text files stored on your device when you visit a website. They help websites remember your preferences and improve your experience.

## 2. Cookies We Use

### 2.1 Strictly Necessary Cookies

These cookies are essential for the Service to function. You cannot opt out of these.

| Cookie Name | Purpose | Duration |
|-------------|---------|----------|
| `next-auth.session-token` | Authentication session | Session |
| `next-auth.csrf-token` | Security (CSRF protection) | Session |
| `NEXT_LOCALE` | Language preference | 1 year |

### 2.2 Functional Cookies

These cookies enhance functionality but are not strictly necessary.

| Cookie Name | Purpose | Duration |
|-------------|---------|----------|
| `theme` | Dark/light mode preference | 1 year |
| `sidebar-collapsed` | UI preference | 1 year |

### 2.3 Analytics Cookies (If Implemented)

We may use analytics cookies to understand how users interact with our Service.

| Cookie Name | Purpose | Duration |
|-------------|---------|----------|
| `_ga` | Google Analytics (if used) | 2 years |
| `_gid` | Google Analytics (if used) | 24 hours |

**Note:** We currently do NOT use third-party analytics cookies. This section is for future reference.

## 3. Third-Party Cookies

We use the following third-party services that may set cookies:

- **Stripe:** Payment processing (sets cookies on their checkout page)
- **OpenAI / OpenRouter:** AI services (no cookies set on our domain)

## 4. Managing Cookies

### 4.1 Browser Settings

You can control cookies through your browser settings:

- **Chrome:** Settings → Privacy and security → Cookies
- **Firefox:** Settings → Privacy & Security → Cookies
- **Safari:** Preferences → Privacy → Cookies
- **Edge:** Settings → Cookies and site permissions

### 4.2 Impact of Disabling Cookies

If you disable cookies:
- ✅ You can still browse public pages
- ❌ You cannot log in or use authenticated features
- ❌ Your preferences will not be saved

## 5. Cookie Consent

### 5.1 Essential Cookies

We use essential cookies without consent (legitimate interest under GDPR).

### 5.2 Optional Cookies

If we add analytics or marketing cookies in the future, we will:
- Ask for your consent before setting them
- Provide a cookie banner with opt-in/opt-out options
- Respect your choices

## 6. Updates to This Policy

We may update this Cookie Policy from time to time. Check this page for the latest information.

## 7. Contact Us

For questions about our use of cookies:

- **Email:** privacy@studentlyai.com
- **Address:** [YOUR COMPANY ADDRESS]

---

**Effective Date:** [DATE]
```

---

## 4. Contact/Support Page Template

**Route:** `/contact`  
**File:** `app/(locale)/(public)/contact/page.tsx`

```markdown
# Contact Us

We're here to help! Get in touch with our team.

## Support

For general support questions:

- **Email:** support@studentlyai.com
- **Response Time:** Within 24-48 hours (business days)

## Privacy & Data Requests

For privacy concerns or GDPR requests:

- **Email:** privacy@studentlyai.com
- **Response Time:** Within 30 days (as required by GDPR)

## Billing & Subscriptions

For billing questions or subscription issues:

- **Email:** billing@studentlyai.com
- **Response Time:** Within 24 hours (business days)

## Business Inquiries

For partnerships or business inquiries:

- **Email:** hello@studentlyai.com

## Company Information

**[YOUR COMPANY NAME]**  
[YOUR COMPANY ADDRESS]  
[CITY, POSTAL CODE]  
[COUNTRY]

**Company Number:** [YOUR COMPANY NUMBER]  
**VAT Number:** [YOUR VAT NUMBER if applicable]

## Social Media

- **Twitter:** [@studentlyai](https://twitter.com/studentlyai)
- **LinkedIn:** [StudentlyAI](https://linkedin.com/company/studentlyai)

---

**Note:** For urgent security issues, please email security@studentlyai.com
```

---

## 5. Implementation Guide

### Step 1: Create Route Files

```bash
# Create public routes
mkdir -p app/(locale)/(public)/privacy
mkdir -p app/(locale)/(public)/terms
mkdir -p app/(locale)/(public)/cookies
mkdir -p app/(locale)/(public)/contact
```

### Step 2: Create Page Components

Each page should follow this structure:

```tsx
// app/(locale)/(public)/privacy/page.tsx
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | StudentlyAI',
  description: 'StudentlyAI Privacy Policy - How we collect, use, and protect your data',
};

export default function PrivacyPage() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <article className="prose prose-slate dark:prose-invert max-w-none">
        {/* Insert privacy policy content here */}
      </article>
    </div>
  );
}
```

### Step 3: Add Footer Links

Update your footer component to include:

```tsx
<footer>
  <div className="flex gap-4">
    <Link href="/privacy">Privacy Policy</Link>
    <Link href="/terms">Terms of Service</Link>
    <Link href="/cookies">Cookie Policy</Link>
    <Link href="/contact">Contact</Link>
  </div>
  <p className="text-sm text-muted-foreground">
    © 2026 [YOUR COMPANY NAME]. All rights reserved.
  </p>
</footer>
```

### Step 4: Legal Review

**CRITICAL:** Before deploying:
1. Replace all `[PLACEHOLDERS]` with actual information
2. Have a qualified UK/EU lawyer review all documents
3. Ensure compliance with:
   - UK GDPR
   - EU GDPR (if serving EU users)
   - ePrivacy Directive
   - Consumer Rights Act 2015
   - Any industry-specific regulations

### Step 5: Cookie Consent Banner (If Needed)

If you add analytics or marketing cookies, implement a consent banner:

```tsx
// components/cookie-consent.tsx
'use client';

import { useState, useEffect } from 'react';

export function CookieConsent() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('cookie-consent');
    if (!consent) setShow(true);
  }, []);

  const accept = () => {
    localStorage.setItem('cookie-consent', 'accepted');
    setShow(false);
    // Initialize analytics here
  };

  const decline = () => {
    localStorage.setItem('cookie-consent', 'declined');
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-card border-t p-4 shadow-lg z-50">
      <div className="container mx-auto flex items-center justify-between gap-4">
        <p className="text-sm">
          We use cookies to improve your experience. See our{' '}
          <a href="/cookies" className="underline">Cookie Policy</a>.
        </p>
        <div className="flex gap-2">
          <button onClick={decline} className="btn-secondary">
            Decline
          </button>
          <button onClick={accept} className="btn-primary">
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
```

---

## 6. Compliance Checklist

- [ ] All placeholders replaced with actual information
- [ ] Legal review completed by qualified lawyer
- [ ] Privacy Policy references GDPR export/delete endpoints
- [ ] Terms of Service includes payment terms (Stripe)
- [ ] Cookie Policy lists all cookies accurately
- [ ] Contact page includes all required information
- [ ] Footer links to all legal pages
- [ ] "Last Updated" dates added
- [ ] Company registration details verified
- [ ] Data controller information accurate
- [ ] Cookie consent banner implemented (if needed)

---

**DISCLAIMER:** This is a template only and does not constitute legal advice. You must consult with a qualified lawyer before using these templates in production.
