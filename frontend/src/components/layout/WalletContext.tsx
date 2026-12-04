"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, ApiClientError } from "@/lib/api";
import type { User, WalletSummary } from "@/types/api";

export type WalletStatus = "loading" | "ready" | "unauthenticated" | "error";

interface WalletContextValue {
  status: WalletStatus;
  user: User | null;
  wallet: WalletSummary | null;
  errorMessage: string | null;
  refreshWallet: () => Promise<void>;
}

const WalletContext = createContext<WalletContextValue>({
  status: "loading",
  user: null,
  wallet: null,
  errorMessage: null,
  refreshWallet: async () => {},
});

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<WalletStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refreshWallet = useCallback(async () => {
    setStatus((prev) => (prev === "ready" ? "ready" : "loading"));
    setErrorMessage(null);
    try {
      const data = await api.auth.me();
      setUser(data.user);
      setWallet(data.wallet);
      setStatus("ready");
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setUser(null);
        setWallet(null);
        setStatus("unauthenticated");
        return;
      }
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to load wallet summary"
      );
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void refreshWallet();
  }, [refreshWallet]);

  return (
    <WalletContext.Provider
      value={{ status, user, wallet, errorMessage, refreshWallet }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  return useContext(WalletContext);
}
