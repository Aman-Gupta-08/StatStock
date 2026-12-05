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
  return "text-[#E5E7EB]";
}

export function PortfolioSummaryCards({
  metrics,
  loading = false,
}: PortfolioSummaryCardsProps) {
  if (loading || !metrics) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5"
          >
            <div className="h-4 w-28 rounded bg-[#161F30]" />
            <div className="mt-3 h-8 w-36 rounded bg-[#161F30]" />
            <div className="mt-2 h-3.5 w-24 rounded bg-[#161F30]" />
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
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
      <div className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex items-center justify-between text-[12px] font-medium uppercase tracking-[0.2px] text-[#9CA3AF]">
          <span>Total Portfolio Value</span>
          <Wallet className="h-4 w-4 text-[#F59E0B]" />
        </div>
        <p className="tabular-nums-mono mt-2.5 text-[28px] font-bold leading-[34px] tracking-[-0.5px] text-[#F9FAFB]">
          {formatCurrency(metrics.totalPortfolioValue, metrics.currency)}
        </p>
        <p className="tabular-nums-mono mt-2 text-[12px] text-[#9CA3AF]">
          Cash {formatCurrency(metrics.availableCash, metrics.currency)} + Open{" "}
          {formatCurrency(metrics.openPositionsValue, metrics.currency)}
        </p>
      </div>

      <div className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex items-center justify-between text-[12px] font-medium uppercase tracking-[0.2px] text-[#9CA3AF]">
          <span>Realized P&amp;L</span>
          {metrics.realizedPnl >= 0 ? (
            <TrendingUp className="h-4 w-4 text-[#10B981]" />
          ) : (
            <TrendingDown className="h-4 w-4 text-[#EF4444]" />
          )}
        </div>
        <p
          className={`tabular-nums-mono mt-2.5 text-[28px] font-bold leading-[34px] tracking-[-0.5px] ${pnlColorClass(
            metrics.realizedPnl
          )}`}
        >
          {formatSignedCurrency(metrics.realizedPnl, metrics.currency)}
        </p>
        <p className="tabular-nums-mono mt-2 text-[12px] text-[#9CA3AF]">
          Across {metrics.totalClosedTrades} closed{" "}
          {metrics.totalClosedTrades === 1 ? "trade" : "trades"} (
          {formatSignedPercent(realizedPct)})
        </p>
      </div>

      <div className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex items-center justify-between text-[12px] font-medium uppercase tracking-[0.2px] text-[#9CA3AF]">
          <span>Unrealized P&amp;L</span>
          {metrics.unrealizedPnl >= 0 ? (
            <TrendingUp className="h-4 w-4 text-[#10B981]" />
          ) : (
            <TrendingDown className="h-4 w-4 text-[#EF4444]" />
          )}
        </div>
        <p
          className={`tabular-nums-mono mt-2.5 text-[28px] font-bold leading-[34px] tracking-[-0.5px] ${pnlColorClass(
            metrics.unrealizedPnl
          )}`}
        >
          {formatSignedCurrency(metrics.unrealizedPnl, metrics.currency)}
        </p>
        <p className="tabular-nums-mono mt-2 text-[12px] text-[#9CA3AF]">
          On {formatCurrency(metrics.investedAmount, metrics.currency)} invested
          ({formatSignedPercent(unrealizedPct)})
        </p>
      </div>

      <div className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex items-center justify-between text-[12px] font-medium uppercase tracking-[0.2px] text-[#9CA3AF]">
          <span>Win Rate</span>
          <Award className="h-4 w-4 text-[#06B6D4]" />
        </div>
        <p className="tabular-nums-mono mt-2.5 text-[28px] font-bold leading-[34px] tracking-[-0.5px] text-[#F9FAFB]">
          {metrics.totalClosedTrades > 0
            ? `${metrics.winRate.toFixed(1)}%`
            : "—"}
        </p>
        <p className="tabular-nums-mono mt-2 text-[12px] text-[#9CA3AF]">
          {metrics.winningTrades} winning / {metrics.totalClosedTrades} closed
        </p>
      </div>
    </div>
  );
}
