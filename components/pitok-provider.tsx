"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { connectPi, initPiSdk, type PiSession } from "../lib/pi-client";
import type { ProStatus } from "../lib/pitok-pro";
import type { Theme } from "../lib/pitok-styles";

export type Tab = "home" | "explore" | "upload" | "inbox" | "profile" | "paywall";

type PitokContextValue = {
  tab: Tab;
  setTab: (tab: Tab) => void;
  openPaywall: () => void;
  closePaywall: () => void;
  session: PiSession | null;
  connect: () => Promise<PiSession | null>;
  requireSession: () => Promise<PiSession | null>;
  logout: () => void;
  pro: ProStatus;
  setPro: (status: ProStatus) => void;
  theme: Theme;
  toggleTheme: () => void;
  toastMessage: string | null;
  showToast: (message: string) => void;
  comingSoon: () => void;
};

const NOT_PRO: ProStatus = { isPro: false, proUntil: null };
const TOAST_DURATION_MS = 2600;

const PitokContext = createContext<PitokContextValue | null>(null);

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function PitokProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<Tab>("home");
  const [returnTab, setReturnTab] = useState<Tab>("home");
  const [session, setSession] = useState<PiSession | null>(null);
  const [pro, setPro] = useState<ProStatus>(NOT_PRO);
  const [theme, setTheme] = useState<Theme>("dark");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    initPiSdk();
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = useCallback((message: string) => setToastMessage(message), []);
  const comingSoon = useCallback(() => setToastMessage("Coming soon"), []);

  const openPaywall = useCallback(() => {
    if (tab === "paywall") return;
    setReturnTab(tab);
    setTab("paywall");
  }, [tab]);

  const closePaywall = useCallback(() => setTab(returnTab), [returnTab]);

  const toggleTheme = useCallback(() => setTheme((current) => (current === "dark" ? "light" : "dark")), []);

  const connect = useCallback(async () => {
    try {
      const connection = await connectPi();
      setSession(connection.session);
      setPro(connection.status);
      setToastMessage(`Connected as ${connection.session.username}.`);
      return connection.session;
    } catch (error) {
      setToastMessage(`Pi connection failed: ${describeError(error)}`);
      return null;
    }
  }, []);

  const requireSession = useCallback(async () => session ?? connect(), [session, connect]);

  const logout = useCallback(() => {
    setSession(null);
    setPro(NOT_PRO);
    setToastMessage("Logged out.");
  }, []);

  const value = useMemo<PitokContextValue>(
    () => ({
      tab,
      setTab,
      openPaywall,
      closePaywall,
      session,
      connect,
      requireSession,
      logout,
      pro,
      setPro,
      theme,
      toggleTheme,
      toastMessage,
      showToast,
      comingSoon,
    }),
    [tab, openPaywall, closePaywall, session, connect, requireSession, logout, pro, theme, toggleTheme, toastMessage, showToast, comingSoon],
  );

  return <PitokContext.Provider value={value}>{children}</PitokContext.Provider>;
}

export function usePitok(): PitokContextValue {
  const context = useContext(PitokContext);
  if (!context) {
    throw new Error("usePitok must be used inside PitokProvider.");
  }
  return context;
}
