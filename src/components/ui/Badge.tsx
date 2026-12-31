import type { ReactNode } from 'react';

export type BadgeTone = 'navy' | 'emerald' | 'brass' | 'coral' | 'neutral' | 'outline';

const TONE_CLASSES: Record<BadgeTone, string> = {
  navy: 'bg-[#111827] text-[#F7F4ED] border border-[#111827]',
  emerald: 'bg-[#E6F3F0] text-[#146455] border border-[#1E8A76]/25',
  brass: 'bg-[#F7EFE2] text-[#8B6528] border border-[#C79A5B]/35',
  coral: 'bg-[#FAECE7] text-[#A9492B] border border-[#D97757]/35',
  neutral: 'bg-[#F0EBE0] text-[#334155] border border-[#E1D9CA]',
  outline: 'bg-transparent text-[#334155] border border-[#CFC4B0]',
};

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
  title?: string;
}

export function Badge({ children, tone = 'neutral', className = '', title }: BadgeProps) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
