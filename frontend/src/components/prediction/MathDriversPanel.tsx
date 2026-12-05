"use client";

import React from "react";
import { Sigma } from "lucide-react";
import type { MathDriver } from "@/types/api";

interface MathDriversPanelProps {
  drivers: MathDriver[];
}

function impactBadge(impact: MathDriver["impact"]) {
  switch (impact) {
    case "BULLISH":
      return "border-[#10B981]/30 bg-[#064E3B] text-[#6EE7B7]";
    case "BEARISH":
      return "border-[#EF4444]/30 bg-[#450A0A] text-[#FCA5A5]";
    default:
      return "border-[#374151] bg-[#111827] text-[#9CA3AF]";
  }
}

export function MathDriversPanel({ drivers }: MathDriversPanelProps) {
  return (
    <section className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sigma className="h-4 w-4 text-[#F59E0B]" />
          <h2 className="text-[15px] font-semibold leading-[22px] tracking-[-0.1px] text-[#F9FAFB]">
            Quantitative Signal Drivers (100% Feature Capacity)
          </h2>
        </div>
        <span className="rounded-full border border-[#1F2937] bg-[#161F30] px-2.5 py-0.5 text-[11px] font-medium text-[#9CA3AF]">
          {drivers.length} Active Signals
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {drivers.map((driver) => (
          <div
            key={driver.name}
            className="rounded-[8px] border border-[#1F2937] bg-[#161F30] p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[12px] font-semibold text-[#E5E7EB]">
                  {driver.name}
                </div>
                <div className="tabular-nums-mono mt-0.5 text-[14px] font-semibold text-[#F9FAFB]">
                  {String(driver.value)}
                </div>
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${impactBadge(
                  driver.impact
                )}`}
              >
                {driver.impact}
              </span>
            </div>
            <p className="mt-2 text-[12px] leading-[18px] text-[#9CA3AF]">
              {driver.explanation}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
