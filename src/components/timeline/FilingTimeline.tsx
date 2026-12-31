import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarX2,
  ChevronDown,
  ChevronUp,
  Coins,
  FileDiff,
  FileSpreadsheet,
  Landmark,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import type { NormalizedFiling, ProcessedDataset } from '../../types/filings';
import {
  formatDateDisplay,
  formatINRCompact,
  formatNumberIN,
  formatPercent,
  formatRawDeclaredValue,
} from '../../lib/formatters';
import { SectionHeader } from '../ui/SectionHeader';
import { Badge } from '../ui/Badge';

interface FilingTimelineProps {
  dataset: ProcessedDataset;
}

function getFilingIcon(form: string) {
  const f = form.toLowerCase();
  if (f === 'incorporation') return Building2;
  if (f === 'accounts') return FileSpreadsheet;
  if (f === 'annual return') return Users;
  if (f.includes('share')) return Coins;
  if (f.includes('loan')) return Landmark;
  if (f === 'director joined') return UserPlus;
  if (f === 'director left') return UserMinus;
  return FileDiff;
}

function describeFiling(f: NormalizedFiling): string {
  const form = f.form.toLowerCase();
  if (form === 'incorporation') {
    return `Initial capital ${formatINRCompact(f.capitalInr)} · Directors: ${f.directors.join(', ')}`;
  }
  if (form === 'accounts') {
    return `Rev ${formatINRCompact(f.revenueInr)} · Profit ${formatINRCompact(f.profitInr)} · Declared: ${formatRawDeclaredValue(f.rawRevenue, f.unit)} / ${formatRawDeclaredValue(f.rawProfit, f.unit)}`;
  }
  if (form === 'annual return') {
    return `Shareholders on record: ${f.shareholders ?? '—'}`;
  }
  if (form === 'share allotment') {
    return `Raised ${formatINRCompact(f.raisedInr)} · ${formatNumberIN(f.shares)} shares${f.impliedSharePriceInr ? ` (₹${f.impliedSharePriceInr}/sh)` : ''}`;
  }
  if (form === 'loan registered') {
    return `${formatINRCompact(f.loanAmountInr)} facility from ${f.lender ?? 'unspecified lender'}`;
  }
  if (form === 'loan repaid') {
    return `${formatINRCompact(f.loanAmountInr)} repayment to ${f.lender ?? 'unspecified lender'}`;
  }
  if (form === 'director joined') {
    return `${f.personName ?? 'Director'} appointed to the board`;
  }
  if (form === 'director left') {
    return `${f.personName ?? 'Director'} ceased to be a director`;
  }
  return f.note ?? 'Corporate filing record';
}

