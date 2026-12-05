"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Cpu,
  Minus,
  Share2,
} from "lucide-react";
import { formatCurrency, inferCurrencyFromTicker } from "@/lib/formatters";
import type { PredictionSnapshot, PredictionVerdict } from "@/types/api";

interface PredictionVerdictCardProps {
  prediction: PredictionSnapshot;
}

function verdictStyles(verdict: PredictionVerdict) {
  switch (verdict) {
    case "LIKELY_UP":
      return {
        label: "LIKELY UP",
        badge: "border-[#10B981]/40 bg-[#064E3B] text-[#6EE7B7]",
        icon: ArrowUpRight,
      };
    case "LIKELY_DOWN":
      return {
        label: "LIKELY DOWN",
        badge: "border-[#EF4444]/40 bg-[#450A0A] text-[#FCA5A5]",
        icon: ArrowDownRight,
      };
    default:
      return {
        label: "NEUTRAL",
        badge: "border-[#F59E0B]/40 bg-[#451A03] text-[#FCD34D]",
        icon: Minus,
      };
  }
}

export function PredictionVerdictCard({
  prediction,
}: PredictionVerdictCardProps) {
  const currency = inferCurrencyFromTicker(
    prediction.ticker,
    prediction.currency ?? "INR"
  );
  const upPct = Math.max(0, Math.min(100, prediction.probUp * 100));
  const downPct = Math.max(0, Math.min(100, 100 - upPct));
  const style = verdictStyles(prediction.verdict);
  const VerdictIcon = style.icon;

  return (
    <section className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-[#06B6D4]" />
          <h2 className="text-[15px] font-semibold leading-[22px] tracking-[-0.1px] text-[#F9FAFB]">
            Stacking Meta-Learner Verdict
          </h2>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold uppercase tracking-[0.2px] ${style.badge}`}
        >
          <VerdictIcon className="h-3.5 w-3.5" />
          {style.label}
        </span>
      </div>

      {/* Probability Split Bar */}
      <div className="mt-4 rounded-[8px] border border-[#1F2937] bg-[#161F30] p-3.5">
        <div className="flex items-baseline justify-between text-[12px]">
          <div>
            <span className="font-medium text-[#9CA3AF]">P(UP) </span>
            <span className="tabular-nums-mono text-[18px] font-bold text-[#10B981]">
              {upPct.toFixed(1)}%
            </span>
          </div>
          <div>
            <span className="tabular-nums-mono text-[18px] font-bold text-[#EF4444]">
              {downPct.toFixed(1)}%
            </span>
            <span className="font-medium text-[#9CA3AF]"> P(DOWN)</span>
          </div>
        </div>

        <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-[#090D16]">
          <div
            className="h-full bg-[#10B981]"
            style={{ width: `${upPct}%` }}
          />
          <div
            className="h-full bg-[#EF4444]"
            style={{ width: `${downPct}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[12px] text-[#9CA3AF]">
          <span>Walk-Forward Accuracy</span>
          <span className="tabular-nums-mono font-semibold text-[#F9FAFB]">
            {prediction.walkForwardAccuracy.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Entry / Target / Stop-Loss / R:R Metric Wells */}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-[8px] border border-[#1F2937] bg-[#161F30] p-3">
          <div className="text-[11px] font-medium uppercase tracking-[0.2px] text-[#9CA3AF]">
            Entry Anchor
          </div>
          <div className="tabular-nums-mono mt-1 text-[14px] font-semibold text-[#67E8F9]">
            {formatCurrency(prediction.entryPrice, currency)}
          </div>
        </div>

        <div className="rounded-[8px] border border-[#1F2937] bg-[#161F30] p-3">
          <div className="text-[11px] font-medium uppercase tracking-[0.2px] text-[#9CA3AF]">
            Risk : Reward
          </div>
          <div className="tabular-nums-mono mt-1 text-[14px] font-semibold text-[#FCD34D]">
            1 : {prediction.riskRewardRatio.toFixed(2)}
          </div>
        </div>

        <div className="rounded-[8px] border border-[#1F2937] bg-[#161F30] p-3">
          <div className="text-[11px] font-medium uppercase tracking-[0.2px] text-[#9CA3AF]">
            Target (TP)
          </div>
          <div className="tabular-nums-mono mt-1 text-[14px] font-semibold text-[#10B981]">
            {formatCurrency(prediction.targetPrice, currency)}
          </div>
        </div>

        <div className="rounded-[8px] border border-[#1F2937] bg-[#161F30] p-3">
          <div className="text-[11px] font-medium uppercase tracking-[0.2px] text-[#9CA3AF]">
            Stop-Loss (SL)
          </div>
          <div className="tabular-nums-mono mt-1 text-[14px] font-semibold text-[#EF4444]">
            {formatCurrency(prediction.stopLossPrice, currency)}
          </div>
        </div>
      </div>

      <Link
        href={`/?compose=1&predictionId=${encodeURIComponent(
          prediction.predictionId
        )}&ticker=${encodeURIComponent(prediction.ticker)}`}
        className="institutional-transition mt-4 flex w-full items-center justify-center gap-2 rounded-[8px] border border-[#1F2937] bg-[#161F30] px-4 py-2 text-[13px] font-semibold text-[#E5E7EB] hover:border-[#06B6D4] hover:text-[#67E8F9]"
      >
        <Share2 className="h-3.5 w-3.5" />
        Share Thesis to Community
      </Link>
    </section>
  );
}
