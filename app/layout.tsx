import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { copy } from "@/lib/copy";
import { siteUrl } from "@/lib/site";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["opsz", "SOFT"],
  style: ["normal", "italic"],
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${copy.appName} · ${copy.tagline}`, template: `%s · ${copy.appName}` },
  description: copy.description,
  applicationName: copy.appName,
  appleWebApp: { capable: true, title: copy.appName, statusBarStyle: "default" },
  formatDetection: { telephone: false },
  openGraph: { siteName: copy.appName, locale: "en_NL", type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#f7f3ea",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
