"use client";

import { PITOK_PRO_AMOUNT } from "../lib/pitok-pro";
import type { Messages } from "../lib/i18n";

type ProCardProps = {
  t: Messages;
  isPro: boolean;
  busy: boolean;
  onGoPro: () => void;
};

export function ProCard({ t, isPro, busy, onGoPro }: ProCardProps) {
  const buttonLabel = isPro ? t.pro.active : busy ? t.pro.waiting : t.pro.buy;

  return (
    <section aria-labelledby="pro-heading" className="rounded-3xl bg-surface p-5">
      <h2 id="pro-heading" className="text-2xl font-black">
        {t.pro.title}
      </h2>
      <p className="mt-1 text-lg text-foreground/80">{t.pro.price(PITOK_PRO_AMOUNT)}</p>
      <ul className="mt-3 list-disc space-y-1 pl-6 text-lg">
        {t.pro.features.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onGoPro}
        disabled={busy || isPro}
        className="mt-4 h-16 w-full rounded-2xl bg-accent text-xl font-black text-background disabled:opacity-60"
      >
        {buttonLabel}
      </button>
    </section>
  );
}
