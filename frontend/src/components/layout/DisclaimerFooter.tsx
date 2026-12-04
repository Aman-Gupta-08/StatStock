import React from "react";
import { ShieldAlert } from "lucide-react";

export function DisclaimerFooter() {
  return (
    <footer className="border-t border-[#1F2937] bg-[#111827]/80 px-4 py-4 text-xs text-slate-400">
      <div className="mx-auto flex max-w-7xl items-start gap-2.5 sm:items-center">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B] sm:mt-0" />
        <p>
          <strong className="font-medium text-slate-200">
            Educational &amp; Research Disclaimer:
          </strong>{" "}
          QuantPulse forecasts, probabilities, and paper-trading P&amp;L metrics
          are mathematical and statistical estimates for educational use only.
          They do not constitute SEBI-registered, SEC-registered, or licensed
          financial advice, and no real-money brokerage orders are executed.
        </p>
      </div>
    </footer>
  );
}
