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

interface WelcomeEmailProps {
  firstName: string;
  appUrl?: string;
}

export function WelcomeEmail({
  firstName,
  appUrl = "https://studentlyai.com/chat",
}: WelcomeEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Welcome to StudentlyAI, {firstName}! 🎓</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={heading}>Welcome to StudentlyAI</Heading>
          <Section style={section}>
            <Text style={text}>Hi {firstName},</Text>
            <Text style={text}>
              We&apos;re so glad you&apos;re here! StudentlyAI is your
              AI-powered study companion — built to help you learn faster,
              understand deeper, and achieve more.
            </Text>
            <Text style={text}>
              Whether you&apos;re summarising lecture notes, getting help with
              tricky concepts, or preparing for exams, we&apos;ve got you
              covered.
            </Text>
          </Section>
          <Section style={buttonSection}>
            <Button style={button} href={appUrl}>
              Get Started
            </Button>
          </Section>
          <Hr style={hr} />
          <Text style={footer}>
            You&apos;re receiving this email because you signed up for
            StudentlyAI. If you didn&apos;t create an account, you can safely
            ignore this email.
          </Text>
          <Text style={footer}>© {new Date().getFullYear()} StudentlyAI</Text>
        </Container>
      </Body>
    </Html>
  );
}

export default WelcomeEmail;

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
