import type { Lang } from "./i18n";

const LANGUAGE_COOKIE = "pitok_lang";
const ONBOARDING_COOKIE = "pitok_onboarded";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  const match = document.cookie.split("; ").find((part) => part.startsWith(prefix));
  return match ? decodeURIComponent(match.slice(prefix.length)) : null;
}

function writeCookie(name: string, value: string): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
}

export function readLanguagePreference(): Lang {
  return readCookie(LANGUAGE_COOKIE) === "sw" ? "sw" : "en";
}

export function saveLanguagePreference(lang: Lang): void {
  writeCookie(LANGUAGE_COOKIE, lang);
}

export function hasSeenOnboarding(): boolean {
  return readCookie(ONBOARDING_COOKIE) === "1";
}

export function markOnboardingSeen(): void {
  writeCookie(ONBOARDING_COOKIE, "1");
}
