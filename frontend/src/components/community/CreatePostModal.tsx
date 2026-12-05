"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Cpu,
  Loader2,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { formatCurrency, inferCurrencyFromTicker } from "@/lib/formatters";
import type { Post, PostStance, PredictionSnapshot } from "@/types/api";

interface CreatePostModalProps {
  isOpen: boolean;
  initialTicker?: string;
  initialPredictionId?: string;
  onClose: () => void;
  onPostCreated: (post: Post) => void;
}

export function CreatePostModal({
  isOpen,
  initialTicker = "",
  initialPredictionId = "",
  onClose,
  onPostCreated,
}: CreatePostModalProps) {
  const { status, openAuthModal } = useAuth();

  const [ticker, setTicker] = useState(initialTicker);
  const [stance, setStance] = useState<PostStance>("BULLISH");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [snapshot, setSnapshot] = useState<PredictionSnapshot | null>(null);
  const [fetchingSnapshot, setFetchingSnapshot] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (initialTicker) setTicker(initialTicker.toUpperCase());

    if (initialPredictionId) {
      setFetchingSnapshot(true);
      api.predictions
        .getById(initialPredictionId)
        .then((snap) => {
          setSnapshot(snap);
          setTicker(snap.ticker);
          setStance(snap.verdict === "LIKELY_DOWN" ? "BEARISH" : "BULLISH");
        })
        .catch(() => {
          setSnapshot(null);
        })
        .finally(() => setFetchingSnapshot(false));
    } else {
      setSnapshot(null);
    }
  }, [isOpen, initialTicker, initialPredictionId]);

  if (!isOpen) return null;

  const handleAttachPrediction = async () => {
    const clean = ticker.trim().toUpperCase();
    if (!clean) {
      setError("Enter a stock ticker before attaching a prediction snapshot.");
      return;
    }
    setFetchingSnapshot(true);
    setError(null);
    try {
      const snap = await api.predictions.run({ ticker: clean });
      setSnapshot(snap);
      setTicker(snap.ticker);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to run prediction for this ticker."
      );
    } finally {
      setFetchingSnapshot(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status !== "ready") {
      openAuthModal("login", "Sign in to publish your stock analysis thesis.");
      return;
    }

    const cleanTicker = ticker.trim().toUpperCase();
    if (!cleanTicker) {
      setError("Ticker symbol is required.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      let activeSnap = snapshot;
      if (!activeSnap || activeSnap.ticker !== cleanTicker) {
        activeSnap = await api.predictions.run({ ticker: cleanTicker });
        setSnapshot(activeSnap);
      }

      const created = await api.posts.create({
        predictionId: activeSnap.predictionId,
        ticker: activeSnap.ticker,
        stance,
        title: title.trim(),
        body: body.trim(),
      });
      setTitle("");
      setBody("");
      setSnapshot(null);
      onPostCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish post.");
    } finally {
      setSubmitting(false);
    }
  };

  const currency = snapshot
    ? inferCurrencyFromTicker(snapshot.ticker, snapshot.currency ?? "INR")
    : "INR";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-post-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[12px] border border-[#1F2937] bg-[#111827] p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="create-post-title"
              className="text-[18px] font-semibold leading-[26px] tracking-[-0.2px] text-[#F9FAFB]"
            >
              Publish Quantitative Analysis Thesis
            </h2>
            <p className="text-[12px] text-[#9CA3AF]">
              Attach an immutable StackingClassifier prediction snapshot to your
              bullish or bearish call.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="institutional-transition rounded-[8px] border border-[#1F2937] bg-[#161F30] p-1.5 text-[#9CA3AF] hover:border-[#374151] hover:text-[#F9FAFB]"
            aria-label="Close composer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-[8px] border border-[#EF4444]/40 bg-[#450A0A] px-3 py-2.5 text-[12px] text-[#FCA5A5]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={(e) => void handlePublish(e)} className="mt-4 space-y-4">
          {/* Ticker + Attach Snapshot */}
          <div>
            <label
              htmlFor="post-ticker"
              className="block text-[12px] font-medium text-[#9CA3AF]"
            >
              Stock Ticker (US or NSE/BSE)
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="post-ticker"
                type="text"
                required
                value={ticker}
                onChange={(e) => setTicker(e.target.value.toUpperCase())}
                placeholder="RELIANCE.NS or AAPL"
                className="tabular-nums-mono flex-1 rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-2 text-[13px] font-semibold uppercase text-[#F9FAFB] placeholder-[#6B7280] focus:border-[#06B6D4] focus:outline-none"
              />
              <button
                type="button"
                disabled={fetchingSnapshot || !ticker.trim()}
                onClick={() => void handleAttachPrediction()}
                className="institutional-transition inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-2 text-[12px] font-semibold text-[#67E8F9] hover:border-[#06B6D4] disabled:opacity-50"
              >
                {fetchingSnapshot ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Cpu className="h-3.5 w-3.5" />
                )}
                Attach Live Snapshot
              </button>
            </div>
          </div>

          {/* Embedded Snapshot Preview */}
          {snapshot && (
            <div className="rounded-[8px] border border-[#06B6D4]/30 bg-[#161F30] p-3.5 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="tabular-nums-mono font-semibold text-[#F9FAFB]">
                  {snapshot.ticker} &bull;{" "}
                  {formatCurrency(snapshot.currentPrice, currency)}
                </span>
                <span className="tabular-nums-mono font-semibold text-[#67E8F9]">
                  P(Up) {(snapshot.probUp * 100).toFixed(1)}% &bull; 1:
                  {snapshot.riskRewardRatio.toFixed(2)} R:R
                </span>
              </div>
              <div className="tabular-nums-mono mt-1.5 flex flex-wrap gap-3 text-[#9CA3AF]">
                <span>Entry {formatCurrency(snapshot.entryPrice, currency)}</span>
                <span className="text-[#10B981]">
                  Target {formatCurrency(snapshot.targetPrice, currency)}
                </span>
                <span className="text-[#EF4444]">
                  Stop {formatCurrency(snapshot.stopLossPrice, currency)}
                </span>
              </div>
            </div>
          )}

          {/* Stance Toggle */}
          <div>
            <span className="block text-[12px] font-medium text-[#9CA3AF]">
              Market Stance
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStance("BULLISH")}
                className={`institutional-transition flex items-center justify-center gap-1.5 rounded-[8px] border py-2 text-[13px] font-semibold ${
                  stance === "BULLISH"
                    ? "border-[#10B981] bg-[#064E3B] text-[#6EE7B7]"
                    : "border-[#1F2937] bg-[#161F30] text-[#9CA3AF]"
                }`}
              >
                <ArrowUpRight className="h-4 w-4" />
                BULLISH
              </button>
              <button
                type="button"
                onClick={() => setStance("BEARISH")}
                className={`institutional-transition flex items-center justify-center gap-1.5 rounded-[8px] border py-2 text-[13px] font-semibold ${
                  stance === "BEARISH"
                    ? "border-[#EF4444] bg-[#450A0A] text-[#FCA5A5]"
                    : "border-[#1F2937] bg-[#161F30] text-[#9CA3AF]"
                }`}
              >
                <ArrowDownRight className="h-4 w-4" />
                BEARISH
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label
              htmlFor="post-title"
              className="block text-[12px] font-medium text-[#9CA3AF]"
            >
              Thesis Headline
            </label>
            <input
              id="post-title"
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Positive OLS drift & GARCH compression support upside breakout"
              className="mt-1.5 w-full rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-2 text-[13px] text-[#F9FAFB] placeholder-[#6B7280] focus:border-[#06B6D4] focus:outline-none"
            />
          </div>

          {/* Thesis Body */}
          <div>
            <label
              htmlFor="post-body"
              className="block text-[12px] font-medium text-[#9CA3AF]"
            >
              Analytical Thesis
            </label>
            <textarea
              id="post-body"
              required
              minLength={10}
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Explain the mathematical drivers, risk/reward boundaries, and market context..."
              className="mt-1.5 w-full rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-2 text-[13px] text-[#F9FAFB] placeholder-[#6B7280] focus:border-[#06B6D4] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || fetchingSnapshot}
            className="institutional-transition flex w-full items-center justify-center gap-2 rounded-[8px] bg-[#06B6D4] px-4 py-2.5 text-[13px] font-semibold text-[#042F2E] hover:bg-[#22D3EE] disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Publish Analysis with Snapshot
          </button>
        </form>
      </div>
    </div>
  );
}
