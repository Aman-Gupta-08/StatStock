"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, RefreshCw, Send } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/formatters";
import type { Comment } from "@/types/api";

interface CommentSectionProps {
  postId: string;
  onCommentAdded?: () => void;
}

export function CommentSection({
  postId,
  onCommentAdded,
}: CommentSectionProps) {
  const { status, openAuthModal } = useAuth();
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadComments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await api.posts.listComments(postId);
      setComments(items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load comments."
      );
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status !== "ready") {
      openAuthModal("login", "Sign in to comment on community theses.");
      return;
    }
    const trimmed = body.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setError(null);
    try {
      const created = await api.posts.createComment(postId, { body: trimmed });
      setComments((prev) => [...prev, created]);
      setBody("");
      onCommentAdded?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add comment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-4 border-t border-[#1F2937] pt-4">
      {loading && (
        <div className="space-y-2">
          <div className="h-10 rounded-[8px] bg-[#161F30]" />
          <div className="h-10 rounded-[8px] bg-[#161F30]" />
        </div>
      )}

      {!loading && error && (
        <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[#EF4444]/40 bg-[#450A0A] px-3 py-2 text-[12px] text-[#FCA5A5]">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 text-[#EF4444]" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadComments()}
            className="inline-flex items-center gap-1 font-semibold underline"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {!loading && !error && comments.length === 0 && (
        <p className="text-[12px] text-[#9CA3AF]">
          No comments yet. Share your quantitative perspective below.
        </p>
      )}

      {!loading && comments.length > 0 && (
        <div className="space-y-2.5">
          {comments.map((comment) => (
            <div
              key={comment.commentId}
              className="rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3.5 py-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
                <span className="font-semibold text-[#E5E7EB]">
                  {comment.username || "Analyst"}
                </span>
                <span className="tabular-nums-mono">
                  {formatDateTime(comment.createdAt)}
                </span>
              </div>
              <p className="mt-1 text-[13px] leading-[18px] text-[#E5E7EB]">
                {comment.body}
              </p>
            </div>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mt-3 flex items-center gap-2"
      >
        <input
          type="text"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            status === "ready"
              ? "Add a quantitative comment..."
              : "Sign in to comment..."
          }
          className="flex-1 rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-2 text-[13px] text-[#F9FAFB] placeholder-[#6B7280] focus:border-[#06B6D4] focus:outline-none"
        />
        <button
          type="submit"
          disabled={submitting || !body.trim()}
          className="institutional-transition inline-flex items-center gap-1.5 rounded-[8px] bg-[#06B6D4] px-3 py-2 text-[12px] font-semibold text-[#042F2E] hover:bg-[#22D3EE] disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          Post
        </button>
      </form>
    </div>
  );
}
