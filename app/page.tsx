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

export default function Home() {
  const [auth, setAuth] = useState(false);
  const [piUser, setPiUser] = useState<PiSession | null>(null);
  const [pr, setPr] = useState(0);
  const [up, setUp] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [proBusy, setProBusy] = useState(false);

  // Pi Init
  useEffect(() => {
    const Pi = (window as any).Pi;
    if (Pi) Pi.init({ version: "2.0", sandbox: false });
    setIsPro(readProStatus());
  }, []);

  // CONNECT PI - FINAL FIXED VERSION
  const connectPi = async () => {
    try {
      if (!(window as any).Pi) {
        alert("Open this in Pi Browser app!");
        return;
      }
      const session = await authenticatePi();
      setPiUser(session);
      setAuth(true);
      alert(`Connected! Welcome ${session.username}`);
    } catch (e: any) {
      console.log(e);
      alert("Pi Connect failed: " + e.message);
    }
  };

  const ensurePiSession = async (): Promise<PiSession> => {
    if (piUser) return piUser;
    const session = await authenticatePi();
    setPiUser(session);
    setAuth(true);
    return session;
  };

  // GO PRO - PI SUBSCRIPTION SERVICE 595
  const goPro = async () => {
    if (isPro) {
      alert("You're already a Pitok Pro member.");
      return;
    }
    setProBusy(true);
    try {
      const session = await ensurePiSession();
      await subscribeToPitokPro(session.walletAddress);
      saveProStatus();
      setIsPro(true);
      alert("Welcome to Pitok Pro");
    } catch (e: unknown) {
      if (isUserCancellation(e)) {
        alert("Subscription cancelled");
      } else {
        console.log(e);
        alert("Subscription failed: " + (e instanceof Error ? e.message : String(e)));
      }
    } finally {
      setProBusy(false);
    }
  };

  // UPLOAD - BLOCKED IF NOT CONNECTED
  const upload = async () => {
    // FINAL FIX: BLOCK IF NOT CONNECTED
    if (!auth || !piUser) {
      alert("Please Connect Pi Wallet First! Tap Connect Pi at top!");
      return;
    }
    setUp(true);
    setPr(0);
    // Fake progress for demo
    for (let i = 0; i <= 100; i += 10) {
      await new Promise(r => setTimeout(r, 100));
      setPr(i);
    }
    setUp(false);
    alert(`Uploaded! You earned 0.1 Pi! ${piUser.username}`);
  };

  return (
    <div style={{ minHeight: "100vh", background: "#000", color: "#fff", padding: "16px", fontFamily: "system-ui" }}>
      {/* HEADER */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ fontWeight: 900, fontSize: "20px" }}>PiTok 🌍</h1>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {isPro && (
            <span style={{ background: "#22c55e", color: "#000", padding: "6px 12px", borderRadius: "20px", fontSize: "12px", fontWeight: 800 }}>
              ✔ Verified
            </span>
          )}
          {!auth ? (
            <button onClick={connectPi} style={{ background: "#a855f7", color: "#fff", border: "none", padding: "10px 16px", borderRadius: "20px", fontWeight: 800 }}>
              Connect Pi
            </button>
          ) : (
            <div style={{ background: "#222", padding: "8px 14px", borderRadius: "20px", fontSize: "13px" }}>
              👤 {piUser?.username}
            </div>
          )}
        </div>
      </div>

      {/* UPLOAD BOX */}
      <div style={{ marginTop: "40px", background: "#111", padding: "20px", borderRadius: "20px" }}>
        <h2 style={{ textAlign: "center" }}>Post a Video & Earn Pi</h2>

        <div style={{ marginTop: "16px" }}>
          <button onClick={upload} disabled={up}
            style={{
              width: "100%",
              marginTop: "16px",
              padding: "14px",
              borderRadius: "30px",
              border: "none",
              background: "linear-gradient(90deg,#f9ff00,#a855f7)",
              fontWeight: 900,
              opacity: up ? 0.6 : 1
            }}>
            {up ? `Uploading ${pr}%... 🚀 POST NOW - EARN` : "POST NOW - EARN Pi"}
          </button>
          <div style={{ textAlign: "center", fontSize: "11px", marginTop: "8px", opacity: 0.8 }}>
            {isPro ? "Upload quality: HD · No watermark" : "Upload quality: SD · Watermark on · Go Pro for HD"}
          </div>
          {!auth && (
            <div style={{
              textAlign: "center",
              fontSize: "11px",
              marginTop: "8px",
              opacity: 0.7
            }}>
              Connect your Pi wallet to post and earn
            </div>
          )}
        </div>
      </div>

      <ProCard isPro={isPro} busy={proBusy} onGoPro={goPro} />

      <footer style={{ marginTop: "32px", display: "flex", justifyContent: "center", gap: "16px", fontSize: "12px" }}>
        <Link href="/privacy" style={{ color: "#c4b5fd" }}>Privacy</Link>
        <Link href="/terms" style={{ color: "#c4b5fd" }}>Terms</Link>
      </footer>
    </div>
  );
}
