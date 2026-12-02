import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SignalLoop — Strategic Intelligence & Boardroom War-Gaming Terminal",
  description:
    "Executive competitive intelligence terminal with live competitor snapshot diffing, 4-factor signal attribution, 3-agent war-gaming, 90-day scenario modeling, and board-ready strategy briefs.",
  openGraph: {
    title: "SignalLoop — Strategic Intelligence & Boardroom War-Gaming Terminal",
    description:
      "Live competitor URL diffing, 4-factor signal attribution, 3-agent strategy debate (Offense vs Defense vs Field Reality), and interactive 90-day scenario modeling.",
    type: "website",
    siteName: "SignalLoop",
  },
  twitter: {
    card: "summary_large_image",
    title: "SignalLoop — Competitive Intelligence & Strategy War-Gaming Terminal",
    description: "Multi-agent competitive intelligence engine turning live market diffs into board-ready strategy.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#060A18] text-[#F8FAFC] antialiased selection:bg-[#F59E0B]/25 selection:text-[#F8FAFC]">
        {children}
      </body>
    </html>
  );
}
