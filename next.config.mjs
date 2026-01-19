import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow builds to succeed while retaining local linting
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
    reactCompiler: true,
  },
  typedRoutes: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "cdn.openai.com",
      },
    ],
  },
  async redirects() {
    return [
      // Legacy /app/* routes redirect to new canonical routes
      {
        source: "/app",
        destination: "/dashboard",
        permanent: true,
      },
      {
        source: "/app/chat",
        destination: "/chat",
        permanent: true,
      },
      {
        source: "/app/chat/:path*",
        destination: "/chat/:path*",
        permanent: true,
      },
      {
        source: "/app/settings",
        destination: "/settings",
        permanent: true,
      },
      {
        source: "/app/settings/:path*",
        destination: "/settings/:path*",
        permanent: true,
      },
      {
        source: "/app/:path*",
        destination: "/:path*",
        permanent: true,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
