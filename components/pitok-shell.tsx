"use client";

import type { ReactNode } from "react";
import { THEME_VARIABLES, primaryButtonStyle, secondaryButtonStyle } from "../lib/pitok-styles";
import { BottomNav } from "./bottom-nav";
import { ExploreScreen } from "./explore-screen";
import { InboxScreen } from "./inbox-screen";
import { PaywallScreen } from "./paywall-screen";
import { ProfileScreen } from "./profile-screen";
import { usePitok, type Tab } from "./pitok-provider";
import { UploadCard } from "./upload-card";
import { VideoFeed } from "./video-feed";

function renderScreen(tab: Tab): ReactNode {
  switch (tab) {
    case "home":
      return <VideoFeed />;
    case "explore":
      return <ExploreScreen />;
    case "upload":
      return <UploadCard />;
    case "inbox":
      return <InboxScreen />;
    case "profile":
      return <ProfileScreen />;
    case "paywall":
      return <PaywallScreen />;
  }
}

export function PitokShell() {
  const { tab, theme, pro, session, openPaywall, connect, toastMessage } = usePitok();

  return (
    <div
      style={{
        ...THEME_VARIABLES[theme],
        minHeight: "100vh",
        background: "var(--pitok-bg)",
        color: "var(--pitok-text)",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ maxWidth: 560, margin: "0 auto", padding: "16px 16px 120px" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h1 style={{ fontWeight: 900, fontSize: 20 }}>PiTok</h1>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
            {pro.isPro ? (
              <span style={{ padding: "8px 12px", borderRadius: 999, background: "var(--pitok-accent)", color: "#ffffff", fontSize: 12, fontWeight: 800 }}>
                Verified
              </span>
            ) : (
              <button type="button" onClick={openPaywall} style={secondaryButtonStyle}>
                Go Pro
              </button>
            )}
            {session ? (
              <span style={{ padding: "10px 14px", borderRadius: 999, border: "1px solid var(--pitok-border)", fontSize: 13, fontWeight: 700 }}>
                {session.username}
              </span>
            ) : (
              <button type="button" onClick={() => void connect()} style={primaryButtonStyle}>
                Connect Pi
              </button>
            )}
          </div>
        </header>

        <main style={{ marginTop: 20 }}>{renderScreen(tab)}</main>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            left: "50%",
            bottom: 96,
            transform: "translateX(-50%)",
            maxWidth: "90vw",
            padding: "12px 18px",
            borderRadius: 999,
            background: "var(--pitok-text)",
            color: "var(--pitok-bg)",
            fontSize: 14,
            fontWeight: 700,
            zIndex: 60,
          }}
        >
          {toastMessage}
        </div>
      )}

      <BottomNav />
    </div>
  );
}
