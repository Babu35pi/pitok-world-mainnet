"use client";

import { LANGUAGE_OPTIONS, type Lang } from "../lib/i18n";

type LanguageToggleProps = {
  lang: Lang;
  label: string;
  onChange: (lang: Lang) => void;
};

export function LanguageToggle({ lang, label, onChange }: LanguageToggleProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex shrink-0 overflow-hidden rounded-full border border-foreground/30 bg-surface"
    >
      {LANGUAGE_OPTIONS.map((option) => {
        const isActive = option.lang === lang;
        return (
          <button
            key={option.lang}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(option.lang)}
            className={`min-h-11 px-4 text-base font-bold transition-colors ${
              isActive ? "bg-accent text-background" : "text-foreground"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
