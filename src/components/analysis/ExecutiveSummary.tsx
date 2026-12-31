import { Briefcase, Calculator, Scale } from 'lucide-react';
import type { ExecutiveNarrative } from '../../lib/narrative';
import { SectionHeader } from '../ui/SectionHeader';

interface ExecutiveSummaryProps {
  narrative: ExecutiveNarrative;
}

const TONE_BORDER = {
  emerald: 'border-t-[#1E8A76]',
  brass: 'border-t-[#C79A5B]',
  coral: 'border-t-[#D97757]',
  navy: 'border-t-[#111827]',
} as const;

const AUDIENCE_ICONS = [Briefcase, Calculator, Scale];

export function ExecutiveSummary({ narrative }: ExecutiveSummaryProps) {
  return (
    <section id="summary" className="pt-12 sm:pt-16">
      <SectionHeader
        eyebrow="Executive Briefing"
        title="The Company's Financial Story"
        description="A concise synthesis crafted from the normalized filings — dynamically updated whenever you switch comparison modes."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Editorial narrative column */}
        <article className="rounded-2xl border border-[#E1D9CA] bg-white p-6 sm:p-8 lg:col-span-7">
          <h3 className="font-editorial text-2xl font-medium leading-snug tracking-tight text-[#111827] sm:text-[26px]">
            {narrative.headline}
          </h3>
          <p className="mt-2 border-b border-[#F0EBE0] pb-4 text-xs font-medium text-[#64748B]">
            {narrative.subheadline}
          </p>

          <div className="mt-5 space-y-4 text-[14.5px] leading-[1.75] text-[#334155]">
            {narrative.paragraphs.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          {/* Stakeholder perspective notes */}
          <div className="mt-7 grid grid-cols-1 gap-3 border-t border-[#E1D9CA] pt-6 sm:grid-cols-3">
            {narrative.perspectiveNotes.map((note, idx) => {
              const Icon = AUDIENCE_ICONS[idx % AUDIENCE_ICONS.length];
              return (
                <div
                  key={note.audience}
                  className="rounded-xl border border-[#F0EBE0] bg-[#FAF7F1] p-3.5"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#111827]">
                    <Icon className="h-3.5 w-3.5 text-[#C79A5B]" />
                    {note.audience}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                    {note.takeaway}
                  </p>
                </div>
              );
            })}
          </div>
        </article>

        {/* Key performance pillars */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          {narrative.highlights.map((item) => (
            <div
              key={item.label}
              className={`rounded-xl border border-[#E1D9CA] border-t-4 bg-white p-5 ${TONE_BORDER[item.tone]}`}
            >
              <p className="text-[11px] font-semibold tracking-[0.12em] text-[#64748B] uppercase">
                {item.label}
              </p>
              <h4 className="mt-1.5 font-editorial text-lg font-medium text-[#111827]">
                {item.title}
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
