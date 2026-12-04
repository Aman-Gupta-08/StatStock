"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Lock,
  RefreshCw,
} from "lucide-react";
import { useWallet } from "@/components/layout/WalletContext";
import { ClosedTradesHistory } from "@/components/portfolio/ClosedTradesHistory";
import { OpenPositionsTable } from "@/components/portfolio/OpenPositionsTable";
import { PortfolioSummaryCards } from "@/components/portfolio/PortfolioSummaryCards";
import { api, ApiClientError } from "@/lib/api";
import { formatSignedCurrency } from "@/lib/formatters";
import type { PaperTrade, PortfolioMetrics } from "@/types/api";

function computeFallbackMetrics(
  trades: PaperTrade[],
  availableCash: number,
  currency: "INR" | "USD"
): PortfolioMetrics {
  const openTrades = trades.filter((t) => t.status === "OPEN");
  const closedTrades = trades.filter((t) => t.status !== "OPEN");

  const investedAmount = openTrades.reduce(
    (sum, t) => sum + t.investedAmount,
    0
  );
  const unrealizedPnl = openTrades.reduce((sum, t) => {
    if (t.unrealizedPnl !== undefined && t.unrealizedPnl !== null) {
      return sum + t.unrealizedPnl;
    }
    if (t.currentPrice !== undefined && t.currentPrice !== null) {
      const diff =
        t.direction === "LONG"
          ? t.currentPrice - t.entryPrice
          : t.entryPrice - t.currentPrice;
      return sum + diff * t.quantity;
    }
    return sum;
  }, 0);

  const openPositionsValue = investedAmount + unrealizedPnl;
  const realizedPnl = closedTrades.reduce(
    (sum, t) => sum + (t.realizedPnl ?? 0),
    0
  );
  const winningTrades = closedTrades.filter(
    (t) => (t.realizedPnl ?? 0) > 0
  ).length;
  const totalClosedTrades = closedTrades.length;
  const winRate =
    totalClosedTrades > 0 ? (winningTrades / totalClosedTrades) * 100 : 0;

  return {
    availableCash,
    investedAmount,
    openPositionsValue,
    totalPortfolioValue: availableCash + openPositionsValue,
    realizedPnl,
    unrealizedPnl,
    winRate,
    winningTrades,
    totalClosedTrades,
    currency,
  };
}

export default function PortfolioPage() {
  const { wallet, user, refreshWallet } = useWallet();
  const [trades, setTrades] = useState<PaperTrade[]>([]);
  const [serverMetrics, setServerMetrics] = useState<PortfolioMetrics | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const loadTrades = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    setUnauthenticated(false);
    try {
      const data = await api.trades.list();
      setTrades(data.trades ?? []);
      setServerMetrics(data.metrics ?? null);
    } catch (err) {
      if (
        err instanceof ApiClientError &&
        (err.status === 401 || err.status === 403)
      ) {
        setUnauthenticated(true);
        setTrades([]);
        setServerMetrics(null);
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Unable to load portfolio trades."
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTrades();
  }, [loadTrades]);

  const handleCloseTrade = useCallback(
    async (tradeId: string) => {
      const result = await api.trades.close(tradeId);
      const closedTrade = result.trade;
      const currency =
        closedTrade.currency === "USD" || user?.currencyPreference === "USD"
          ? "USD"
          : "INR";
      const pnlText = formatSignedCurrency(
        closedTrade.realizedPnl ?? 0,
        currency
      );
      setStatusNotice(
        `Closed ${closedTrade.ticker} (${closedTrade.direction}) — Realized P&L: ${pnlText}`
      );
      await Promise.all([loadTrades(), refreshWallet()]);
    },
    [loadTrades, refreshWallet, user?.currencyPreference]
  );

  const defaultCurrency = useMemo<"INR" | "USD">(
    () =>
      wallet?.currency === "USD" || user?.currencyPreference === "USD"
        ? "USD"
        : "INR",
    [wallet?.currency, user?.currencyPreference]
  );

  const metrics = useMemo(() => {
    if (serverMetrics) return serverMetrics;
    if (loading || unauthenticated || errorMessage) return null;
    return computeFallbackMetrics(
      trades,
      wallet?.availableCash ?? user?.virtualBalance ?? 0,
      defaultCurrency
    );
  }, [
    serverMetrics,
    loading,
    unauthenticated,
    errorMessage,
    trades,
    wallet?.availableCash,
    user?.virtualBalance,
    defaultCurrency,
  ]);

  const openTrades = useMemo(
    () => trades.filter((t) => t.status === "OPEN"),
    [trades]
  );
  const closedTrades = useMemo(
    () => trades.filter((t) => t.status !== "OPEN"),
    [trades]
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1F2937] bg-[#111827] text-[#06B6D4]">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-white sm:text-2xl">
              Portfolio &amp; P&amp;L Tracker
            </h1>
            <p className="text-xs text-slate-400">
              Monitor open paper positions, realize profit/loss, and audit your
              closed trade win rate.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setStatusNotice(null);
            void Promise.all([loadTrades(), refreshWallet()]);
          }}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-[#1F2937] bg-[#111827] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-[#161F30] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Portfolio
        </button>
      </div>

      {/* Closure Confirmation Banner */}
      {statusNotice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm text-[#10B981]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-xs underline hover:text-emerald-300"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Unauthenticated State */}
      {unauthenticated && (
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-8 text-center">
          <Lock className="mx-auto h-8 w-8 text-[#F59E0B]" />
          <h2 className="mt-3 text-base font-semibold text-white">
            Sign in to view your Virtual Portfolio
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">
            Your simulated cash balance, open paper positions, and realized P&amp;L
            ledger are tied to your QuantPulse account.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Link
              href="/analyze"
              className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-600"
            >
              Go to Prediction Lab
            </Link>
          </div>
        </div>
      )}

      {/* Error State */}
      {errorMessage && !unauthenticated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#EF4444]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadTrades()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EF4444]/40 bg-[#0B0F19] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#161F30]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Portfolio KPIs + Tables */}
      {!unauthenticated && !errorMessage && (
        <>
          <PortfolioSummaryCards metrics={metrics} loading={loading} />
          <OpenPositionsTable
            trades={openTrades}
            defaultCurrency={defaultCurrency}
            loading={loading}
            onCloseTrade={handleCloseTrade}
          />
          <ClosedTradesHistory
            trades={closedTrades}
            defaultCurrency={defaultCurrency}
            loading={loading}
          />
        </>
      )}
    </div>
  );
}
