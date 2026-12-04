import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { WalletProvider } from "@/components/layout/WalletContext";
import { Navbar } from "@/components/layout/Navbar";
import { DisclaimerFooter } from "@/components/layout/DisclaimerFooter";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "QuantPulse — Quantitative Stock Analysis & Paper Trading",
  description:
    "Data-driven walk-forward StackingClassifier predictions, stochastic forecast cones, and simulated P&L tracking.",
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
      <body className="flex min-h-screen flex-col bg-[#0B0F19] text-slate-100">
        <WalletProvider>
          <Navbar />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
            {children}
          </main>
          <DisclaimerFooter />
        </WalletProvider>
      </body>
    </html>
  );
}
