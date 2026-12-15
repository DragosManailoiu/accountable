import type { ReactNode } from "react";

const TONES = {
  seaGreen: "bg-sea-green text-on-bright",
  marigold: "bg-marigold text-on-bright",
  coral: "bg-coral text-on-bright",
  info: "bg-chip-info text-on-deep",
  won: "bg-won-fill text-on-won",
  alert: "bg-chip-alert text-on-deep",
  quiet: "bg-page text-muted",
};

export type ChipTone = keyof typeof TONES;

export function Chip({ tone, children }: { tone: ChipTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-[22px] items-center rounded-full px-2.5 text-[13px] leading-[18px] font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
