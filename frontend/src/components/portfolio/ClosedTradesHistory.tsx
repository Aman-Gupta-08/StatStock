"use client";

import React from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, History } from "lucide-react";
import {
  formatCurrency,
  formatDateTime,
  formatQuantity,
  formatSignedCurrency,
  formatSignedPercent,
  inferCurrencyFromTicker,
} from "@/lib/formatters";
import type { CurrencyPreference, PaperTrade, TradeStatus } from "@/types/api";

interface ClosedTradesHistoryProps {
  trades: PaperTrade[];
  defaultCurrency?: CurrencyPreference;
  loading?: boolean;
}

function statusBadgeStyle(status: TradeStatus): string {
  switch (status) {
    case "TARGET_HIT":
      return "border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]";
    case "STOPPED_OUT":
      return "border-[#EF4444]/30 bg-[#EF4444]/10 text-[#EF4444]";
    case "CLOSED":
    default:
      return "border-[#06B6D4]/30 bg-[#06B6D4]/10 text-[#06B6D4]";
  }
}

export function ClosedTradesHistory({
  trades,
  defaultCurrency = "INR",
  loading = false,
}: ClosedTradesHistoryProps) {
  return (
    <section className="rounded-xl border border-[#1F2937] bg-[#111827]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] px-5 py-4">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#06B6D4]" />
          <div>
            <h2 className="text-base font-semibold text-white">
              Closed Trade History Ledger
            </h2>
            <p className="text-xs text-slate-400">
              Completed paper trades with realized P&amp;L and exit execution
              timestamps.
            </p>
          </div>
        </div>
        <span className="tabular-nums-mono rounded-full border border-[#1F2937] bg-[#0B0F19] px-2.5 py-1 text-xs font-medium text-slate-300">
          {trades.length} Closed
        </span>
      </div>

      {loading && (
        <div className="space-y-3 p-5">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-12 animate-pulse rounded-lg bg-slate-800/70"
            />
          ))}
        </div>
      )}

      {!loading && trades.length === 0 && (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-300">
            No closed trades recorded yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Once you close an open position—or it hits a Target / Stop-Loss
            level—it will appear in your realized P&amp;L ledger.
          </p>
        </div>
      )}

      {!loading && trades.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-[#1F2937] bg-[#0B0F19]/60 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Ticker</th>
                <th className="px-4 py-3 font-medium">Direction</th>
                <th className="px-4 py-3 text-right font-medium">Qty</th>
                <th className="px-4 py-3 text-right font-medium">Entry</th>
                <th className="px-4 py-3 text-right font-medium">Exit</th>
                <th className="px-4 py-3 text-right font-medium">
                  Realized P&amp;L
                </th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Closed At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]">
              {trades.map((trade) => {
                const currency =
                  trade.currency ||
                  inferCurrencyFromTicker(trade.ticker, defaultCurrency);
                const realized = trade.realizedPnl ?? 0;
                const realizedPct =
                  trade.investedAmount > 0
                    ? (realized / trade.investedAmount) * 100
                    : 0;

                return (
                  <tr
                    key={trade.tradeId}
                    className="transition-colors hover:bg-[#161F30]/60"
                  >
                    <td className="px-5 py-3.5 font-semibold text-white">
                      <Link
                        href={`/analyze?ticker=${encodeURIComponent(
                          trade.ticker
                        )}`}
                        className="hover:text-[#06B6D4]"
                      >
                        {trade.ticker}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      {trade.direction === "LONG" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981]">
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          LONG
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#EF4444]">
                          <ArrowDownRight className="h-3.5 w-3.5" />
                          SHORT
                        </span>
                      )}
                    </td>
                    <td className="tabular-nums-mono px-4 py-3.5 text-right text-slate-300">
                      {formatQuantity(trade.quantity)}
                    </td>
                    <td className="tabular-nums-mono px-4 py-3.5 text-right text-slate-300">
                      {formatCurrency(trade.entryPrice, currency)}
                    </td>
                    <td className="tabular-nums-mono px-4 py-3.5 text-right text-slate-200">
                      {formatCurrency(trade.exitPrice, currency)}
                    </td>
                    <td className="tabular-nums-mono px-4 py-3.5 text-right">
                      <div
                        className={`font-semibold ${
                          realized > 0
                            ? "text-[#10B981]"
                            : realized < 0
                              ? "text-[#EF4444]"
                              : "text-slate-300"
                        }`}
                      >
                        <div>{formatSignedCurrency(realized, currency)}</div>
                        <div className="text-xs opacity-90">
                          {formatSignedPercent(realizedPct)}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeStyle(
                          trade.status
                        )}`}
                      >
                        {trade.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="tabular-nums-mono px-5 py-3.5 text-right text-xs text-slate-400">
                      {formatDateTime(trade.closedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
