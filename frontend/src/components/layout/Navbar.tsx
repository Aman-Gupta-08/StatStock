"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Briefcase,
  LogIn,
  LogOut,
  MessageSquareText,
  RefreshCw,
  UserCheck,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  formatCurrency,
  formatSignedCurrency,
  formatSignedPercent,
} from "@/lib/formatters";

const NAV_LINKS = [
  { href: "/", label: "Feed", icon: MessageSquareText },
  { href: "/analyze", label: "Prediction Lab", icon: BarChart3 },
  { href: "/portfolio", label: "Portfolio", icon: Briefcase },
];

const MARKET_INDICES = ["NIFTY 50", "SENSEX", "S&P 500", "NASDAQ"];

export function Navbar() {
  const pathname = usePathname();
  const { status, user, wallet, refreshWallet, openAuthModal, logout } =
    useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-[#1F2937] bg-[#0D1320]">
      {/* Index Benchmark Strip */}
      <div className="border-b border-[#1F2937] bg-[#090D16] px-4 py-1.5 sm:px-6 lg:px-10">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 text-[12px] leading-[16px]">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.2px] text-[#06B6D4]">
              <Activity className="h-3.5 w-3.5" />
              Benchmarks
            </span>
            {MARKET_INDICES.map((indexName) => (
              <span
                key={indexName}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1F2937] bg-[#111827] px-2.5 py-0.5 text-[12px] text-[#E5E7EB]"
              >
                <span className="font-semibold">{indexName}</span>
                <span className="tabular-nums-mono text-[#9CA3AF]">
                  YFINANCE FEED
                </span>
              </span>
            ))}
          </div>
          <span className="hidden text-[12px] font-medium text-[#9CA3AF] md:inline">
            Zero Fixed Weights &bull; Walk-Forward Stacking Engine
          </span>
        </div>
      </div>

      {/* Primary 64px Header Bar */}
      <div className="mx-auto flex min-h-16 max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center gap-4 md:gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#06B6D4]/40 bg-[#083344] text-[#67E8F9]">
              <Activity className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[16px] font-bold tracking-[-0.2px] text-[#F9FAFB]">
                StatStock
              </span>
              <span className="hidden rounded-full border border-[#1F2937] bg-[#161F30] px-2 py-0.5 text-[11px] font-medium text-[#67E8F9] sm:inline-block">
                QuantPulse
              </span>
            </div>
          </Link>

          <nav
            className="flex items-center gap-1.5 overflow-x-auto"
            aria-label="Main navigation"
          >
            {NAV_LINKS.map(({ href, label, icon: Icon }) => {
              const active =
                href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`institutional-transition flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${
                    active
                      ? "border border-[#374151] bg-[#161F30] text-[#F9FAFB]"
                      : "border border-transparent text-[#9CA3AF] hover:bg-[#111827] hover:text-[#E5E7EB]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Virtual Wallet & Session Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2.5 rounded-[8px] border border-[#1F2937] bg-[#111827] px-3 py-1.5 text-[12px]">
            <Wallet className="h-4 w-4 shrink-0 text-[#F59E0B]" />

            {status === "loading" && (
              <div className="flex items-center gap-2">
                <div className="h-3.5 w-24 rounded bg-[#161F30]" />
                <div className="h-3.5 w-16 rounded bg-[#161F30]" />
              </div>
            )}

            {status === "ready" && wallet && (
              <div className="flex flex-wrap items-center gap-2.5">
                <div>
                  <span className="text-[#9CA3AF]">CASH </span>
                  <span className="tabular-nums-mono font-semibold text-[#F9FAFB]">
                    {formatCurrency(wallet.availableCash, wallet.currency)}
                  </span>
                </div>
                <span className="text-[#1F2937]">|</span>
                <div className="hidden sm:block">
                  <span className="text-[#9CA3AF]">INVESTED </span>
                  <span className="tabular-nums-mono font-semibold text-[#E5E7EB]">
                    {formatCurrency(wallet.investedAmount, wallet.currency)}
                  </span>
                </div>
                <span className="hidden text-[#1F2937] sm:inline">|</span>
                <div>
                  <span className="text-[#9CA3AF]">NET P&amp;L </span>
                  <span
                    className={`tabular-nums-mono font-semibold ${
                      wallet.netPnl > 0
                        ? "text-[#10B981]"
                        : wallet.netPnl < 0
                          ? "text-[#EF4444]"
                          : "text-[#E5E7EB]"
                    }`}
                  >
                    {formatSignedCurrency(wallet.netPnl, wallet.currency)} (
                    {formatSignedPercent(wallet.netPnlPercent)})
                  </span>
                </div>
              </div>
            )}

            {status === "unauthenticated" && (
              <span className="text-[#9CA3AF]">Virtual Wallet Locked</span>
            )}

            {status === "error" && (
              <div className="flex items-center gap-2 text-[#9CA3AF]">
                <span>API Offline</span>
                <button
                  type="button"
                  onClick={() => void refreshWallet()}
                  className="institutional-transition inline-flex items-center gap-1 rounded-[6px] border border-[#1F2937] bg-[#161F30] px-2 py-0.5 text-[11px] font-medium text-[#E5E7EB] hover:border-[#374151]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry
                </button>
              </div>
            )}
          </div>

          {status === "ready" && user ? (
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-[#1F2937] bg-[#161F30] px-3 py-1 text-[12px] font-medium text-[#E5E7EB] md:inline-flex">
                <UserCheck className="h-3.5 w-3.5 text-[#10B981]" />
                {user.username}
              </span>
              <button
                type="button"
                onClick={logout}
                className="institutional-transition inline-flex items-center gap-1.5 rounded-[8px] border border-[#1F2937] bg-[#111827] px-2.5 py-1.5 text-[12px] font-semibold text-[#9CA3AF] hover:border-[#374151] hover:text-[#F9FAFB]"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="institutional-transition inline-flex items-center gap-1.5 rounded-[8px] bg-[#06B6D4] px-3 py-1.5 text-[12px] font-semibold text-[#042F2E] hover:bg-[#22D3EE]"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
