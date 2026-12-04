"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Loader2,
  X,
} from "lucide-react";
import {
  formatCurrency,
  formatQuantity,
  formatSignedCurrency,
  formatSignedPercent,
  inferCurrencyFromTicker,
} from "@/lib/formatters";
import type { CurrencyPreference, PaperTrade } from "@/types/api";

interface OpenPositionsTableProps {
  trades: PaperTrade[];
  defaultCurrency?: CurrencyPreference;
  loading?: boolean;
  onCloseTrade: (tradeId: string) => Promise<void>;
}

function computeUnrealized(trade: PaperTrade): {
  pnl: number | null;
  pct: number | null;
} {
  if (
    trade.unrealizedPnl !== undefined &&
    trade.unrealizedPnl !== null &&
    !Number.isNaN(trade.unrealizedPnl)
  ) {
    const pct =
      trade.unrealizedPnlPercent !== undefined &&
      trade.unrealizedPnlPercent !== null
        ? trade.unrealizedPnlPercent
        : trade.investedAmount > 0
          ? (trade.unrealizedPnl / trade.investedAmount) * 100
          : 0;
    return { pnl: trade.unrealizedPnl, pct };
  }

  if (
    trade.currentPrice !== undefined &&
    trade.currentPrice !== null &&
    !Number.isNaN(trade.currentPrice)
  ) {
    const diff =
      trade.direction === "LONG"
        ? trade.currentPrice - trade.entryPrice
        : trade.entryPrice - trade.currentPrice;
    const pnl = diff * trade.quantity;
    const pct =
      trade.investedAmount > 0 ? (pnl / trade.investedAmount) * 100 : 0;
    return { pnl, pct };
  }

  return { pnl: null, pct: null };
}

export function OpenPositionsTable({
  trades,
  defaultCurrency = "INR",
  loading = false,
  onCloseTrade,
}: OpenPositionsTableProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(
    null
  );

  const handleConfirmClose = async (tradeId: string) => {
    setClosingId(tradeId);
    setRowError(null);
    try {
      await onCloseTrade(tradeId);
      setConfirmingId(null);
    } catch (err) {
      setRowError({
        id: tradeId,
        message:
          err instanceof Error ? err.message : "Failed to close position",
      });
    } finally {
      setClosingId(null);
    }
  };

  return (
    <section className="rounded-xl border border-[#1F2937] bg-[#111827]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-white">Open Positions</h2>
          <p className="text-xs text-slate-400">
            Active simulated trades with live target/stop-loss bounds and
            unrealized P&amp;L.
          </p>
        </div>
        <span className="tabular-nums-mono rounded-full border border-[#1F2937] bg-[#0B0F19] px-2.5 py-1 text-xs font-medium text-slate-300">
          {trades.length} Open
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
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-200">
            No open paper positions
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            Run a walk-forward StackingClassifier prediction on any US or NSE
            stock and simulate a paper trade from the P&amp;L calculator.
          </p>
          <Link
            href="/analyze"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-[#0ea572]"
          >
            Analyze a Stock
          </Link>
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
                <th className="px-4 py-3 text-right font-medium">
                  Target / Stop-Loss
                </th>
                <th className="px-4 py-3 text-right font-medium">Invested</th>
                <th className="px-4 py-3 text-right font-medium">
                  Unrealized P&amp;L
                </th>
                <th className="px-5 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]">
              {trades.map((trade) => {
                const currency =
                  trade.currency ||
                  inferCurrencyFromTicker(trade.ticker, defaultCurrency);
                const { pnl, pct } = computeUnrealized(trade);
                const isConfirming = confirmingId === trade.tradeId;
                const isClosing = closingId === trade.tradeId;
                const pnlPositive = pnl !== null && pnl > 0;
                const pnlNegative = pnl !== null && pnl < 0;

                return (
                  <React.Fragment key={trade.tradeId}>
                    <tr className="transition-colors hover:bg-[#161F30]/60">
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
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-0.5 text-xs font-semibold text-[#10B981]">
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            LONG
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#EF4444]/30 bg-[#EF4444]/10 px-2.5 py-0.5 text-xs font-semibold text-[#EF4444]">
                            <ArrowDownRight className="h-3.5 w-3.5" />
                            SHORT
                          </span>
                        )}
                      </td>
                      <td className="tabular-nums-mono px-4 py-3.5 text-right text-slate-200">
                        {formatQuantity(trade.quantity)}
                      </td>
                      <td className="tabular-nums-mono px-4 py-3.5 text-right text-slate-200">
                        {formatCurrency(trade.entryPrice, currency)}
                      </td>
                      <td className="tabular-nums-mono px-4 py-3.5 text-right text-xs">
                        <span className="text-[#10B981]">
                          TP {formatCurrency(trade.targetPrice, currency)}
                        </span>
                        <span className="mx-1.5 text-slate-600">/</span>
                        <span className="text-[#EF4444]">
                          SL {formatCurrency(trade.stopLossPrice, currency)}
                        </span>
                      </td>
                      <td className="tabular-nums-mono px-4 py-3.5 text-right text-slate-200">
                        {formatCurrency(trade.investedAmount, currency)}
                      </td>
                      <td className="tabular-nums-mono px-4 py-3.5 text-right">
                        {pnl !== null && pct !== null ? (
                          <div
                            className={`font-semibold ${
                              pnlPositive
                                ? "text-[#10B981]"
                                : pnlNegative
                                  ? "text-[#EF4444]"
                                  : "text-slate-300"
                            }`}
                          >
                            <div>{formatSignedCurrency(pnl, currency)}</div>
                            <div className="text-xs opacity-90">
                              {formatSignedPercent(pct)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">
                            Awaiting live quote
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isClosing}
                              onClick={() =>
                                void handleConfirmClose(trade.tradeId)
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#EF4444] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-600 disabled:opacity-60"
                            >
                              {isClosing ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              Confirm
                            </button>
                            <button
                              type="button"
                              disabled={isClosing}
                              onClick={() => setConfirmingId(null)}
                              className="inline-flex items-center rounded-lg border border-[#1F2937] bg-[#0B0F19] p-1.5 text-slate-400 hover:text-white disabled:opacity-60"
                              aria-label="Cancel close position"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setRowError(null);
                              setConfirmingId(trade.tradeId);
                            }}
                            className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-[#EF4444]/60 hover:bg-[#EF4444]/10 hover:text-[#EF4444]"
                          >
                            Close Position
                          </button>
                        )}
                      </td>
                    </tr>
                    {rowError?.id === trade.tradeId && (
                      <tr>
                        <td colSpan={8} className="bg-[#EF4444]/10 px-5 py-2">
                          <div className="flex items-center gap-2 text-xs text-[#EF4444]">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{rowError.message}</span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
