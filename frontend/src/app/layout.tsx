import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { AuthModal } from "@/components/auth/AuthModal";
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
  title: "StatStock Institutional — Quantitative Stock Analytics & Paper Trading",
  description:
    "Walk-forward StackingClassifier predictions, 2,000-path stochastic forecast cones, and simulated P&L tracking.",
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
      <body className="flex min-h-screen flex-col bg-[#090D16] text-[#F9FAFB]">
        <AuthProvider>
          <Navbar />
          <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-10">
            {children}
          </main>
          <DisclaimerFooter />
          <AuthModal />
        </AuthProvider>
      </body>
    </html>
  );
}