export function FilingTimeline({ dataset }: FilingTimelineProps) {
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => {
    // Expand every FY by default so reviewers see the full story immediately, while remaining collapsible
    return new Set(dataset.timelineBuckets.map((b) => b.key));
  });

  const visibleBuckets = onlyFlagged
    ? dataset.timelineBuckets.filter((b) => b.hasAnomalies)
    : dataset.timelineBuckets;

  const toggleBucket = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <section id="timeline" className="pt-12 sm:pt-16">
      <SectionHeader
        eyebrow="Chronological Dossier"
        title="Year-by-Year Filing Timeline"
        description="Every MCA event grouped by Indian financial year (Apr–Mar), retaining original filing dates, revisions, duplicates, and the missing FY 2020-21 gap."
        rightSlot={
          <button
            type="button"
            onClick={() => setOnlyFlagged((prev) => !prev)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              onlyFlagged
                ? 'border-[#D97757] bg-[#FAECE7] text-[#A9492B]'
                : 'border-[#CFC4B0] bg-white text-[#111827] hover:bg-[#F0EBE0]'
            }`}
          >
            {onlyFlagged ? 'Showing Flagged Years Only' : 'Filter: Show Flagged Years'}
          </button>
        }
      />

      <div className="relative space-y-4 before:absolute before:top-4 before:bottom-4 before:left-[19px] before:w-px before:bg-[#E1D9CA] sm:before:left-[23px]">
        {visibleBuckets.map((bucket) => {
          const isOpen = expandedKeys.has(bucket.key);
          const summary = bucket.annualSummary;
          const hasMissing = bucket.isMissingFinancialYear;

          const dotTone = hasMissing
            ? 'bg-[#D97757] ring-[#FAECE7]'
            : bucket.hasAnomalies
              ? 'bg-[#C79A5B] ring-[#F7EFE2]'
              : 'bg-[#111827] ring-[#EFEAE0]';

          return (
            <div key={bucket.key} className="relative pl-12 sm:pl-14">
              {/* Vertical rail marker */}
              <span
                className={`absolute top-5 left-[13px] h-3.5 w-3.5 rounded-full ring-4 sm:left-[17px] ${dotTone}`}
                aria-hidden="true"
              />

              <article
                className={`overflow-hidden rounded-xl border bg-white transition-colors ${
                  hasMissing
                    ? 'border-[#D97757]/55 border-dashed bg-[#FDF8F5]'
                    : 'border-[#E1D9CA] hover:border-[#CFC4B0]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleBucket(bucket.key)}
                  className="flex w-full flex-col gap-3 px-4 py-4 text-left sm:flex-row sm:items-center sm:justify-between sm:px-5 cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-editorial text-xl font-medium text-[#111827]">
                      {bucket.label}
                    </span>
                    {hasMissing && (
                      <Badge tone="coral">
                        <CalendarX2 className="h-3 w-3" /> Missing Accounts &amp; AR
                      </Badge>
                    )}
                    {summary?.isRevised && <Badge tone="emerald">Revised Accounts</Badge>}
                    {summary?.unitComparison && <Badge tone="coral">Unit-Tag Flag</Badge>}
                    {bucket.filings.some((f) => f.status === 'duplicate') && (
                      <Badge tone="brass">Duplicate ID</Badge>
                    )}
                    {bucket.filings.some((f) => f.flags.some((fl) => fl.toLowerCase().includes('chronology'))) && (
                      <Badge tone="coral">Chronology Conflict</Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    {summary && !summary.isMissing && (
                      <div className="flex items-center gap-4 text-xs tabular-nums">
                        <span className="text-[#475569]">
                          Rev{' '}
                          <strong className="font-semibold text-[#111827]">
                            {formatINRCompact(summary.revenueInr)}
                          </strong>
                        </span>
                        <span className="text-[#475569]">
                          Profit{' '}
                          <strong
                            className={`font-semibold ${
                              (summary.profitInr ?? 0) < 0 ? 'text-[#D97757]' : 'text-[#1E8A76]'
                            }`}
                          >
                            {formatINRCompact(summary.profitInr)}
                          </strong>
                        </span>
                        <span className="hidden text-[#64748B] sm:inline">
                          ({formatPercent(summary.netMarginPct)})
                        </span>
                      </div>
                    )}
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                      {bucket.filings.length} {bucket.filings.length === 1 ? 'event' : 'events'}
                      {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-[#F0EBE0] px-4 py-3.5 sm:px-5">
                    {hasMissing && (
                      <div className="mb-3 flex items-start gap-2.5 rounded-lg border border-[#D97757]/30 bg-[#FAECE7]/60 p-3 text-xs leading-relaxed text-[#7C2D12]">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97757]" />
                        <div>
                          <strong>No annual Accounts or Annual Return recorded for {bucket.label}.</strong>{' '}
                          {bucket.filings.length > 0
                            ? 'Only non-financial corporate filings occurred during this period (shown below). No figures have been estimated.'
                            : 'Zero filings appear in this period. No figures have been estimated.'}
                        </div>
                      </div>
                    )}

                    {bucket.filings.length > 0 && (
                      <ul className="divide-y divide-[#F0EBE0]">
                        {bucket.filings.map((f) => {
                          const Icon = getFilingIcon(f.form);
                          const isExcluded = f.status === 'duplicate' || f.status === 'superseded';
                          return (
                            <li
                              key={f.rowKey}
                              className={`flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between ${
                                isExcluded ? 'opacity-75' : ''
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <span
                                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                                    f.hasCriticalFlag
                                      ? 'border-[#D97757]/35 bg-[#FAECE7] text-[#D97757]'
                                      : f.status === 'revised'
                                        ? 'border-[#1E8A76]/30 bg-[#E6F3F0] text-[#1E8A76]'
                                        : 'border-[#E1D9CA] bg-[#FAF7F1] text-[#334155]'
                                  }`}
                                >
                                  <Icon className="h-4 w-4" />
                                </span>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-semibold text-[#111827]">
                                      {f.form}
                                    </span>
                                    <span className="font-mono text-[11px] text-[#64748B]">
                                      {f.id}
                                    </span>
                                    {f.status === 'revised' && <Badge tone="emerald">Revised</Badge>}
                                    {f.status === 'superseded' && <Badge tone="brass">Superseded</Badge>}
                                    {f.status === 'duplicate' && <Badge tone="brass">Duplicate</Badge>}
                                    {f.dateFormat !== 'ISO' && f.dateValid && (
                                      <Badge tone="neutral">Raw: {f.rawFiled}</Badge>
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-xs leading-relaxed text-[#475569] tabular-nums">
                                    {describeFiling(f)}
                                  </p>
                                  {f.flags.length > 0 && (
                                    <p className="mt-1 text-[11px] font-medium text-[#A9492B]">
                                      {f.flags.join(' · ')}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="pl-11 text-left sm:pl-0 sm:text-right shrink-0">
                                <p className="text-xs font-medium text-[#111827] tabular-nums">
                                  {formatDateDisplay(f.filedIso)}
                                </p>
                                <p className="font-mono text-[10px] text-[#64748B]">
                                  Filed date
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </article>
            </div>
          );
        })}
      </div>
    </section>
  );
}
