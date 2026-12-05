"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, ApiClientError, setStoredToken } from "@/lib/api";
import type {
  LoginRequest,
  RegisterRequest,
  User,
  WalletSummary,
} from "@/types/api";

export type WalletStatus = "loading" | "ready" | "unauthenticated" | "error";
export type AuthModalMode = "login" | "register";

interface AuthContextValue {
  status: WalletStatus;
  user: User | null;
  wallet: WalletSummary | null;
  errorMessage: string | null;
  refreshWallet: () => Promise<void>;
  login: (payload: LoginRequest) => Promise<void>;
  register: (payload: RegisterRequest) => Promise<void>;
  logout: () => void;
  isAuthModalOpen: boolean;
  authModalMode: AuthModalMode;
  authModalReason: string | null;
  openAuthModal: (mode?: AuthModalMode, reason?: string) => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  status: "loading",
  user: null,
  wallet: null,
  errorMessage: null,
  refreshWallet: async () => {},
  login: async () => {},
  register: async () => {},
  logout: () => {},
  isAuthModalOpen: false,
  authModalMode: "login",
  authModalReason: null,
  openAuthModal: () => {},
  closeAuthModal: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<WalletStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");
  const [authModalReason, setAuthModalReason] = useState<string | null>(null);

  const refreshWallet = useCallback(async () => {
    setStatus((prev) => (prev === "ready" ? "ready" : "loading"));
    setErrorMessage(null);
    try {
      const data = await api.auth.me();
      setUser(data.user);
      setWallet(data.wallet);
      setStatus("ready");
    } catch (err) {
      if (
        err instanceof ApiClientError &&
        (err.status === 401 || err.status === 403)
      ) {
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

  const openAuthModal = useCallback(
    (mode: AuthModalMode = "login", reason?: string) => {
      setAuthModalMode(mode);
      setAuthModalReason(reason ?? null);
      setIsAuthModalOpen(true);
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
    setAuthModalReason(null);
  }, []);

  const login = useCallback(
    async (payload: LoginRequest) => {
      const res = await api.auth.login(payload);
      setStoredToken(res.accessToken);
      await refreshWallet();
      closeAuthModal();
    },
    [refreshWallet, closeAuthModal]
  );

  const register = useCallback(
    async (payload: RegisterRequest) => {
      const res = await api.auth.register(payload);
      setStoredToken(res.accessToken);
      await refreshWallet();
      closeAuthModal();
    },
    [refreshWallet, closeAuthModal]
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setWallet(null);
    setStatus("unauthenticated");
  }, []);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        wallet,
        errorMessage,
        refreshWallet,
        login,
        register,
        logout,
        isAuthModalOpen,
        authModalMode,
        authModalReason,
        openAuthModal,
        closeAuthModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
