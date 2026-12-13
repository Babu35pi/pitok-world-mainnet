"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Home as HomeIcon, Languages, Plus, UserRound } from "lucide-react";
import { CreatorPanel } from "../components/creator-panel";
import { OnboardingCard } from "../components/onboarding-card";
import { ProfileScreen } from "../components/profile-screen";
import { ProCard } from "../components/pro-card";
import { UploadCard } from "../components/upload-card";
import { VideoFeed } from "../components/video-feed";
import { connectPi, initPiSdk, isPiBrowser, payForPro, PaymentCancelledError, type PiSession } from "../lib/pi-client";
import type { ProStatus } from "../lib/pitok-pro";

const NOT_PRO: ProStatus = { isPro: false, proUntil: null };
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));
type Screen = "home" | "upload" | "profile";

const homeCopy = {
  en: { eyebrow: "SHORT VIDEOS · PI COMMUNITY", title: "Watch. Post. Earn.", description: "Discover videos, share yours, and support creators.", login: "Continue with Pi", connecting: "Connecting to Pi…", loginHint: "One tap with your Pi account.", outside: "Open in Pi Browser to connect", home: "Home", post: "Post", profile: "Profile" },
  sw: { eyebrow: "VIDEO FUPI · JAMII YA PI", title: "Tazama. Chapisha. Pata.", description: "Gundua video, shiriki zako, na uwasaidie wabunifu.", login: "Endelea kwa Pi", connecting: "Inaunganisha na Pi…", loginHint: "Gusa mara moja kwa akaunti yako ya Pi.", outside: "Fungua Pi Browser ili kuunganisha", home: "Nyumbani", post: "Chapisha", profile: "Wasifu" },
} as const;

export default function Home() {
  const [session, setSession] = useState<PiSession | null>(null);
  const [pro, setPro] = useState<ProStatus>(NOT_PRO);
  const [isProBusy, setIsProBusy] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [piSdkAvailable, setPiSdkAvailable] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<"info" | "error">("info");
  const [screen, setScreen] = useState<Screen>("home");
  const [language, setLanguage] = useState<"en" | "sw">("en");

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const initialize = () => {
      if (cancelled) return;
      if (!isPiBrowser()) {
        setPiSdkAvailable(false);
        return;
      }
      try {
        if (initPiSdk()) {
          setPiSdkAvailable(isPiBrowser());
          return;
        }
      } catch {
        setPiSdkAvailable(false);
      }
      attempts += 1;
      if (attempts < 50) timer = setTimeout(initialize, 100);
    };
    initialize();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => setMessage(null), 5_000);
    return () => clearTimeout(timeout);
  }, [message]);

  const connect = async (): Promise<PiSession | null> => {
    if (connecting) return null;
    setConnecting(true);
    setMessage(null);
    try {
      const connection = await connectPi();
      setSession(connection.session);
      setPro(connection.status);
      setMessageTone("info");
      setMessage(`Connected as ${connection.session.username}.`);
      return connection.session;
    } catch (error) {
      setMessageTone("error");
      setMessage(errorText(error));
      return null;
    } finally {
      setConnecting(false);
    }
  };

  const showMessage = (text: string) => {
    setMessageTone("info");
    setMessage(text);
  };

  const goPro = async () => {
    if (pro.isPro) return setMessage("Your Pro membership is active.");
    setIsProBusy(true);
    setMessage(null);
    try {
      const active = session ?? await connect();
      if (!active) return;
      const status = await payForPro(active.accessToken);
      setPro(status);
      setMessage("PiTok Pro is active for 30 days. Renewal is manual.");
    } catch (error) {
      setMessage(error instanceof PaymentCancelledError ? "Pi payment cancelled." : `Payment failed: ${errorText(error)}`);
    } finally {
      setIsProBusy(false);
    }
  };

  const copy = homeCopy[language];
  const navItems: { id: Screen; label: string; icon: typeof HomeIcon }[] = [
    { id: "home", label: copy.home, icon: HomeIcon },
    { id: "upload", label: copy.post, icon: Plus },
    { id: "profile", label: copy.profile, icon: UserRound },
  ];

  return (
    <main className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="PiTok home"><span className="brand-mark">P</span><span>pitok<span className="brand-period">.</span></span></Link>
        <div className="top-actions">
          <button type="button" className="language-button" onClick={() => setLanguage(language === "en" ? "sw" : "en")} aria-label={language === "en" ? "Switch language to Swahili" : "Switch language to English"}><Languages size={18} aria-hidden="true" /> {language === "en" ? "English / Kiswahili" : "Kiswahili / English"}</button>
          {session && <button type="button" className="account-chip" onClick={() => setScreen("profile")} aria-label={`Open profile for ${session.username}`}><span className="account-dot" /> @{session.username}</button>}
        </div>
      </header>

      {screen === "home" && <>
        <section className="welcome-strip" aria-labelledby="welcome-title">
          <div className="welcome-copy"><p className="eyebrow">{copy.eyebrow}</p><h1 id="welcome-title">{copy.title}</h1><p>{copy.description}</p></div>
          {!session && <div className="login-callout"><button type="button" className="button pi-login-button" onClick={() => void connect()} disabled={connecting}><span className="pi-login-mark" aria-hidden="true">π</span>{connecting ? copy.connecting : copy.login}</button><p>{piSdkAvailable ? copy.loginHint : copy.outside}</p></div>}
        </section>
        <OnboardingCard language={language} />
        <div className="content-grid"><div className="primary-column"><VideoFeed accessToken={session?.accessToken ?? null} sort="recent" category={null} search="" language={language} onRequireAuth={connect} onMessage={showMessage} /></div></div>
      </>}

      {screen === "upload" && <section className="screen-content"><p className="eyebrow">{language === "en" ? "YOUR NEXT VIDEO" : "VIDEO YAKO INAYOFUATA"}</p><h1 className="screen-title">{language === "en" ? "Post a video" : "Chapisha video"}</h1><UploadCard accessToken={session?.accessToken ?? null} isPro={pro.isPro} language={language} /></section>}
      {screen === "profile" && <section className="screen-content"><ProfileScreen accessToken={session?.accessToken ?? null} username={session?.username ?? null} language={language} piSdkAvailable={piSdkAvailable} connecting={connecting} onConnect={() => void connect()} onLogout={() => { setSession(null); setPro(NOT_PRO); showMessage(language === "sw" ? "Umetoka kwenye akaunti yako ya Pi." : "You are logged out."); setScreen("home"); }} onMessage={showMessage} />{session && <div className="profile-earnings"><CreatorPanel accessToken={session.accessToken} onRequireAuth={connect} onMessage={showMessage} /><ProCard isPro={pro.isPro} proUntil={pro.proUntil} busy={isProBusy} onGoPro={() => void goPro()} /></div>}</section>}

      {message && <p className={`global-status ${messageTone}`} role={messageTone === "error" ? "alert" : "status"} aria-live={messageTone === "error" ? "assertive" : "polite"}>{message}</p>}
      <footer className="site-footer"><span>PiTok · <strong className="mainnet-badge">PI MAINNET</strong></span><nav aria-label="Legal"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms & standards</Link></nav></footer>
      <nav className="bottom-nav" aria-label="App navigation">
        {navItems.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={`bottom-nav-item${screen === id ? " selected" : ""}`} aria-current={screen === id ? "page" : undefined} onClick={() => { setScreen(id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
          <span className={`nav-icon${id === "upload" ? " nav-upload" : ""}`}><Icon size={21} aria-hidden="true" /></span><span>{label}</span>
        </button>)}
      </nav>
    </main>
  );
}
