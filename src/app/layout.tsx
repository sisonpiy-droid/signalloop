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
  title: "SignalLoop — Competitive Intelligence & Strategic War-Gaming Platform",
  description:
    "Enterprise competitive intelligence platform with live competitor snapshot diffing, 4-factor signal attribution, 3-agent war-gaming, 90-day scenario modeling, and board-ready strategy briefs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen bg-[#08090a] text-[#f7f8f8] antialiased selection:bg-[#0ea5e9]/25 selection:text-[#f7f8f8]">
        {children}
      </body>
    </html>
  );
}
