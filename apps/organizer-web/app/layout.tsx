import type { Metadata } from "next";
import { Inter, Barlow_Condensed } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

// Absolute base for link-preview images. Vercel provides the production domain;
// NEXT_PUBLIC_SITE_URL overrides it (e.g. for a custom domain).
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "PICKLERALLY DXB",
  description: "Run pickleball leagues in Dubai",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Daylight theme is opt-in per device, remembered in a cookie set by ThemeToggle.
  const isDaylight = (await cookies()).get("theme")?.value === "daylight";
  return (
    <html
      lang="en"
      data-theme={isDaylight ? "daylight" : undefined}
      className={`${inter.variable} ${barlowCondensed.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
