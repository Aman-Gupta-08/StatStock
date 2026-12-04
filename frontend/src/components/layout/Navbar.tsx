"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Briefcase,
  MessageSquareText,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { useWallet } from "@/components/layout/WalletContext";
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
  const { status, wallet, refreshWallet } = useWallet();

  return (
    <header className="sticky top-0 z-40 border-b border-[#1F2937] bg-[#0B0F19]/95 backdrop-blur">
      {/* Top Market Index Strip */}
      <div className="border-b border-[#1F2937]/80 bg-[#111827]/70 px-4 py-1.5 text-xs text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5 font-medium text-[#06B6D4]">
              <Activity className="h-3.5 w-3.5" />
              Market Benchmarks
            </span>
            {MARKET_INDICES.map((indexName) => (
              <span
                key={indexName}
                className="flex items-center gap-1.5 text-slate-300"
              >
                <span className="font-medium">{indexName}</span>
                <span className="tabular-nums-mono text-slate-500">Live feed via API</span>
              </span>
            ))}
          </div>
          <span className="text-[11px] text-slate-500">
            Paper Trading Simulation &bull; Zero Fixed Weights
          </span>
        </div>
      </div>

      {/* Main Navigation & Virtual Wallet Bar */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]">
              <Activity className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold tracking-tight text-white">
              Quant<span className="text-[#10B981]">Pulse</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1" aria-label="Main navigation">
            {NAV_LINKS.map(({ href, label, icon: Icon }) => {
              const active =
                href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "border border-[#1F2937] bg-[#111827] text-white"
                      : "text-slate-400 hover:bg-[#111827]/60 hover:text-slate-200"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Virtual Wallet Pill */}
        <div className="flex items-center gap-2 rounded-xl border border-[#1F2937] bg-[#111827] px-3 py-1.5 text-xs">
          <Wallet className="h-4 w-4 text-[#F59E0B]" />

          {status === "loading" && (
            <div className="flex items-center gap-2">
              <div className="h-3.5 w-28 animate-pulse rounded bg-slate-800" />
              <div className="h-3.5 w-20 animate-pulse rounded bg-slate-800" />
            </div>
          )}

          {status === "ready" && wallet && (
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <span className="text-slate-400">Cash: </span>
                <span className="tabular-nums-mono font-semibold text-white">
                  {formatCurrency(wallet.availableCash, wallet.currency)}
                </span>
              </div>
              <span className="text-slate-700">|</span>
              <div>
                <span className="text-slate-400">Invested: </span>
                <span className="tabular-nums-mono font-medium text-slate-200">
                  {formatCurrency(wallet.investedAmount, wallet.currency)}
                </span>
              </div>
              <span className="text-slate-700">|</span>
              <div>
                <span className="text-slate-400">Net P&amp;L: </span>
                <span
                  className={`tabular-nums-mono font-semibold ${
                    wallet.netPnl > 0
                      ? "text-[#10B981]"
                      : wallet.netPnl < 0
                        ? "text-[#EF4444]"
                        : "text-slate-300"
                  }`}
                >
                  {formatSignedCurrency(wallet.netPnl, wallet.currency)} (
                  {formatSignedPercent(wallet.netPnlPercent)})
                </span>
              </div>
            </div>
          )}

          {status === "unauthenticated" && (
            <span className="text-slate-400">
              Sign in to activate Virtual Wallet
            </span>
          )}

          {status === "error" && (
            <div className="flex items-center gap-2 text-slate-400">
              <span>Wallet offline</span>
              <button
                type="button"
                onClick={() => void refreshWallet()}
                className="inline-flex items-center gap-1 rounded border border-[#1F2937] px-1.5 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800"
                title="Retry wallet fetch"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
