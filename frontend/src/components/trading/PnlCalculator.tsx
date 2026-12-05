"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import {
  formatCurrency,
  formatQuantity,
  formatSignedCurrency,
  formatSignedPercent,
  inferCurrencyFromTicker,
} from "@/lib/formatters";
import type { PredictionSnapshot, TradeDirection } from "@/types/api";

interface PnlCalculatorProps {
  prediction: PredictionSnapshot;
}

export function PnlCalculator({ prediction }: PnlCalculatorProps) {
  const { status, wallet, refreshWallet, openAuthModal } = useAuth();
  const currency = inferCurrencyFromTicker(
    prediction.ticker,
    prediction.currency ?? wallet?.currency ?? "INR"
  );
  const availableCash = wallet?.availableCash ?? 0;

  const [direction, setDirection] = useState<TradeDirection>(
    prediction.verdict === "LIKELY_DOWN" ? "SHORT" : "LONG"
  );
  const [amountInput, setAmountInput] = useState<string>("10000");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const investedAmount = useMemo(() => {
    const parsed = Number(amountInput);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [amountInput]);

  const metrics = useMemo(() => {
    const entry = prediction.entryPrice;
    const rewardDist = Math.abs(prediction.targetPrice - entry);
    const riskDist = Math.abs(entry - prediction.stopLossPrice);
    const qty = entry > 0 && investedAmount > 0 ? investedAmount / entry : 0;

    const projectedProfit = qty * rewardDist;
    const projectedProfitPct =
      investedAmount > 0 ? (projectedProfit / investedAmount) * 100 : 0;

    const maxLoss = qty * riskDist;
    const maxLossPct =
      investedAmount > 0 ? -(maxLoss / investedAmount) * 100 : 0;

    const totalSpan = projectedProfit + maxLoss;
    const rewardShare = totalSpan > 0 ? (projectedProfit / totalSpan) * 100 : 50;
    const riskShare = 100 - rewardShare;

    return {
      qty,
      projectedProfit,
      projectedProfitPct,
      maxLoss,
      maxLossPct,
      rewardShare,
      riskShare,
    };
  }, [prediction, investedAmount]);

  const insufficientFunds =
    status === "ready" &&
    (investedAmount <= 0 || investedAmount > availableCash);

  const handleQuickFill = (fraction: number) => {
    if (availableCash <= 0) return;
    const val = Math.floor(availableCash * fraction * 100) / 100;
    setAmountInput(String(val));
    setSubmitError(null);
    setSuccessNotice(null);
  };

  const handleSimulateTrade = async () => {
    if (status !== "ready") {
      openAuthModal("login", "Sign in to simulate a paper trade.");
      return;
    }
    if (investedAmount <= 0 || investedAmount > availableCash) {
      setSubmitError("Insufficient virtual wallet funds for this trade size.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setSuccessNotice(null);
    try {
      const res = await api.trades.create({
        ticker: prediction.ticker,
        direction,
        investedAmount,
        predictionId: prediction.predictionId,
      });
      await refreshWallet();
      setSuccessNotice(
        `Opened ${res.trade.direction} paper trade: ${formatQuantity(
          res.trade.quantity
        )} shares of ${res.trade.ticker} @ ${formatCurrency(
          res.trade.entryPrice,
          currency
        )}.`
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to execute paper trade."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-[#10B981]" />
          <h2 className="text-[15px] font-semibold leading-[22px] tracking-[-0.1px] text-[#F9FAFB]">
            P&amp;L Position Calculator
          </h2>
        </div>
        <span className="tabular-nums-mono text-[12px] text-[#9CA3AF]">
          {status === "ready"
            ? `Cash: ${formatCurrency(availableCash, currency)}`
            : "Wallet locked"}
        </span>
      </div>

      {/* Direction Toggle */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setDirection("LONG")}
          className={`institutional-transition flex items-center justify-center gap-1.5 rounded-[8px] border py-2 text-[13px] font-semibold ${
            direction === "LONG"
              ? "border-[#10B981] bg-[#064E3B] text-[#6EE7B7]"
              : "border-[#1F2937] bg-[#161F30] text-[#9CA3AF] hover:border-[#374151]"
          }`}
        >
          <ArrowUpRight className="h-4 w-4" />
          LONG (BUY)
        </button>

        <button
          type="button"
          onClick={() => setDirection("SHORT")}
          className={`institutional-transition flex items-center justify-center gap-1.5 rounded-[8px] border py-2 text-[13px] font-semibold ${
            direction === "SHORT"
              ? "border-[#EF4444] bg-[#450A0A] text-[#FCA5A5]"
              : "border-[#1F2937] bg-[#161F30] text-[#9CA3AF] hover:border-[#374151]"
          }`}
        >
          <ArrowDownRight className="h-4 w-4" />
          SHORT (SELL)
        </button>
      </div>

      {/* Capital Input + Quick-Fill Chips */}
      <div className="mt-4">
        <label
          htmlFor="pnl-investment"
          className="block text-[12px] font-medium text-[#9CA3AF]"
        >
          Investment Capital ({currency})
        </label>
        <input
          id="pnl-investment"
          type="number"
          min="1"
          step="any"
          value={amountInput}
          onChange={(e) => {
            setAmountInput(e.target.value);
            setSubmitError(null);
            setSuccessNotice(null);
          }}
          className="tabular-nums-mono mt-1.5 w-full rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-2 text-[14px] font-semibold text-[#F9FAFB] focus:border-[#06B6D4] focus:outline-none"
        />

        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {[
            { label: "10%", pct: 0.1 },
            { label: "25%", pct: 0.25 },
            { label: "50%", pct: 0.5 },
            { label: "Max", pct: 1.0 },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={status !== "ready" || availableCash <= 0}
              onClick={() => handleQuickFill(chip.pct)}
              className="institutional-transition rounded-full border border-[#1F2937] bg-[#161F30] py-1 text-[11px] font-semibold text-[#E5E7EB] hover:border-[#06B6D4] disabled:opacity-40"
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live P&L Breakdown */}
      <div className="mt-4 space-y-2.5 rounded-[8px] border border-[#1F2937] bg-[#161F30] p-3.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[#9CA3AF]">Estimated Shares</span>
          <span className="tabular-nums-mono font-semibold text-[#F9FAFB]">
            {formatQuantity(metrics.qty)}
          </span>
        </div>

        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[#9CA3AF]">Projected Profit @ Target</span>
          <span className="tabular-nums-mono font-semibold text-[#10B981]">
            {formatSignedCurrency(metrics.projectedProfit, currency)} (
            {formatSignedPercent(metrics.projectedProfitPct)})
          </span>
        </div>

        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[#9CA3AF]">Max Risk @ Stop-Loss</span>
          <span className="tabular-nums-mono font-semibold text-[#EF4444]">
            {formatSignedCurrency(-metrics.maxLoss, currency)} (
            {formatSignedPercent(metrics.maxLossPct)})
          </span>
        </div>

        {/* Visual Risk-to-Reward Bar */}
        <div className="pt-1">
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#090D16]">
            <div
              className="h-full bg-[#EF4444]"
              style={{ width: `${metrics.riskShare}%` }}
            />
            <div
              className="h-full bg-[#10B981]"
              style={{ width: `${metrics.rewardShare}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-[#9CA3AF]">
            <span>Downside Risk</span>
            <span>Upside Potential</span>
          </div>
        </div>
      </div>

      {insufficientFunds && (
        <div className="mt-3 flex items-center gap-2 rounded-[8px] border border-[#EF4444]/40 bg-[#450A0A] px-3 py-2 text-[12px] text-[#FCA5A5]">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
          <span>
            {investedAmount <= 0
              ? "Enter an investment amount greater than 0."
              : `Insufficient funds (Available: ${formatCurrency(
                  availableCash,
                  currency
                )}).`}
          </span>
        </div>
      )}

      {submitError && (
        <div className="mt-3 flex items-center gap-2 rounded-[8px] border border-[#EF4444]/40 bg-[#450A0A] px-3 py-2 text-[12px] text-[#FCA5A5]">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
          <span>{submitError}</span>
        </div>
      )}

      {successNotice && (
        <div className="mt-3 space-y-1.5 rounded-[8px] border border-[#10B981]/40 bg-[#064E3B] px-3 py-2.5 text-[12px] text-[#6EE7B7]">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            <span>{successNotice}</span>
          </div>
          <Link
            href="/portfolio"
            className="inline-block font-semibold underline hover:text-white"
          >
            View in Portfolio &rarr;
          </Link>
        </div>
      )}

      <button
        type="button"
        disabled={submitting || (status === "ready" && insufficientFunds)}
        onClick={() => void handleSimulateTrade()}
        className="institutional-transition mt-4 flex w-full items-center justify-center gap-2 rounded-[8px] bg-[#06B6D4] px-4 py-2.5 text-[13px] font-semibold text-[#042F2E] hover:bg-[#22D3EE] disabled:opacity-50"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {status === "ready"
          ? `Simulate ${direction} Paper Trade`
          : "Sign In to Simulate Trade"}
      </button>
    </section>
  );
}
