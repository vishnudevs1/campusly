import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { APP_DESCRIPTION, APP_NAME, APP_SOCIAL_LINE } from "@/brand";
import { LiteBoot } from "@/components/LiteBoot";
import { PublicBoot } from "@/components/PublicBoot";
import { ThemeBoot } from "@/components/ThemeBoot";
import { ToastHost } from "@/components/ToastHost";
import "./globals.css";

const geistSans = localFont({
  src: [
    { path: "../fonts/geist-subset.woff2", weight: "400", style: "normal" },
    { path: "../fonts/geist-subset.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-geist-sans",
  display: "swap",
  adjustFontFallback: "Arial",
  fallback: ["Arial", "ui-sans-serif", "system-ui", "sans-serif"],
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
    images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: APP_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: APP_NAME,
    description: APP_SOCIAL_LINE,
    images: ["/brand/og.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#1D64B3",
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
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("campusly-theme")||"light";var p=localStorage.getItem("campusly-preset")||"chai-sunset";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);if(t!=="system"){document.documentElement.setAttribute("data-theme",t);document.documentElement.setAttribute("data-mode",t);}else{document.documentElement.setAttribute("data-mode",d?"dark":"light");}document.documentElement.classList.toggle("dark",d);document.documentElement.setAttribute("data-app-theme",p);}catch(e){}})();`,
          }}
        />
      </head>
      <body
        className={geistSans.variable}
        style={
          {
            "--font-sans": "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
            "--font-mono": "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            "--font-display": "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
          } as React.CSSProperties
        }
      >
        <ThemeBoot />
        <LiteBoot />
        <PublicBoot />
        <ToastHost />
        {children}
      </body>
    </html>
  );
}
