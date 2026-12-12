"use client";

import { useCallback, useEffect, useState } from "react";
import { BottomNav, type Tab } from "./bottom-nav";
import { HomeFeed } from "./home-feed";
import { Onboarding } from "./onboarding";
import { ProfileScreen } from "./profile-screen";
import { UploadFlow } from "./upload-flow";
import { errorText } from "../lib/errors";
import { getMessages, type Lang } from "../lib/i18n";
import { connectPi, initPiSdk, type PiSession } from "../lib/pi-client";
import {
  hasSeenOnboarding,
  markOnboardingSeen,
  readLanguagePreference,
  saveLanguagePreference,
} from "../lib/preferences";

const NOTICE_DURATION_MS = 4000;

export function PiTokApp() {
  const [lang, setLang] = useState<Lang>("en");
  const [isReady, setIsReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [tab, setTab] = useState<Tab>("home");
  const [session, setSession] = useState<PiSession | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const t = getMessages(lang);

  useEffect(() => {
    initPiSdk();
    setLang(readLanguagePreference());
    setNeedsOnboarding(!hasSeenOnboarding());
    setIsReady(true);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const changeLanguage = (nextLang: Lang) => {
    setLang(nextLang);
    saveLanguagePreference(nextLang);
  };

  const ensureSession = useCallback(async (): Promise<PiSession | null> => {
    if (session) return session;
    if (isLoggingIn) return null;

    setIsLoggingIn(true);
    try {
      const connected = await connectPi();
      setSession(connected);
      setNotice(t.loggedIn(connected.username));
      return connected;
    } catch (error) {
      setNotice(`${t.loginFailed}: ${errorText(error)}`);
      return null;
    } finally {
      setIsLoggingIn(false);
    }
  }, [session, isLoggingIn, t]);

  const updateSession = useCallback((patch: Partial<PiSession>) => {
    setSession((current) => (current ? { ...current, ...patch } : current));
  }, []);

  const logout = () => {
    setSession(null);
    setTab("home");
    setNotice(t.loggedOut);
  };

  const finishOnboarding = () => {
    markOnboardingSeen();
    setNeedsOnboarding(false);
  };

  if (!isReady) {
    return <div className="h-dvh bg-background" />;
  }

  if (needsOnboarding) {
    return (
      <Onboarding t={t} lang={lang} onLanguageChange={changeLanguage} onFinish={finishOnboarding} />
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {tab === "home" && (
          <HomeFeed
            t={t}
            lang={lang}
            onLanguageChange={changeLanguage}
            session={session}
            isLoggingIn={isLoggingIn}
            ensureSession={ensureSession}
            notify={setNotice}
          />
        )}
        {tab === "upload" && (
          <UploadFlow
            t={t}
            session={session}
            ensureSession={ensureSession}
            onPosted={() => {
              setTab("home");
              setNotice(t.upload.posted);
            }}
          />
        )}
        {tab === "profile" && (
          <ProfileScreen
            t={t}
            lang={lang}
            onLanguageChange={changeLanguage}
            session={session}
            ensureSession={ensureSession}
            updateSession={updateSession}
            notify={setNotice}
            onLogout={logout}
          />
        )}
        <p
          role="status"
          aria-live="polite"
          className={
            notice
              ? "absolute inset-x-3 bottom-3 z-30 rounded-2xl bg-surface p-4 text-center text-lg font-bold"
              : "sr-only"
          }
        >
          {notice}
        </p>
      </main>
      <BottomNav
        tab={tab}
        labels={{ home: t.tabs.home, upload: t.tabs.post, profile: t.tabs.profile }}
        onChange={setTab}
      />
    </div>
  );
}
