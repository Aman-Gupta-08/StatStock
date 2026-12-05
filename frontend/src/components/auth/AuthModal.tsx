"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Loader2, Lock, X } from "lucide-react";
import { useAuth, type AuthModalMode } from "@/context/AuthContext";
import type { CurrencyPreference } from "@/types/api";

export function AuthModal() {
  const {
    isAuthModalOpen,
    authModalMode,
    authModalReason,
    closeAuthModal,
    login,
    register,
  } = useAuth();

  const [mode, setMode] = useState<AuthModalMode>(authModalMode);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currencyPreference, setCurrencyPreference] =
    useState<CurrencyPreference>("INR");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(authModalMode);
    setError(null);
  }, [authModalMode, isAuthModalOpen]);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login({ email: email.trim(), password });
      } else {
        await register({
          username: username.trim(),
          email: email.trim(),
          password,
          currencyPreference,
        });
      }
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-[12px] border border-[#1F2937] bg-[#111827] p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#06B6D4]/30 bg-[#083344] text-[#67E8F9]">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="auth-modal-title"
                className="text-[18px] font-semibold leading-[26px] tracking-[-0.2px] text-[#F9FAFB]"
              >
                {mode === "login"
                  ? "Sign In to StatStock"
                  : "Create Paper-Trading Account"}
              </h2>
              <p className="text-[12px] text-[#9CA3AF]">
                {authModalReason ||
                  "Access your virtual wallet, paper trades, and community feed."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeAuthModal}
            className="institutional-transition rounded-[8px] border border-[#1F2937] bg-[#161F30] p-1.5 text-[#9CA3AF] hover:border-[#374151] hover:text-[#F9FAFB]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-5 grid grid-cols-2 gap-1 rounded-[8px] border border-[#1F2937] bg-[#090D16] p-1">
          {(["login", "register"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setMode(tab);
                setError(null);
              }}
              className={`institutional-transition rounded-[6px] py-1.5 text-[13px] font-semibold ${
                mode === tab
                  ? "bg-[#161F30] text-[#F9FAFB]"
                  : "text-[#9CA3AF] hover:text-[#E5E7EB]"
              }`}
            >
              {tab === "login" ? "Sign In" : "Register"}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-[8px] border border-[#EF4444]/40 bg-[#450A0A] px-3 py-2.5 text-[13px] text-[#FCA5A5]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          {mode === "register" && (
            <div>
              <label
                htmlFor="auth-username"
                className="block text-[12px] font-medium text-[#9CA3AF]"
              >
                Username
              </label>
              <input
                id="auth-username"
                type="text"
                required
                minLength={3}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="quant_analyst"
                className="mt-1.5 w-full rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-2 text-[14px] text-[#F9FAFB] placeholder-[#6B7280] focus:border-[#06B6D4] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-[12px] font-medium text-[#9CA3AF]"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="analyst@statstock.io"
              className="mt-1.5 w-full rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-2 text-[14px] text-[#F9FAFB] placeholder-[#6B7280] focus:border-[#06B6D4] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-[12px] font-medium text-[#9CA3AF]"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-[8px] border border-[#1F2937] bg-[#161F30] px-3 py-2 text-[14px] text-[#F9FAFB] placeholder-[#6B7280] focus:border-[#06B6D4] focus:outline-none"
            />
          </div>

          {mode === "register" && (
            <div>
              <span className="block text-[12px] font-medium text-[#9CA3AF]">
                Default Wallet Currency
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {(["INR", "USD"] as const).map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => setCurrencyPreference(curr)}
                    className={`institutional-transition rounded-[8px] border px-3 py-2 text-[13px] font-semibold ${
                      currencyPreference === curr
                        ? "border-[#06B6D4] bg-[#083344] text-[#67E8F9]"
                        : "border-[#1F2937] bg-[#161F30] text-[#9CA3AF] hover:border-[#374151]"
                    }`}
                  >
                    {curr === "INR" ? "INR (₹1,00,000)" : "USD ($100,000)"}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="institutional-transition flex w-full items-center justify-center gap-2 rounded-[8px] bg-[#06B6D4] px-4 py-2.5 text-[13px] font-semibold text-[#042F2E] hover:bg-[#22D3EE] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "login"
              ? "Sign In"
              : "Initialize Virtual Wallet & Join"}
          </button>
        </form>
      </div>
    </div>
  );
}
