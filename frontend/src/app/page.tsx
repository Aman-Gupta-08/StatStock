import Link from "next/link";

export default function HomePage() {
  return (
    <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-6">
      <h1 className="text-xl font-semibold text-white">
        Community Analysis Feed
      </h1>
      <p className="mt-2 text-sm text-slate-400">
        Community feed implementation is scheduled for Step 5. Visit the{" "}
        <Link href="/portfolio" className="text-[#06B6D4] underline">
          Portfolio &amp; P&amp;L Tracker
        </Link>{" "}
        to manage open and closed paper positions.
      </p>
    </section>
  );
}
