import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const appBasePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Happy Hour Roulette — NYC",
  description:
    "A playful roulette wheel for picking tonight's happy hour spot by time, neighborhood, distance, and your group's shortlist.",
  other: {
    "codex-preview": "development",
  },
  manifest: `${appBasePath}/manifest.webmanifest`,
  icons: {
    icon: `${appBasePath}/favicon.svg`,
    shortcut: `${appBasePath}/favicon.svg`,
    apple: `${appBasePath}/favicon.svg`,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
