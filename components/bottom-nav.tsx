"use client";

import { Compass, Home, Inbox, Plus, User, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { usePitok, type Tab } from "./pitok-provider";

const NAV_ITEMS: { tab: Tab; label: string; Icon: LucideIcon }[] = [
  { tab: "home", label: "Home", Icon: Home },
  { tab: "explore", label: "Explore", Icon: Compass },
  { tab: "upload", label: "Upload", Icon: Plus },
  { tab: "inbox", label: "Inbox", Icon: Inbox },
  { tab: "profile", label: "Profile", Icon: User },
];

const itemStyle: CSSProperties = {
  minHeight: 56,
  width: "100%",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 2,
  border: "none",
  background: "transparent",
  color: "var(--pitok-muted)",
  fontSize: 11,
  fontWeight: 700,
  cursor: "pointer",
};

const uploadItemStyle: CSSProperties = {
  ...itemStyle,
  color: "#ffffff",
};

const uploadBadgeStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: 44,
  height: 32,
  borderRadius: 10,
  background: "var(--pitok-accent)",
};

export function BottomNav() {
  const { tab, setTab } = usePitok();

  return (
    <nav
      aria-label="Main navigation"
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        background: "var(--pitok-surface)",
        borderTop: "1px solid var(--pitok-border)",
        zIndex: 40,
      }}
    >
      <ul
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, 1fr)",
          maxWidth: 560,
          margin: "0 auto",
          padding: "0 8px calc(env(safe-area-inset-bottom) + 4px)",
          listStyle: "none",
        }}
      >
        {NAV_ITEMS.map(({ tab: itemTab, label, Icon }) => {
          const isActive = tab === itemTab;
          const isUpload = itemTab === "upload";
          return (
            <li key={itemTab}>
              <button
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => setTab(itemTab)}
                style={{
                  ...(isUpload ? uploadItemStyle : itemStyle),
                  color: isActive && !isUpload ? "var(--pitok-text)" : itemStyle.color,
                }}
              >
                {isUpload ? (
                  <span style={uploadBadgeStyle}>
                    <Icon size={20} aria-hidden="true" />
                  </span>
                ) : (
                  <Icon size={22} aria-hidden="true" />
                )}
                <span>{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
