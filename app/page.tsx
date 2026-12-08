"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ProCard } from "../components/pro-card";
import {
  authenticatePi,
  isUserCancellation,
  readProStatus,
  saveProStatus,
  subscribeToPitokPro,
  type PiSession,
} from "../lib/pro-subscription";

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default function Home() {
  const [piUser, setPiUser] = useState<PiSession | null>(null);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [isProBusy, setIsProBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const Pi = (window as any).Pi;
    if (Pi) Pi.init({ version: "2.0", sandbox: true });
    setIsPro(readProStatus());
  }, []);

  const connectPi = async () => {
    if (!(window as any).Pi) {
      setMessage("Open this app in the Pi Browser to connect your wallet.");
      return;
    }
    try {
      const session = await authenticatePi();
      setPiUser(session);
      setMessage(`Connected as ${session.username}.`);
    } catch (error) {
      console.log(error);
      setMessage(`Pi connection failed: ${errorText(error)}`);
    }
  };

  const ensurePiSession = async (): Promise<PiSession> => {
    if (piUser) return piUser;
    const session = await authenticatePi();
    setPiUser(session);
    return session;
  };

  const goPro = async () => {
    if (isPro) {
      setMessage("You are already a Pitok Pro member.");
      return;
    }
    setIsProBusy(true);
    setMessage(null);
    try {
      const session = await ensurePiSession();
      await subscribeToPitokPro(session.walletAddress);
      saveProStatus();
      setIsPro(true);
      setMessage("Welcome to Pitok Pro");
    } catch (error) {
      if (isUserCancellation(error)) {
        setMessage("Subscription cancelled");
      } else {
        console.log(error);
        setMessage(`Subscription failed: ${errorText(error)}`);
      }
    } finally {
      setIsProBusy(false);
    }
  };

  const upload = async () => {
    if (!piUser) {
      setMessage("Connect your Pi wallet before posting.");
      return;
    }
    setIsUploading(true);
    setProgress(0);
    setMessage(null);
    for (let step = 10; step <= 100; step += 10) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      setProgress(step);
    }
    setIsUploading(false);
    setMessage(`Uploaded! You earned 0.1 Pi, ${piUser.username}.`);
  };

  return (
    <main style={{ minHeight: "100vh", background: "#000", color: "#fff", padding: "16px", fontFamily: "system-ui" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
        <h1 style={{ fontWeight: 900, fontSize: "20px" }}>PiTok</h1>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {isPro && (
            <span style={{ background: "#22c55e", color: "#000", padding: "6px 12px", borderRadius: "20px", fontSize: "12px", fontWeight: 800 }}>
              Verified
            </span>
          )}
          {piUser ? (
            <span style={{ background: "#222", padding: "8px 14px", borderRadius: "20px", fontSize: "13px" }}>
              {piUser.username}
            </span>
          ) : (
            <button
              type="button"
              onClick={connectPi}
              style={{ background: "#a855f7", color: "#fff", border: "none", padding: "10px 16px", borderRadius: "20px", fontWeight: 800 }}
            >
              Connect Pi
            </button>
          )}
        </div>
      </header>

      <section aria-labelledby="upload-heading" style={{ marginTop: "40px", background: "#111", padding: "20px", borderRadius: "20px" }}>
        <h2 id="upload-heading" style={{ textAlign: "center" }}>Post a Video &amp; Earn Pi</h2>

        <div style={{ marginTop: "16px" }}>
          <button
            type="button"
            onClick={upload}
            disabled={isUploading}
            style={{
              width: "100%",
              marginTop: "16px",
              padding: "14px",
              borderRadius: "30px",
              border: "none",
              background: "linear-gradient(90deg,#f9ff00,#a855f7)",
              fontWeight: 900,
              opacity: isUploading ? 0.6 : 1,
            }}
          >
            {isUploading ? `Uploading ${progress}%...` : "Post now and earn Pi"}
          </button>

          {isUploading && (
            <div
              role="progressbar"
              aria-label="Upload progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              style={{ marginTop: "8px", height: "6px", background: "#222", borderRadius: "3px", overflow: "hidden" }}
            >
              <div style={{ width: `${progress}%`, height: "100%", background: "#f9ff00", transition: "width 100ms linear" }} />
            </div>
          )}

          <p style={{ textAlign: "center", fontSize: "11px", marginTop: "8px", opacity: 0.8 }}>
            {isPro ? "Upload quality: HD, no watermark" : "Upload quality: SD, watermark on. Go Pro for HD."}
          </p>
          {!piUser && (
            <p style={{ textAlign: "center", fontSize: "11px", marginTop: "8px", opacity: 0.7 }}>
              Connect your Pi wallet to post and earn
            </p>
          )}
        </div>
      </section>

      <ProCard isPro={isPro} busy={isProBusy} onGoPro={goPro} />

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
