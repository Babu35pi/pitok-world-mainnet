"use client";

import { Home, Plus, User, type LucideIcon } from "lucide-react";

export type Tab = "home" | "upload" | "profile";

type BottomNavProps = {
  tab: Tab;
  labels: Record<Tab, string>;
  onChange: (tab: Tab) => void;
};

export function BottomNav({ tab, labels, onChange }: BottomNavProps) {
  return (
    <nav aria-label="Main" className="grid h-20 shrink-0 grid-cols-3 border-t border-surface bg-background">
      <NavButton active={tab === "home"} label={labels.home} icon={Home} onClick={() => onChange("home")} />
      <button
        type="button"
        aria-current={tab === "upload" ? "page" : undefined}
        onClick={() => onChange("upload")}
        className="flex flex-col items-center justify-center gap-1 text-base font-bold"
      >
        <span className="flex h-12 w-16 items-center justify-center rounded-2xl bg-accent text-background">
          <Plus size={30} aria-hidden="true" />
        </span>
        {labels.upload}
      </button>
      <NavButton
        active={tab === "profile"}
        label={labels.profile}
        icon={User}
        onClick={() => onChange("profile")}
      />
    </nav>
  );
}

type NavButtonProps = {
  active: boolean;
  label: string;
  icon: LucideIcon;
  onClick: () => void;
};

function NavButton({ active, label, icon: Icon, onClick }: NavButtonProps) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 text-base font-bold ${
        active ? "text-accent" : "text-foreground/70"
      }`}
    >
      <Icon size={28} aria-hidden="true" />
      {label}
    </button>
  );
}
