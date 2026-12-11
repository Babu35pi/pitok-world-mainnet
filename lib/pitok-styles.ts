import type { CSSProperties } from "react";

export type Theme = "dark" | "light";

export const THEME_VARIABLES: Record<Theme, CSSProperties> = {
  dark: {
    "--pitok-bg": "#000000",
    "--pitok-surface": "#111111",
    "--pitok-border": "#3f3f46",
    "--pitok-text": "#ffffff",
    "--pitok-muted": "#a1a1aa",
    "--pitok-accent": "#7e22ce",
  } as CSSProperties,
  light: {
    "--pitok-bg": "#fafafa",
    "--pitok-surface": "#ffffff",
    "--pitok-border": "#a1a1aa",
    "--pitok-text": "#18181b",
    "--pitok-muted": "#52525b",
    "--pitok-accent": "#7e22ce",
  } as CSSProperties,
};

export const cardStyle: CSSProperties = {
  background: "var(--pitok-surface)",
  borderRadius: 20,
  padding: 20,
};

export const headingStyle: CSSProperties = {
  fontSize: 18,
  fontWeight: 900,
};

export const mutedTextStyle: CSSProperties = {
  color: "var(--pitok-muted)",
  fontSize: 14,
  lineHeight: 1.5,
};

export const inputStyle: CSSProperties = {
  width: "100%",
  minHeight: 44,
  padding: "10px 12px",
  borderRadius: 12,
  border: "1px solid var(--pitok-border)",
  background: "var(--pitok-bg)",
  color: "var(--pitok-text)",
  fontSize: 14,
  boxSizing: "border-box",
};

export const primaryButtonStyle: CSSProperties = {
  minHeight: 44,
  padding: "10px 18px",
  borderRadius: 999,
  border: "none",
  background: "var(--pitok-accent)",
  color: "#ffffff",
  fontSize: 14,
  fontWeight: 800,
  cursor: "pointer",
};

export const secondaryButtonStyle: CSSProperties = {
  minHeight: 44,
  padding: "10px 16px",
  borderRadius: 999,
  border: "1px solid var(--pitok-border)",
  background: "transparent",
  color: "var(--pitok-text)",
  fontSize: 14,
  fontWeight: 700,
  cursor: "pointer",
};

export function chipStyle(active: boolean): CSSProperties {
  return {
    ...secondaryButtonStyle,
    background: active ? "var(--pitok-accent)" : "transparent",
    color: active ? "#ffffff" : "var(--pitok-text)",
  };
}

export const disabledStyle: CSSProperties = {
  opacity: 0.5,
  cursor: "not-allowed",
};
