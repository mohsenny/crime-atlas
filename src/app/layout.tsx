import type { Metadata } from "next";
import type { ReactNode } from "react";

import "@/app/globals.css";
import { SITE_URL } from "@/lib/site-url";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Crime Atlas",
  description: "Interactive dashboards built from officially published police-recorded crime data.",
  referrer: "strict-origin-when-cross-origin",
};

// GitHub Pages cannot send response headers, so the policy ships as a meta tag. frame-ancestors and
// X-Frame-Options only work as headers and are not enforced here.
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        {process.env.NODE_ENV === "production" ? (
          <meta content={contentSecurityPolicy} httpEquiv="Content-Security-Policy" />
        ) : null}
      </head>
      <body className="bg-[var(--surface-0)] text-white antialiased">{children}</body>
    </html>
  );
}
