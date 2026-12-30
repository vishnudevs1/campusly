import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { APP_DESCRIPTION, APP_NAME, APP_SOCIAL_LINE, DISPLAY_FONT_FAMILY } from "@/brand";
import { LiteBoot } from "@/components/LiteBoot";
import { PublicBoot } from "@/components/PublicBoot";
import { ThemeBoot } from "@/components/ThemeBoot";
import "./globals.css";

const geistSans = localFont({
  src: "../fonts/geist-subset.woff2",
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = localFont({
  src: "../fonts/geist-mono-subset.woff2",
  variable: "--font-geist-mono",
  display: "swap",
});

const bricolage = localFont({
  src: "../fonts/bricolage-subset.woff2",
  variable: "--font-bricolage",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://127.0.0.1:3000"),
  title: APP_NAME,
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
  openGraph: {
    title: APP_NAME,
    description: APP_SOCIAL_LINE,
    siteName: APP_NAME,
    type: "website",
  },
  twitter: {
    card: "summary",
    title: APP_NAME,
    description: APP_SOCIAL_LINE,
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#f2b35e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable}`}
        style={
          {
            "--font-sans": "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
            "--font-mono": "var(--font-geist-mono), ui-monospace, monospace",
            "--font-display": DISPLAY_FONT_FAMILY,
          } as React.CSSProperties
        }
      >
        <ThemeBoot />
        <LiteBoot />
        <PublicBoot />
        {children}
      </body>
    </html>
  );
}
