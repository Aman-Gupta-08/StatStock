import React from "react";
import { ShieldAlert } from "lucide-react";

export function DisclaimerFooter() {
  return (
    <footer className="border-t border-[#1F2937] bg-[#0D1320] px-4 py-4 text-[12px] leading-[18px] text-[#9CA3AF] sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-[1360px] items-start gap-2.5 sm:items-center">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B] sm:mt-0" />
        <p>
          <strong className="font-semibold text-[#E5E7EB]">
            Educational &amp; Research Disclaimer:
          </strong>{" "}
          StatStock / QuantPulse probabilities, forecast cones, and paper-trading
          P&amp;L metrics are quantitative estimates for educational research only.
          They do not constitute SEBI-registered, SEC-registered, or licensed
          investment advice, and no real-money brokerage orders are executed.
        </p>
      </div>
    </footer>
  );
}
