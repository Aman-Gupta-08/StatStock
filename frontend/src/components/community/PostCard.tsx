"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  MessageSquare,
  ThumbsUp,
  User,
} from "lucide-react";
import { CommentSection } from "@/components/community/CommentSection";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import {
  formatCurrency,
  formatDateTime,
  inferCurrencyFromTicker,
} from "@/lib/formatters";
import type { Post } from "@/types/api";

interface PostCardProps {
  post: Post;
}

export function PostCard({ post }: PostCardProps) {
  const { status, openAuthModal } = useAuth();
  const [upvoteCount, setUpvoteCount] = useState(post.upvoteCount);
  const [hasUpvoted, setHasUpvoted] = useState(Boolean(post.hasUpvoted));
  const [upvoting, setUpvoting] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentCount, setCommentCount] = useState(post.commentCount ?? 0);

  const prediction = post.prediction;
  const currency = inferCurrencyFromTicker(
    post.ticker,
    prediction?.currency ?? "INR"
  );

  const handleToggleUpvote = async () => {
    if (status !== "ready") {
      openAuthModal("login", "Sign in to upvote community analyses.");
      return;
    }
    if (upvoting) return;
    setUpvoting(true);
    try {
      const res = await api.posts.toggleUpvote(post.postId);
      setUpvoteCount(res.upvoteCount);
      setHasUpvoted(res.hasUpvoted);
    } catch {
      // Keep prior state if request fails
    } finally {
      setUpvoting(false);
    }
  };

  return (
    <article className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1F2937] bg-[#161F30] px-2.5 py-0.5 text-[12px] font-medium text-[#E5E7EB]">
            <User className="h-3 w-3 text-[#06B6D4]" />
            {post.username || "Quant Analyst"}
          </span>

          <span className="tabular-nums-mono rounded-full border border-[#1F2937] bg-[#090D16] px-2.5 py-0.5 text-[12px] font-semibold uppercase text-[#67E8F9]">
            {post.ticker}
          </span>

          {post.stance === "BULLISH" ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/30 bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#6EE7B7]">
              <ArrowUpRight className="h-3 w-3" />
              BULLISH
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#EF4444]/30 bg-[#450A0A] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#FCA5A5]">
              <ArrowDownRight className="h-3 w-3" />
              BEARISH
            </span>
          )}
        </div>

        <span className="tabular-nums-mono text-[11px] text-[#9CA3AF]">
          {formatDateTime(post.createdAt)}
        </span>
      </div>

      {/* Title & Thesis */}
      <h3 className="mt-3 text-[18px] font-semibold leading-[26px] tracking-[-0.2px] text-[#F9FAFB]">
        {post.title}
      </h3>
      <p className="mt-2 whitespace-pre-line text-[14px] leading-[20px] text-[#E5E7EB]">
        {post.body}
      </p>

      {/* Immutable Prediction Snapshot Card */}
      {prediction && (
        <div className="mt-4 rounded-[8px] border border-[#1F2937] bg-[#161F30] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.2px] text-[#9CA3AF]">
                Attached Immutable Snapshot
              </span>
              <span
                className={`tabular-nums-mono rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  prediction.probUp >= 0.55
                    ? "bg-[#064E3B] text-[#6EE7B7]"
                    : prediction.probDown >= 0.55
                      ? "bg-[#450A0A] text-[#FCA5A5]"
                      : "bg-[#451A03] text-[#FCD34D]"
                }`}
              >
                P(UP) {(prediction.probUp * 100).toFixed(1)}% / P(DOWN){" "}
                {(prediction.probDown * 100).toFixed(1)}%
              </span>
            </div>

            <Link
              href={`/analyze?ticker=${encodeURIComponent(
                post.ticker
              )}&predictionId=${encodeURIComponent(prediction.predictionId)}`}
              className="institutional-transition inline-flex items-center gap-1 text-[12px] font-semibold text-[#67E8F9] hover:text-[#22D3EE]"
            >
              Open in Prediction Lab
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-[6px] border border-[#1F2937] bg-[#090D16] px-3 py-2">
              <div className="text-[11px] text-[#9CA3AF]">Entry</div>
              <div className="tabular-nums-mono mt-0.5 text-[13px] font-semibold text-[#67E8F9]">
                {formatCurrency(prediction.entryPrice, currency)}
              </div>
            </div>
            <div className="rounded-[6px] border border-[#1F2937] bg-[#090D16] px-3 py-2">
              <div className="text-[11px] text-[#9CA3AF]">Target</div>
              <div className="tabular-nums-mono mt-0.5 text-[13px] font-semibold text-[#10B981]">
                {formatCurrency(prediction.targetPrice, currency)}
              </div>
            </div>
            <div className="rounded-[6px] border border-[#1F2937] bg-[#090D16] px-3 py-2">
              <div className="text-[11px] text-[#9CA3AF]">Stop-Loss</div>
              <div className="tabular-nums-mono mt-0.5 text-[13px] font-semibold text-[#EF4444]">
                {formatCurrency(prediction.stopLossPrice, currency)}
              </div>
            </div>
            <div className="rounded-[6px] border border-[#1F2937] bg-[#090D16] px-3 py-2">
              <div className="text-[11px] text-[#9CA3AF]">Risk : Reward</div>
              <div className="tabular-nums-mono mt-0.5 text-[13px] font-semibold text-[#FCD34D]">
                1 : {prediction.riskRewardRatio.toFixed(2)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => void handleToggleUpvote()}
          disabled={upvoting}
          className={`institutional-transition inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold ${
            hasUpvoted
              ? "border-[#06B6D4] bg-[#083344] text-[#67E8F9]"
              : "border-[#1F2937] bg-[#161F30] text-[#E5E7EB] hover:border-[#374151]"
          }`}
        >
          <ThumbsUp className="h-3.5 w-3.5" />
          <span className="tabular-nums-mono">{upvoteCount}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowComments((v) => !v)}
          className="institutional-transition inline-flex items-center gap-1.5 rounded-full border border-[#1F2937] bg-[#161F30] px-3 py-1 text-[12px] font-semibold text-[#E5E7EB] hover:border-[#374151]"
        >
          <MessageSquare className="h-3.5 w-3.5 text-[#9CA3AF]" />
          <span className="tabular-nums-mono">{commentCount}</span>
          <span>{showComments ? "Hide" : "Comments"}</span>
        </button>
      </div>

      {showComments && (
        <CommentSection
          postId={post.postId}
          onCommentAdded={() => setCommentCount((c) => c + 1)}
        />
      )}
    </article>
  );
}
