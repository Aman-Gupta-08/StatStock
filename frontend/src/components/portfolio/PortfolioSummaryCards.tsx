"use client";

import React from "react";
import { Award, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import {
  formatCurrency,
  formatSignedCurrency,
  formatSignedPercent,
} from "@/lib/formatters";
import type { PortfolioMetrics } from "@/types/api";

interface PortfolioSummaryCardsProps {
  metrics: PortfolioMetrics | null;
  loading?: boolean;
}

function pnlColorClass(value: number): string {
  if (value > 0) return "text-[#10B981]";
  if (value < 0) return "text-[#EF4444]";
  return "text-slate-200";
}

export function PortfolioSummaryCards({
  metrics,
  loading = false,
}: PortfolioSummaryCardsProps) {
  if (loading || !metrics) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[#1F2937] bg-[#111827] p-5"
          >
            <div className="h-4 w-28 animate-pulse rounded bg-slate-800" />
            <div className="mt-3 h-7 w-36 animate-pulse rounded bg-slate-800" />
            <div className="mt-2 h-3.5 w-24 animate-pulse rounded bg-slate-800/80" />
          </div>
        ))}
      </div>
    );
  }

  const realizedPct =
    metrics.totalPortfolioValue > 0
      ? (metrics.realizedPnl / metrics.totalPortfolioValue) * 100
      : 0;
  const unrealizedPct =
    metrics.investedAmount > 0
      ? (metrics.unrealizedPnl / metrics.investedAmount) * 100
      : 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* 1. Total Portfolio Value */}
      <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
          <span>Total Portfolio Value</span>
          <Wallet className="h-4 w-4 text-[#F59E0B]" />
        </div>
        <p className="tabular-nums-mono mt-2.5 text-2xl font-bold text-white">
          {formatCurrency(metrics.totalPortfolioValue, metrics.currency)}
        </p>
        <p className="tabular-nums-mono mt-1.5 text-xs text-slate-400">
          Cash {formatCurrency(metrics.availableCash, metrics.currency)} + Open{" "}
          {formatCurrency(metrics.openPositionsValue, metrics.currency)}
        </p>
      </div>

      {/* 2. Realized P&L */}
      <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
          <span>Realized P&amp;L</span>
          {metrics.realizedPnl >= 0 ? (
            <TrendingUp className="h-4 w-4 text-[#10B981]" />
          ) : (
            <TrendingDown className="h-4 w-4 text-[#EF4444]" />
          )}
        </div>
        <p
          className={`tabular-nums-mono mt-2.5 text-2xl font-bold ${pnlColorClass(
            metrics.realizedPnl
          )}`}
        >
          {formatSignedCurrency(metrics.realizedPnl, metrics.currency)}
        </p>
        <p className="tabular-nums-mono mt-1.5 text-xs text-slate-400">
          Across {metrics.totalClosedTrades} closed{" "}
          {metrics.totalClosedTrades === 1 ? "trade" : "trades"} (
          {formatSignedPercent(realizedPct)})
        </p>
      </div>

      {/* 3. Unrealized P&L */}
      <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
          <span>Unrealized P&amp;L</span>
          {metrics.unrealizedPnl >= 0 ? (
            <TrendingUp className="h-4 w-4 text-[#10B981]" />
          ) : (
            <TrendingDown className="h-4 w-4 text-[#EF4444]" />
          )}
        </div>
        <p
          className={`tabular-nums-mono mt-2.5 text-2xl font-bold ${pnlColorClass(
            metrics.unrealizedPnl
          )}`}
        >
          {formatSignedCurrency(metrics.unrealizedPnl, metrics.currency)}
        </p>
        <p className="tabular-nums-mono mt-1.5 text-xs text-slate-400">
          On {formatCurrency(metrics.investedAmount, metrics.currency)} invested
          ({formatSignedPercent(unrealizedPct)})
        </p>
      </div>

      {/* 4. Win Rate (%) */}
      <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
          <span>Win Rate</span>
          <Award className="h-4 w-4 text-[#06B6D4]" />
        </div>
        <p className="tabular-nums-mono mt-2.5 text-2xl font-bold text-white">
          {metrics.totalClosedTrades > 0
            ? `${metrics.winRate.toFixed(1)}%`
            : "—"}
        </p>
        <p className="tabular-nums-mono mt-1.5 text-xs text-slate-400">
          {metrics.winningTrades} winning / {metrics.totalClosedTrades} closed
        </p>
      </div>
    </div>
  );
}
