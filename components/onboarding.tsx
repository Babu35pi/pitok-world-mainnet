"use client";

import { useState } from "react";
import { ArrowRight, Coins, Play, Upload, type LucideIcon } from "lucide-react";
import { LanguageToggle } from "./language-toggle";
import type { Lang, Messages } from "../lib/i18n";

const SLIDES: { icon: LucideIcon; panelClass: string; iconClass: string }[] = [
  { icon: Play, panelClass: "bg-primary", iconClass: "text-foreground" },
  { icon: Upload, panelClass: "bg-accent", iconClass: "text-background" },
  { icon: Coins, panelClass: "bg-surface", iconClass: "text-accent" },
];

type OnboardingProps = {
  t: Messages;
  lang: Lang;
  onLanguageChange: (lang: Lang) => void;
  onFinish: () => void;
};

export function Onboarding({ t, lang, onLanguageChange, onFinish }: OnboardingProps) {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index] ?? SLIDES[0];
  const copy = t.onboarding[index] ?? t.onboarding[0];
  const isLast = index === SLIDES.length - 1;
  const Icon = slide.icon;

  return (
    <section className="flex h-dvh flex-col gap-6 bg-background px-5 pb-8 pt-4">
      <div className="flex items-center justify-between gap-3">
        <LanguageToggle lang={lang} label={t.languageLabel} onChange={onLanguageChange} />
        <button
          type="button"
          onClick={onFinish}
          className="min-h-11 rounded-full px-4 text-lg font-bold text-foreground/80 underline-offset-4 hover:underline"
        >
          {t.skip}
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-8">
        <div
          aria-hidden="true"
          className={`mx-auto flex aspect-square w-full max-w-sm items-center justify-center rounded-3xl ${slide.panelClass} ${slide.iconClass}`}
        >
          <Icon size={160} strokeWidth={1.75} />
        </div>
        <div className="text-center">
          <h1 className="text-4xl font-black">{copy.title}</h1>
          <p className="mt-3 text-xl leading-relaxed text-foreground/80">{copy.body}</p>
        </div>
      </div>

      <div className="flex items-center justify-center gap-2" aria-hidden="true">
        {SLIDES.map((_, dot) => (
          <span
            key={dot}
            className={`h-2.5 rounded-full ${dot === index ? "w-8 bg-accent" : "w-2.5 bg-surface"}`}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={() => (isLast ? onFinish() : setIndex(index + 1))}
        className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-primary text-xl font-black text-foreground"
      >
        {isLast ? t.start : t.next}
        {!isLast && <ArrowRight size={24} aria-hidden="true" />}
      </button>
    </section>
  );
}
