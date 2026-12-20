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

export const metadata: Metadata = {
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
