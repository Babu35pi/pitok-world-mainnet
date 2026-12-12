"use client";

import { useState } from "react";
import { LogOut, Pencil } from "lucide-react";
import { EditProfileForm } from "./edit-profile-form";
import { LanguageToggle } from "./language-toggle";
import { ProCard } from "./pro-card";
import { errorText } from "../lib/errors";
import type { Lang, Messages } from "../lib/i18n";
import { PaymentCancelledError, payForPro, type PiSession, type ProfileDetails } from "../lib/pi-client";

type ProfileScreenProps = {
  t: Messages;
  lang: Lang;
  onLanguageChange: (lang: Lang) => void;
  session: PiSession | null;
  ensureSession: () => Promise<PiSession | null>;
  updateSession: (patch: Partial<PiSession>) => void;
  notify: (message: string) => void;
  onLogout: () => void;
};

export function ProfileScreen({
  t,
  lang,
  onLanguageChange,
  session,
  ensureSession,
  updateSession,
  notify,
  onLogout,
}: ProfileScreenProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isBuyingPro, setIsBuyingPro] = useState(false);

  if (!session) {
    return (
      <section className="flex h-full flex-col items-center justify-center gap-6 p-6 text-center">
        <h1 className="text-3xl font-black">{t.profile.guestTitle}</h1>
        <button
          type="button"
          onClick={() => void ensureSession()}
          className="h-16 w-full max-w-sm rounded-2xl bg-primary text-xl font-black text-foreground"
        >
          {t.logIn}
        </button>
      </section>
    );
  }

  const displayName = session.displayName ?? session.username;

  const goPro = async () => {
    setIsBuyingPro(true);
    try {
      const result = await payForPro(session.accessToken);
      updateSession({ isPro: result.isPro ?? false, proUntil: result.proUntil ?? null });
      notify(t.pro.welcome);
    } catch (proError) {
      notify(
        proError instanceof PaymentCancelledError ? t.pro.cancelled : `${t.pro.failed}: ${errorText(proError)}`,
      );
    } finally {
      setIsBuyingPro(false);
    }
  };

  const saveProfile = (details: ProfileDetails) => {
    updateSession(details);
    setIsEditing(false);
    notify(t.profile.saved);
  };

  return (
    <section aria-labelledby="profile-heading" className="flex h-full flex-col gap-5 overflow-y-auto p-5">
      <header className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary text-3xl font-black text-foreground"
        >
          {displayName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 id="profile-heading" className="truncate text-2xl font-black">
            {displayName}
          </h1>
          <p className="truncate text-lg text-foreground/80">@{session.username}</p>
        </div>
      </header>

      {session.bio && <p className="text-lg leading-relaxed">{session.bio}</p>}

      <ProCard t={t} isPro={session.isPro} busy={isBuyingPro} onGoPro={() => void goPro()} />

      <nav aria-label={t.profile.settings}>
        <ul className="flex flex-col gap-3">
          <li>
            <button
              type="button"
              aria-expanded={isEditing}
              onClick={() => setIsEditing((current) => !current)}
              className="flex h-16 w-full items-center justify-between rounded-2xl bg-surface px-5 text-xl font-bold"
            >
              {t.profile.editProfile}
              <Pencil size={24} aria-hidden="true" />
            </button>
            {isEditing && (
              <EditProfileForm
                t={t}
                session={session}
                onSaved={saveProfile}
                onCancel={() => setIsEditing(false)}
              />
            )}
          </li>
          <li className="flex items-center justify-between gap-3 rounded-2xl bg-surface px-5 py-3">
            <span className="text-xl font-bold">{t.languageLabel}</span>
            <LanguageToggle lang={lang} label={t.languageLabel} onChange={onLanguageChange} />
          </li>
          <li>
            <button
              type="button"
              onClick={onLogout}
              className="flex h-16 w-full items-center justify-between rounded-2xl border-2 border-foreground/30 px-5 text-xl font-bold"
            >
              {t.profile.logout}
              <LogOut size={24} aria-hidden="true" />
            </button>
          </li>
        </ul>
      </nav>
    </section>
  );
}
