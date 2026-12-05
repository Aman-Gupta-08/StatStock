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
    <section className="rounded-[12px] border border-[#1F2937] bg-[#111827]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold leading-[22px] tracking-[-0.1px] text-[#F9FAFB]">
            Open Positions
          </h2>
          <p className="text-[12px] text-[#9CA3AF]">
            Active simulated trades with live target/stop-loss bounds and
            unrealized P&amp;L.
          </p>
        </div>
        <span className="tabular-nums-mono rounded-full border border-[#1F2937] bg-[#161F30] px-3 py-1 text-[12px] font-semibold text-[#E5E7EB]">
          {trades.length} Open
        </span>
      </div>

      {loading && (
        <div className="space-y-3 p-5">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="h-12 rounded-[8px] bg-[#161F30]" />
          ))}
        </div>
      )}

      {!loading && trades.length === 0 && (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <p className="text-[14px] font-semibold text-[#F9FAFB]">
            No open paper positions
          </p>
          <p className="mt-1 max-w-md text-[13px] text-[#9CA3AF]">
            Run a walk-forward StackingClassifier prediction on any US or NSE
            stock and simulate a paper trade from the P&amp;L calculator.
          </p>
          <Link
            href="/analyze"
            className="institutional-transition mt-4 inline-flex items-center gap-1.5 rounded-[8px] bg-[#06B6D4] px-4 py-2 text-[13px] font-semibold text-[#042F2E] hover:bg-[#22D3EE]"
          >
            Open Prediction Lab
          </Link>
        </div>
      )}

      {!loading && trades.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[13px]">
            <thead className="border-b border-[#1F2937] bg-[#0D1320] text-[11px] uppercase tracking-[0.2px] text-[#9CA3AF]">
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
                    <tr className="institutional-transition hover:bg-[#161F30]">
                      <td className="tabular-nums-mono px-5 py-3.5 font-semibold text-[#F9FAFB]">
                        <Link
                          href={`/analyze?ticker=${encodeURIComponent(
                            trade.ticker
                          )}`}
                          className="institutional-transition hover:text-[#67E8F9]"
                        >
                          {trade.ticker}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        {trade.direction === "LONG" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/30 bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#6EE7B7]">
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            LONG
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#EF4444]/30 bg-[#450A0A] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#FCA5A5]">
                            <ArrowDownRight className="h-3.5 w-3.5" />
                            SHORT
                          </span>
                        )}
                      </td>
                      <td className="tabular-nums-mono px-4 py-3.5 text-right text-[#E5E7EB]">
                        {formatQuantity(trade.quantity)}
                      </td>
                      <td className="tabular-nums-mono px-4 py-3.5 text-right text-[#E5E7EB]">
                        {formatCurrency(trade.entryPrice, currency)}
                      </td>
                      <td className="tabular-nums-mono px-4 py-3.5 text-right text-[12px]">
                        <span className="text-[#10B981]">
                          TP {formatCurrency(trade.targetPrice, currency)}
                        </span>
                        <span className="mx-1.5 text-[#374151]">/</span>
                        <span className="text-[#EF4444]">
                          SL {formatCurrency(trade.stopLossPrice, currency)}
                        </span>
                      </td>
                      <td className="tabular-nums-mono px-4 py-3.5 text-right text-[#E5E7EB]">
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
                                  : "text-[#E5E7EB]"
                            }`}
                          >
                            <div>{formatSignedCurrency(pnl, currency)}</div>
                            <div className="text-[12px]">
                              {formatSignedPercent(pct)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[12px] text-[#9CA3AF]">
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
                              className="institutional-transition inline-flex items-center gap-1 rounded-[8px] bg-[#EF4444] px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-red-600 disabled:opacity-60"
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
                              className="institutional-transition inline-flex items-center rounded-[8px] border border-[#1F2937] bg-[#090D16] p-1.5 text-[#9CA3AF] hover:border-[#374151] hover:text-[#F9FAFB] disabled:opacity-60"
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
                            className="institutional-transition rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-1.5 text-[12px] font-semibold text-[#E5E7EB] hover:border-[#EF4444]/60 hover:bg-[#450A0A] hover:text-[#FCA5A5]"
                          >
                            Close Position
                          </button>
                        )}
                      </td>
                    </tr>
                    {rowError?.id === trade.tradeId && (
                      <tr>
                        <td colSpan={8} className="bg-[#450A0A] px-5 py-2">
                          <div className="flex items-center gap-2 text-[12px] text-[#FCA5A5]">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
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
