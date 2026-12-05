"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Clock,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import { StockForecastChart } from "@/components/charts/StockForecastChart";
import { MathDriversPanel } from "@/components/prediction/MathDriversPanel";
import { PredictionVerdictCard } from "@/components/prediction/PredictionVerdictCard";
import { PnlCalculator } from "@/components/trading/PnlCalculator";
import { api } from "@/lib/api";
import {
  formatCurrency,
  formatDateTime,
  inferCurrencyFromTicker,
} from "@/lib/formatters";
import type { PredictionSnapshot, StockSearchItem } from "@/types/api";

const QUICK_TICKERS = ["RELIANCE.NS", "TCS.NS", "INFY.NS", "AAPL", "NVDA"];

function AnalyzeLabInner() {
  const searchParams = useSearchParams();
  const initialTicker = searchParams.get("ticker") || "";
  const initialPredictionId = searchParams.get("predictionId") || "";

  const [query, setQuery] = useState(initialTicker);
  const [suggestions, setSuggestions] = useState<StockSearchItem[]>([]);
  const [prediction, setPrediction] = useState<PredictionSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runPrediction = useCallback(async (tickerSymbol: string) => {
    const clean = tickerSymbol.trim().toUpperCase();
    if (!clean) return;
    setQuery(clean);
    setSuggestions([]);
    setLoading(true);
    setErrorMessage(null);
    try {
      const result = await api.predictions.run({ ticker: clean });
      setPrediction(result);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : `Unable to generate mathematical forecast for ${clean}.`
      );
      setPrediction(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialPredictionId) {
      setLoading(true);
      setErrorMessage(null);
      api.predictions
        .getById(initialPredictionId)
        .then((res) => {
          setPrediction(res);
          setQuery(res.ticker);
        })
        .catch(() => {
          if (initialTicker) {
            void runPrediction(initialTicker);
          }
        })
        .finally(() => setLoading(false));
    } else if (initialTicker) {
      void runPrediction(initialTicker);
    }
  }, [initialPredictionId, initialTicker, runPrediction]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || (prediction && trimmed.toUpperCase() === prediction.ticker)) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      api.stocks
        .search(trimmed)
        .then((items) => setSuggestions(items.slice(0, 6)))
        .catch(() => setSuggestions([]));
    }, 280);
    return () => clearTimeout(timer);
  }, [query, prediction]);

  const currency = prediction
    ? inferCurrencyFromTicker(prediction.ticker, prediction.currency ?? "INR")
    : "INR";

  return (
    <div className="space-y-6">
      {/* Top Search & Quick Ticker Bento Header */}
      <section className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#06B6D4]/40 bg-[#083344] text-[#67E8F9]">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.4px] text-[#F9FAFB]">
                Quantitative Prediction Lab
              </h1>
              <p className="text-[13px] text-[#9CA3AF]">
                2,000-path Monte Carlo GBM, ARIMA, GARCH(1,1) &amp; zero-fixed-weight
                StackingClassifier Meta-Learner.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runPrediction(query);
            }}
            className="relative flex w-full max-w-md items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search US or NSE ticker (e.g. RELIANCE.NS, AAPL)"
                className="w-full rounded-[8px] border border-[#1F2937] bg-[#161F30] py-2 pl-9 pr-3 text-[13px] text-[#F9FAFB] placeholder-[#6B7280] focus:border-[#06B6D4] focus:outline-none"
              />
              {suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-[8px] border border-[#1F2937] bg-[#111827]">
                  {suggestions.map((item) => (
                    <button
                      key={item.ticker}
                      type="button"
                      onClick={() => void runPrediction(item.ticker)}
                      className="institutional-transition flex w-full items-center justify-between px-3 py-2 text-left text-[12px] hover:bg-[#161F30]"
                    >
                      <div>
                        <span className="tabular-nums-mono font-semibold text-[#F9FAFB]">
                          {item.ticker}
                        </span>
                        <span className="ml-2 text-[#9CA3AF]">
                          {item.companyName}
                        </span>
                      </div>
                      <span className="rounded-full border border-[#1F2937] bg-[#090D16] px-2 py-0.5 text-[10px] font-medium text-[#67E8F9]">
                        {item.exchange || item.currency}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="institutional-transition inline-flex shrink-0 items-center gap-1.5 rounded-[8px] bg-[#06B6D4] px-4 py-2 text-[13px] font-semibold text-[#042F2E] hover:bg-[#22D3EE] disabled:opacity-50"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Run Engine
            </button>
          </form>
        </div>

        {/* Quick-Select Ticker Chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-medium text-[#9CA3AF]">
            Quick Presets:
          </span>
          {QUICK_TICKERS.map((sym) => {
            const active = prediction?.ticker === sym;
            return (
              <button
                key={sym}
                type="button"
                disabled={loading}
                onClick={() => void runPrediction(sym)}
                className={`institutional-transition tabular-nums-mono rounded-full border px-3 py-1 text-[12px] font-semibold ${
                  active
                    ? "border-[#06B6D4] bg-[#083344] text-[#67E8F9]"
                    : "border-[#1F2937] bg-[#161F30] text-[#E5E7EB] hover:border-[#374151]"
                }`}
              >
                {sym}
              </button>
            );
          })}
        </div>
      </section>

      {/* Loading State */}
      {loading && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-[480px] rounded-[12px] border border-[#1F2937] bg-[#111827] p-5 lg:col-span-8">
            <div className="h-5 w-60 rounded bg-[#161F30]" />
            <div className="mt-4 h-[390px] rounded-[8px] bg-[#161F30]" />
          </div>
          <div className="space-y-6 lg:col-span-4">
            <div className="h-64 rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
              <div className="h-5 w-44 rounded bg-[#161F30]" />
              <div className="mt-4 h-36 rounded-[8px] bg-[#161F30]" />
            </div>
            <div className="h-64 rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
              <div className="h-5 w-40 rounded bg-[#161F30]" />
              <div className="mt-4 h-36 rounded-[8px] bg-[#161F30]" />
            </div>
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && errorMessage && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#EF4444]/40 bg-[#450A0A] p-5 text-[13px] text-[#FCA5A5]">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#EF4444]" />
            <div>
              <div className="font-semibold text-[#F9FAFB]">
                Market Data / Prediction Error
              </div>
              <div className="mt-0.5">{errorMessage}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void runPrediction(query || "RELIANCE.NS")}
            className="institutional-transition inline-flex items-center gap-1.5 rounded-[8px] border border-[#EF4444]/40 bg-[#111827] px-3.5 py-2 text-[12px] font-semibold text-[#F9FAFB] hover:border-[#EF4444]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Empty Initial State */}
      {!loading && !errorMessage && !prediction && (
        <div className="rounded-[12px] border border-[#1F2937] bg-[#111827] px-6 py-14 text-center">
          <BarChart3 className="mx-auto h-10 w-10 text-[#06B6D4]" />
          <h2 className="mt-3 text-[18px] font-semibold text-[#F9FAFB]">
            Select a Stock Ticker to Run the Quantitative Engine
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-[13px] text-[#9CA3AF]">
            Choose a preset chip above or search any US (`AAPL`, `NVDA`) or
            Indian NSE (`RELIANCE.NS`, `TCS.NS`) ticker to render the
            candlestick chart, 7-day Monte Carlo forecast cone, and P&amp;L
            simulator.
          </p>
        </div>
      )}

      {/* Active Prediction 12-Column Bento Grid */}
      {!loading && !errorMessage && prediction && (
        <>
          {/* Ticker Price & Cache Timestamp Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#1F2937] bg-[#111827] px-5 py-3.5">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="tabular-nums-mono text-[24px] font-bold tracking-[-0.4px] text-[#F9FAFB]">
                {prediction.ticker}
              </span>
              {prediction.companyName && (
                <span className="text-[14px] text-[#9CA3AF]">
                  {prediction.companyName}
                </span>
              )}
              <span className="tabular-nums-mono text-[24px] font-bold text-[#67E8F9]">
                {formatCurrency(prediction.currentPrice, currency)}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-[#1F2937] bg-[#161F30] px-3 py-1 text-[12px] text-[#9CA3AF]">
              <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>
                Market Snapshot:{" "}
                {formatDateTime(prediction.lastFetchedAt || prediction.createdAt)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <StockForecastChart
                ticker={prediction.ticker}
                currency={currency}
                ohlcv={prediction.ohlcv ?? []}
                forecastCone={prediction.forecastConeJson}
                entryPrice={prediction.entryPrice}
                targetPrice={prediction.targetPrice}
                stopLossPrice={prediction.stopLossPrice}
              />
              <MathDriversPanel drivers={prediction.mathDriversJson} />
            </div>

            <div className="space-y-6 lg:col-span-4">
              <PredictionVerdictCard prediction={prediction} />
              <PnlCalculator prediction={prediction} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function AnalyzePage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-[12px] border border-[#1F2937] bg-[#111827] p-6 text-[13px] text-[#9CA3AF]">
          Loading Prediction Lab...
        </div>
      }
    >
      <AnalyzeLabInner />
    </Suspense>
  );
}
