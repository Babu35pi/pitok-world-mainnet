"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProCard } from "../components/pro-card";
import { UploadCard } from "../components/upload-card";
import { VideoFeed } from "../components/video-feed";
import { connectPi, initPiSdk, payForPro, PaymentCancelledError, type PiSession } from "../lib/pi-client";
import type { ProStatus } from "../lib/pitok-pro";

const NOT_PRO: ProStatus = { isPro: false, proUntil: null };

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default function Home() {
  const [session, setSession] = useState<PiSession | null>(null);
  const [pro, setPro] = useState<ProStatus>(NOT_PRO);
  const [isProBusy, setIsProBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    initPiSdk();
  }, []);

  const connect = async (): Promise<PiSession | null> => {
    try {
      const connection = await connectPi();
      setSession(connection.session);
      setPro(connection.status);
      setMessage(`Connected as ${connection.session.username}.`);
      return connection.session;
    } catch (error) {
      console.log(error);
      setMessage(`Pi connection failed: ${errorText(error)}`);
      return null;
    }
  };

  const goPro = async () => {
    if (pro.isPro) {
      setMessage("You are already a Pitok Pro member.");
      return;
    }
    setIsProBusy(true);
    setMessage(null);
    try {
      const active = session ?? (await connect());
      if (!active) return;

      const status = await payForPro(active.accessToken);
      setPro(status);
      setMessage("Welcome to Pitok Pro");
    } catch (error) {
      if (error instanceof PaymentCancelledError) {
        setMessage("Subscription cancelled");
      } else {
        console.log(error);
        setMessage(`Payment failed: ${errorText(error)}`);
      }
    } finally {
      setIsProBusy(false);
    }
  };

  return (
    <main style={{ minHeight: "100vh", background: "#000", color: "#fff", padding: "16px", fontFamily: "system-ui" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
        <h1 style={{ fontWeight: 900, fontSize: "20px" }}>PiTok</h1>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {pro.isPro && (
            <span style={{ background: "#22c55e", color: "#000", padding: "6px 12px", borderRadius: "20px", fontSize: "12px", fontWeight: 800 }}>
              Verified
            </span>
          )}
          {session ? (
            <span style={{ background: "#222", padding: "8px 14px", borderRadius: "20px", fontSize: "13px" }}>
              {session.username}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void connect()}
              style={{ background: "#a855f7", color: "#fff", border: "none", padding: "10px 16px", borderRadius: "20px", fontWeight: 800 }}
            >
              Connect Pi
            </button>
          )}
        </div>
      </header>

      <UploadCard accessToken={session?.accessToken ?? null} isPro={pro.isPro} />

      <VideoFeed />

      <ProCard isPro={pro.isPro} busy={isProBusy} onGoPro={() => void goPro()} />

      <p role="status" aria-live="polite" style={{ marginTop: "24px", minHeight: "20px", textAlign: "center", fontSize: "14px" }}>
        {message}
      </p>

      <footer style={{ marginTop: "16px" }}>
        <nav aria-label="Legal" style={{ display: "flex", justifyContent: "center", gap: "16px", fontSize: "12px" }}>
          <Link href="/privacy" style={{ color: "#c4b5fd" }}>Privacy</Link>
          <Link href="/terms" style={{ color: "#c4b5fd" }}>Terms</Link>
        </nav>
      </footer>
    </main>
  );
}
