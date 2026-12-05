"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { CreatePostModal } from "@/components/community/CreatePostModal";
import { PostCard } from "@/components/community/PostCard";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type { Post, PostStance } from "@/types/api";

const PRESET_TICKERS = ["RELIANCE.NS", "TCS.NS", "INFY.NS", "AAPL", "NVDA"];

function CommunityFeedInner() {
  const { status, openAuthModal } = useAuth();
  const searchParams = useSearchParams();

  const [tickerFilter, setTickerFilter] = useState("");
  const [appliedTicker, setAppliedTicker] = useState("");
  const [stanceFilter, setStanceFilter] = useState<PostStance | "">("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalPosts, setTotalPosts] = useState(0);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [composeTicker, setComposeTicker] = useState("");
  const [composePredictionId, setComposePredictionId] = useState("");

  useEffect(() => {
    const compose = searchParams.get("compose");
    const predId = searchParams.get("predictionId") || "";
    const tkr = searchParams.get("ticker") || "";
    if (compose === "1" || predId) {
      setComposePredictionId(predId);
      setComposeTicker(tkr);
      setComposerOpen(true);
    }
  }, [searchParams]);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.posts.list({
        ticker: appliedTicker || undefined,
        stance: stanceFilter,
        page,
      });
      setPosts(res.posts);
      setTotalPages(res.totalPages);
      setTotalPosts(res.total);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to load community analysis feed."
      );
    } finally {
      setLoading(false);
    }
  }, [appliedTicker, stanceFilter, page]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const handleOpenComposer = () => {
    if (status !== "ready") {
      openAuthModal("login", "Sign in to share an analysis post.");
      return;
    }
    setComposePredictionId("");
    setComposeTicker("");
    setComposerOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bento Card */}
      <section className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.4px] text-[#F9FAFB]">
              Quantitative Analysis Feed
            </h1>
            <p className="mt-1 text-[13px] text-[#9CA3AF]">
              Peer market theses anchored to immutable walk-forward
              StackingClassifier snapshots.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenComposer}
            className="institutional-transition inline-flex shrink-0 items-center justify-center gap-2 rounded-[8px] bg-[#06B6D4] px-4 py-2.5 text-[13px] font-semibold text-[#042F2E] hover:bg-[#22D3EE]"
          >
            <MessageSquarePlus className="h-4 w-4" />
            Share Analysis
          </button>
        </div>

        {/* Filter Controls */}
        <div className="mt-4 flex flex-col gap-3 border-t border-[#1F2937] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setAppliedTicker(tickerFilter.trim().toUpperCase());
            }}
            className="flex flex-1 max-w-sm items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="text"
                value={tickerFilter}
                onChange={(e) => setTickerFilter(e.target.value)}
                placeholder="Filter by ticker (e.g. RELIANCE.NS)"
                className="w-full rounded-[8px] border border-[#1F2937] bg-[#161F30] py-1.5 pl-9 pr-3 text-[13px] text-[#F9FAFB] placeholder-[#6B7280] focus:border-[#06B6D4] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="institutional-transition rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-1.5 text-[12px] font-semibold text-[#E5E7EB] hover:border-[#374151]"
            >
              Filter
            </button>
            {appliedTicker && (
              <button
                type="button"
                onClick={() => {
                  setTickerFilter("");
                  setAppliedTicker("");
                  setPage(1);
                }}
                className="text-[12px] font-medium text-[#67E8F9] hover:underline"
              >
                Clear
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { label: "ALL", value: "" },
                { label: "BULLISH", value: "BULLISH" },
                { label: "BEARISH", value: "BEARISH" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  setStanceFilter(opt.value);
                  setPage(1);
                }}
                className={`institutional-transition rounded-full border px-3 py-1 text-[12px] font-semibold ${
                  stanceFilter === opt.value
                    ? "border-[#06B6D4] bg-[#083344] text-[#67E8F9]"
                    : "border-[#1F2937] bg-[#161F30] text-[#9CA3AF] hover:border-[#374151] hover:text-[#E5E7EB]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 12-Column Bento Feed + Right Institutional Sidebar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {loading && (
            <div className="space-y-4">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5"
                >
                  <div className="h-4 w-44 rounded bg-[#161F30]" />
                  <div className="mt-3 h-6 w-3/4 rounded bg-[#161F30]" />
                  <div className="mt-3 h-20 rounded-[8px] bg-[#161F30]" />
                </div>
              ))}
            </div>
          )}

          {!loading && errorMessage && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#EF4444]/40 bg-[#450A0A] p-5 text-[13px] text-[#FCA5A5]">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadPosts()}
                className="institutional-transition inline-flex items-center gap-1.5 rounded-[8px] border border-[#EF4444]/40 bg-[#111827] px-3 py-1.5 text-[12px] font-semibold text-[#F9FAFB] hover:border-[#EF4444]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          )}

          {!loading && !errorMessage && posts.length === 0 && (
            <div className="rounded-[12px] border border-[#1F2937] bg-[#111827] px-6 py-12 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-[#06B6D4]" />
              <h2 className="mt-3 text-[18px] font-semibold text-[#F9FAFB]">
                No analysis posts found
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-[13px] text-[#9CA3AF]">
                {appliedTicker || stanceFilter
                  ? "No posts match your current ticker or stance filter."
                  : "Be the first contributor to run the StackingClassifier engine and share an evidence-backed stock thesis."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenComposer}
                  className="institutional-transition rounded-[8px] bg-[#06B6D4] px-4 py-2 text-[13px] font-semibold text-[#042F2E] hover:bg-[#22D3EE]"
                >
                  Publish First Thesis
                </button>
                <Link
                  href="/analyze"
                  className="institutional-transition rounded-[8px] border border-[#1F2937] bg-[#161F30] px-4 py-2 text-[13px] font-semibold text-[#E5E7EB] hover:border-[#374151]"
                >
                  Open Prediction Lab
                </Link>
              </div>
            </div>
          )}

          {!loading && !errorMessage && posts.length > 0 && (
            <>
              <div className="space-y-4">
                {posts.map((post) => (
                  <PostCard key={post.postId} post={post} />
                ))}
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between rounded-[12px] border border-[#1F2937] bg-[#111827] px-4 py-3 text-[12px] text-[#9CA3AF]">
                <span className="tabular-nums-mono">
                  Page {page} of {totalPages} ({totalPosts} posts)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="institutional-transition inline-flex items-center gap-1 rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-1.5 font-semibold text-[#E5E7EB] hover:border-[#374151] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="institutional-transition inline-flex items-center gap-1 rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-1.5 font-semibold text-[#E5E7EB] hover:border-[#374151] disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Bento Column: Quick Launch & Engine Architecture */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#06B6D4]" />
              <h2 className="text-[15px] font-semibold text-[#F9FAFB]">
                Launch Prediction Lab
              </h2>
            </div>
            <p className="mt-1.5 text-[12px] leading-[18px] text-[#9CA3AF]">
              Inspect candlesticks, 7-day Monte Carlo + ARIMA forecast cones,
              and calculate position P&amp;L directly.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {PRESET_TICKERS.map((sym) => (
                <Link
                  key={sym}
                  href={`/analyze?ticker=${encodeURIComponent(sym)}`}
                  className="institutional-transition tabular-nums-mono rounded-full border border-[#1F2937] bg-[#161F30] px-3 py-1 text-[12px] font-semibold text-[#E5E7EB] hover:border-[#06B6D4] hover:text-[#67E8F9]"
                >
                  {sym}
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
            <h2 className="text-[15px] font-semibold text-[#F9FAFB]">
              Stacking Engine Guarantees
            </h2>
            <ul className="mt-3 space-y-2.5 text-[12px] leading-[18px] text-[#9CA3AF]">
              <li className="rounded-[8px] border border-[#1F2937] bg-[#161F30] p-3">
                <strong className="text-[#E5E7EB]">
                  Zero Fixed Heuristic Weights:
                </strong>{" "}
                Meta-Learner optimizes LogisticRegression, RandomForest &amp;
                XGBoost combinations per ticker.
              </li>
              <li className="rounded-[8px] border border-[#1F2937] bg-[#161F30] p-3">
                <strong className="text-[#E5E7EB]">
                  Strict Chronology (TimeSeriesSplit):
                </strong>{" "}
                No future data leakage during training or evaluation.
              </li>
              <li className="rounded-[8px] border border-[#1F2937] bg-[#161F30] p-3">
                <strong className="text-[#E5E7EB]">
                  Immutable Snapshots:
                </strong>{" "}
                Every shared post preserves its exact prediction probabilities
                and Entry/TP/SL bounds.
              </li>
            </ul>
          </div>
        </aside>
      </div>

      <CreatePostModal
        isOpen={composerOpen}
        initialTicker={composeTicker}
        initialPredictionId={composePredictionId}
        onClose={() => setComposerOpen(false)}
        onPostCreated={(newPost) => {
          setPosts((prev) => [newPost, ...prev]);
          setTotalPosts((t) => t + 1);
        }}
      />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-[12px] border border-[#1F2937] bg-[#111827] p-6 text-[13px] text-[#9CA3AF]">
          Loading Community Analysis Feed...
        </div>
      }
    >
      <CommunityFeedInner />
    </Suspense>
  );
}
