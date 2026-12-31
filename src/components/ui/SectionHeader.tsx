import type { ReactNode } from 'react';

interface SectionHeaderProps {
  eyebrow: string;
  title: string;
  description?: string;
  rightSlot?: ReactNode;
}

export function SectionHeader({ eyebrow, title, description, rightSlot }: SectionHeaderProps) {
  return (
    <div className="mb-7 flex flex-col gap-4 border-b border-[#E1D9CA] pb-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <p className="mb-1.5 text-[11px] font-semibold tracking-[0.16em] text-[#C79A5B] uppercase">
          {eyebrow}
        </p>
        <h2 className="font-editorial text-2xl font-medium tracking-tight text-[#111827] sm:text-3xl">
          {title}
        </h2>
        {description && (
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">{description}</p>
        )}
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}
