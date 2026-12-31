import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldCheck,
} from 'lucide-react';
import type { IssueSeverity, ProcessedDataset } from '../../types/filings';
import { SectionHeader } from '../ui/SectionHeader';
import { Badge } from '../ui/Badge';

interface DataQualityCenterProps {
  dataset: ProcessedDataset;
}

const SEVERITY_META: Record<
  IssueSeverity,
  {
    label: string;
    icon: typeof AlertOctagon;
    badgeTone: 'coral' | 'brass' | 'neutral';
    borderClass: string;
    iconBg: string;
  }
> = {
  critical: {
    label: 'High Priority',
    icon: AlertOctagon,
    badgeTone: 'coral',
    borderClass: 'border-l-[#D97757]',
    iconBg: 'bg-[#FAECE7] text-[#D97757]',
  },
  warning: {
    label: 'Audit Warning',
    icon: AlertTriangle,
    badgeTone: 'brass',
    borderClass: 'border-l-[#C79A5B]',
    iconBg: 'bg-[#F7EFE2] text-[#8B6528]',
  },
  info: {
    label: 'Reconciled / Info',
    icon: Info,
    badgeTone: 'neutral',
    borderClass: 'border-l-[#1E8A76]',
    iconBg: 'bg-[#E6F3F0] text-[#1E8A76]',
  },
};

export function DataQualityCenter({ dataset }: DataQualityCenterProps) {
  const [filter, setFilter] = useState<'all' | IssueSeverity>('all');

  const filteredIssues =
    filter === 'all' ? dataset.issues : dataset.issues.filter((i) => i.severity === filter);

  return (
    <section id="audit" className="pt-12 sm:pt-16">
      <SectionHeader
        eyebrow="Audit & Transparency"
        title="Data-Quality & Anomaly Decisions"
        description="Every normalization, deduplication, revision preference, and anomaly flag is documented below with exact evidence. No raw figure or date is ever silently rewritten."
        rightSlot={
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#E1D9CA] bg-white p-1">
            {(
              [
                { key: 'all', label: `All (${dataset.issues.length})` },
                { key: 'critical', label: `Critical (${dataset.counts.criticalIssues})` },
                { key: 'warning', label: `Warnings (${dataset.counts.warningIssues})` },
                { key: 'info', label: `Info (${dataset.counts.infoIssues})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  filter === tab.key
                    ? 'bg-[#111827] text-[#F7F4ED]'
                    : 'text-[#475569] hover:text-[#111827]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Pipeline integrity bar */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E1D9CA] bg-white p-4">
          <p className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
            Raw → Canonical
          </p>
          <p className="mt-1 font-editorial text-2xl font-medium text-[#111827] tabular-nums">
            {dataset.company.totalRawRecords} → {dataset.canonicalFilings.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            {dataset.company.duplicateCount} duplicate excluded from sums
          </p>
        </div>

        <div className="rounded-xl border border-[#E1D9CA] bg-white p-4">
          <p className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
            Units Normalized
          </p>
          <p className="mt-1 font-editorial text-2xl font-medium text-[#111827]">
            {dataset.company.unitMix.length} → INR
          </p>
          <p className="mt-0.5 text-[11px] capitalize text-[#64748B]">
            {dataset.company.unitMix.join(', ')}
          </p>
        </div>

        <div className="rounded-xl border border-[#E1D9CA] bg-white p-4">
          <p className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
            Revisions Tracked
          </p>
          <p className="mt-1 font-editorial text-2xl font-medium text-[#1E8A76] tabular-nums">
            {dataset.revisions.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            Original preserved in audit log
          </p>
        </div>

        <div className="rounded-xl border border-[#E1D9CA] bg-white p-4">
          <p className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
            Missing FYs
          </p>
          <p className="mt-1 font-editorial text-2xl font-medium text-[#D97757] tabular-nums">
            {dataset.missingYears.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            {dataset.missingYears.length > 0 ? dataset.missingYears.join(', ') : 'Complete span'}
          </p>
        </div>
      </div>

      {filteredIssues.length === 0 ? (
        <div className="rounded-xl border border-[#E1D9CA] bg-white p-8 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-[#1E8A76]" />
          <p className="mt-2 font-editorial text-lg font-medium text-[#111827]">
            No issues in this category
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredIssues.map((issue) => {
            const meta = SEVERITY_META[issue.severity];
            const Icon = meta.icon;
            return (
              <article
                key={issue.id}
                className={`rounded-xl border border-[#E1D9CA] border-l-4 ${meta.borderClass} bg-white p-5 sm:p-6`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.iconBg}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={meta.badgeTone}>{meta.label}</Badge>
                        {issue.affectedFinancialYears.map((fy) => (
                          <Badge key={fy} tone="outline">
                            FY {fy}
                          </Badge>
                        ))}
                        {issue.affectedFilingIds.map((fid) => (
                          <span
                            key={fid}
                            className="rounded bg-[#F0EBE0] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#334155]"
                          >
                            {fid}
                          </span>
                        ))}
                      </div>
                      <h3 className="mt-2 font-editorial text-xl font-medium text-[#111827]">
                        {issue.title}
                      </h3>
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#334155] sm:pl-11">
                  {issue.summary}
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:pl-11 lg:grid-cols-2">
                  <div className="rounded-lg border border-[#E1D9CA] bg-[#FAF7F1] p-3.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#1E8A76] uppercase">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      LedgerLens Decision
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">
                      {issue.decision}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#E1D9CA] bg-[#F7F4ED] p-3.5">
                    <p className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
                      Source Evidence
                    </p>
                    <ul className="mt-1.5 space-y-1 font-mono text-[11px] leading-relaxed text-[#334155]">
                      {issue.evidence.map((ev, idx) => (
                        <li key={idx}>• {ev}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
