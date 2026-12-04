import Link from "next/link";

export default function AnalyzePage() {
  return (
    <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-6">
      <h1 className="text-xl font-semibold text-white">
        Prediction Lab &amp; P&amp;L Calculator
      </h1>
      <p className="mt-2 text-sm text-slate-400">
        Interactive chart and prediction lab are not implemented in this step.
        View your simulated positions on{" "}
        <Link href="/portfolio" className="text-[#06B6D4] underline">
          Portfolio &amp; P&amp;L Tracker
        </Link>
        .
      </p>
    </section>
  );
}
