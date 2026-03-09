import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";

interface SubscriptionConfirmationEmailProps {
  firstName: string;
  planName: string;
  credits: number;
  dashboardUrl?: string;
}

export function SubscriptionConfirmationEmail({
  firstName,
  planName,
  credits,
  dashboardUrl = "https://studentlyai.com/chat",
}: SubscriptionConfirmationEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>
        Your {planName} subscription is confirmed — {String(credits)} credits
        ready to use!
      </Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={heading}>Subscription Confirmed 🎉</Heading>
          <Section style={section}>
            <Text style={text}>Hi {firstName},</Text>
            <Text style={text}>
              Your subscription is now active. Here&apos;s a summary of what
              you&apos;ve unlocked:
            </Text>
          </Section>
          <Section style={summaryBox}>
            <Text style={summaryRow}>
              <span style={summaryLabel}>Plan</span>
              <span style={summaryValue}>{planName}</span>
            </Text>
            <Hr style={summaryDivider} />
            <Text style={summaryRow}>
              <span style={summaryLabel}>Monthly Credits</span>
              <span style={summaryValue}>{credits.toLocaleString("en-GB")}</span>
            </Text>
          </Section>
          <Section style={section}>
            <Text style={text}>
              Your credits are ready to use right now. Head to your dashboard to
              start a chat, upload notes, or explore everything StudentlyAI has
              to offer.
            </Text>
          </Section>
          <Section style={buttonSection}>
            <Button style={button} href={dashboardUrl}>
              Go to Dashboard
            </Button>
          </Section>
          <Hr style={hr} />
          <Text style={footer}>
            If you have any questions about your subscription, reply to this
            email and we&apos;ll be happy to help.
          </Text>
          <Text style={footer}>© {new Date().getFullYear()} StudentlyAI</Text>
        </Container>
      </Body>
    </Html>
  );
}

export default SubscriptionConfirmationEmail;

const main: React.CSSProperties = {
  backgroundColor: "#f6f9fc",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
};

const container: React.CSSProperties = {
  backgroundColor: "#ffffff",
  margin: "0 auto",
  padding: "40px 32px",
  borderRadius: "8px",
  maxWidth: "560px",
  marginTop: "40px",
  marginBottom: "40px",
};

const heading: React.CSSProperties = {
  fontSize: "28px",
  fontWeight: "700",
  color: "#1a1a2e",
  textAlign: "center",
  margin: "0 0 24px",
};

const section: React.CSSProperties = {
  marginBottom: "24px",
};

const text: React.CSSProperties = {
  fontSize: "16px",
  lineHeight: "26px",
  color: "#374151",
  margin: "0 0 16px",
};

const summaryBox: React.CSSProperties = {
  backgroundColor: "#f9fafb",
  borderRadius: "8px",
  padding: "20px 24px",
  marginBottom: "24px",
  border: "1px solid #e5e7eb",
};

const summaryRow: React.CSSProperties = {
  fontSize: "15px",
  color: "#374151",
  margin: "0",
  display: "flex",
  justifyContent: "space-between",
};

const summaryLabel: React.CSSProperties = {
  fontWeight: "500",
  color: "#6b7280",
};

const summaryValue: React.CSSProperties = {
  fontWeight: "700",
  color: "#1a1a2e",
};

const summaryDivider: React.CSSProperties = {
  borderColor: "#e5e7eb",
  margin: "12px 0",
};

const buttonSection: React.CSSProperties = {
  textAlign: "center",
  marginBottom: "32px",
};

const button: React.CSSProperties = {
  backgroundColor: "#6366f1",
  borderRadius: "6px",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  textAlign: "center",
  padding: "12px 32px",
  display: "inline-block",
};

const hr: React.CSSProperties = {
  borderColor: "#e5e7eb",
  margin: "24px 0",
};

const footer: React.CSSProperties = {
  fontSize: "12px",
  lineHeight: "20px",
  color: "#9ca3af",
  textAlign: "center",
  margin: "0 0 8px",
};
