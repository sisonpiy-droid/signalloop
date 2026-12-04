import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignalLoop — Competitive Intelligence & Market Diff Desk",
  description:
    "Institutional competitive intelligence and market diff desk with live competitor snapshot diffing, 4-factor signal attribution, 3-agent war-gaming, 90-day scenario modeling, and board-ready strategy briefs.",
  openGraph: {
    title: "SignalLoop — Competitive Intelligence & Market Diff Desk",
    description:
      "Live competitor URL diffing, 4-factor signal attribution, 3-agent strategy debate (Offense vs Defense vs Field Reality), and 90-day scenario modeling.",
    type: "website",
    siteName: "SignalLoop",
  },
  twitter: {
    card: "summary_large_image",
    title: "SignalLoop — Competitive Intelligence & Market Diff Desk",
    description:
      "Multi-agent competitive intelligence engine turning live market diffs into board-ready strategy.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#FAFAF7] text-[#111110] antialiased selection:bg-[#C2410C]/15 selection:text-[#111110]">
        {children}
      </body>
    </html>
  );
}
