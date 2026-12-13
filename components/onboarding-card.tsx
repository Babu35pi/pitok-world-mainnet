"use client";

import Image from "next/image";
import { useState } from "react";

type Language = "en" | "sw";

const steps = {
  en: [
    { title: "Watch", text: "Enjoy short videos from the Pi community.", image: "/onboarding-watch.png", alt: "A creator watching short videos on a phone" },
    { title: "Post", text: "Share a video in just a few taps.", image: "/onboarding-post.png", alt: "A creator filming a video on a phone" },
    { title: "Earn", text: "Receive support from the people who enjoy your work.", image: "/onboarding-earn.png", alt: "A creator celebrating support from their community" },
  ],
  sw: [
    { title: "Tazama", text: "Furahia video fupi kutoka kwa jamii ya Pi.", image: "/onboarding-watch.png", alt: "Mtumiaji akitazama video fupi kwenye simu" },
    { title: "Chapisha", text: "Shiriki video kwa kugusa mara chache tu.", image: "/onboarding-post.png", alt: "Mtayarishaji akirekodi video kwa simu" },
    { title: "Pata", text: "Pokea msaada kutoka kwa wanaofurahia kazi yako.", image: "/onboarding-earn.png", alt: "Mtayarishaji akisherehekea msaada kutoka kwa jamii" },
  ],
} as const;

export function OnboardingCard({ language }: { language: Language }) {
  const [step, setStep] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  const current = steps[language][step];
  const isSwahili = language === "sw";

  return (
    <section className="onboarding-card" aria-label={isSwahili ? `Jinsi ya kuanza: ${current.title}` : `Getting started: ${current.title}`}>
      <Image className="onboarding-image" src={current.image} alt={current.alt} width={480} height={320} priority />
      <div className="onboarding-copy"><span className="eyebrow">{isSwahili ? `ANZA HAPA · ${step + 1} KATI YA 3` : `GETTING STARTED · ${step + 1} OF 3`}</span><h2>{current.title}</h2><p>{current.text}</p></div>
      <div className="onboarding-actions">
        <button type="button" className="text-action" onClick={() => setDismissed(true)}>{isSwahili ? "Ruka" : "Skip"}</button>
        <button type="button" className="button button-small" onClick={() => step === steps[language].length - 1 ? setDismissed(true) : setStep(step + 1)}>{step === steps[language].length - 1 ? (isSwahili ? "Maliza" : "Done") : (isSwahili ? "Endelea" : "Next")}</button>
      </div>
    </section>
  );
}
