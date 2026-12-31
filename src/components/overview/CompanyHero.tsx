import {
  AlertTriangle,
  Building2,
  Calendar,
  FileCheck2,
  Info,
  Landmark,
  Users,
} from 'lucide-react';
import type { ComparisonViewOptions, ProcessedDataset } from '../../types/filings';
import { formatDateDisplay, formatINRCompact, formatNumberIN } from '../../lib/formatters';
import { Badge } from '../ui/Badge';

interface CompanyHeroProps {
  dataset: ProcessedDataset;
  options: ComparisonViewOptions;
}

export function CompanyHero({ dataset, options }: CompanyHeroProps) {
  const { company, counts } = dataset;
  const loanConflict = company.loans.some((l) => l.hasChronologyConflict);
  const totalLoanRecorded = company.loans.reduce((sum, l) => sum + l.amountInr, 0);

  return (
    <section id="overview" className="pt-8 pb-6 sm:pt-12">
      <div className="overflow-hidden rounded-2xl border border-[#1E293B] bg-[#111827] text-[#F7F4ED]">
        <div className="p-6 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C79A5B]/40 bg-[#C79A5B]/15 px-3 py-1 text-[11px] font-semibold tracking-[0.1em] text-[#E6C38E] uppercase whitespace-nowrap">
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">MCA Financial Dossier</span>
                <span className="hidden sm:inline">MCA Financial Intelligence Dossier</span>
              </span>
              {company.spanStartFy && company.spanEndFy && (
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-[#CBD5E1]">
                  FY {company.spanStartFy} — FY {company.spanEndFy}
                </span>
              )}
              {options.useSuspectedScaleForAnomaly && (
                <span className="rounded-full border border-[#D97757]/50 bg-[#D97757]/20 px-3 py-1 text-[11px] font-semibold text-[#F6B49E]">
                  Analytical Crore-Scale View Active (S1239)
                </span>
              )}
              {options.useOriginalForRevised && (
                <span className="rounded-full border border-[#C79A5B]/50 bg-[#C79A5B]/20 px-3 py-1 text-[11px] font-semibold text-[#E6C38E]">
                  Showing Original FY 2021-22 (S1166)
                </span>
              )}
            </div>

            {company.sourceNote && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-[#CBD5E1]"
                title={company.sourceNote}
              >
                <Info className="h-3.5 w-3.5 text-[#C79A5B]" />
                Sample dataset: illustrative figures
              </span>
            )}
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <h1 className="font-editorial text-3xl font-medium tracking-tight text-white sm:text-4xl lg:text-[44px] lg:leading-[1.12]">
                {company.name}
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#CBD5E1] sm:text-[15px]">
                Audited corporate filing story compiled from{' '}
                <strong className="font-semibold text-white">{company.totalRawRecords}</strong> raw MCA records
                ({company.uniqueFilingIds} unique IDs). Mixed units ({company.unitMix.join(', ')}) are
                normalized to INR, revisions reconciled, and anomalies explicitly surfaced without altering source data.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 lg:col-span-4 lg:justify-end">
              <a
                href="#audit"
                className="inline-flex items-center gap-2 rounded-lg border border-[#D97757]/50 bg-[#D97757]/15 px-3.5 py-2 text-xs font-semibold text-[#F8C4B2] transition-colors hover:bg-[#D97757]/25"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {counts.criticalIssues} High-Priority Flags
              </a>
              <a
                href="#comparisons"
                className="inline-flex items-center gap-2 rounded-lg border border-[#C79A5B]/40 bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#E6C38E] transition-colors hover:bg-white/10"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                Compare Versions
              </a>
            </div>
          </div>
        </div>

        {/* Corporate Identity Strip */}
        <div className="grid grid-cols-1 divide-y divide-white/10 border-t border-white/10 bg-[#0D1320] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          <div className="p-5 sm:border-b sm:border-white/10 lg:border-b-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-wider text-[#94A3B8] uppercase">
              <Calendar className="h-3.5 w-3.5 text-[#C79A5B]" />
              Incorporation &amp; Seed Capital
            </div>
            <p className="mt-2 font-editorial text-lg font-medium text-white">
              {formatDateDisplay(company.incorporationDateIso)}
            </p>
            <p className="mt-0.5 text-xs text-[#CBD5E1] tabular-nums">
              Initial capital {formatINRCompact(company.initialCapitalInr)}
            </p>
          </div>

          <div className="p-5 sm:border-b sm:border-l sm:border-white/10 lg:border-b-0 lg:border-l-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-wider text-[#94A3B8] uppercase">
              <Users className="h-3.5 w-3.5 text-[#1E8A76]" />
              Active Board &amp; Shareholders
            </div>
            <p className="mt-2 font-editorial text-lg font-medium text-white">
              {company.currentDirectors.length > 0 ? company.currentDirectors.join(', ') : '—'}
            </p>
            <p className="mt-0.5 text-xs text-[#CBD5E1]">
              {company.latestShareholders ?? '—'} shareholders (latest annual return)
            </p>
          </div>

          <div className="p-5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-wider text-[#94A3B8] uppercase">
              <FileCheck2 className="h-3.5 w-3.5 text-[#C79A5B]" />
              Equity Raised
            </div>
            <p className="mt-2 font-editorial text-lg font-medium text-white tabular-nums">
              {formatINRCompact(company.equityRaisedInr)}
            </p>
            <p className="mt-0.5 text-xs text-[#CBD5E1] tabular-nums">
              {formatNumberIN(company.totalSharesAllotted)} shares allotted
              {company.latestImpliedSharePriceInr ? ` (₹${company.latestImpliedSharePriceInr}/sh)` : ''}
            </p>
          </div>

          <div className="p-5 sm:border-l sm:border-white/10 lg:border-l-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-wider text-[#94A3B8] uppercase">
              <Landmark className="h-3.5 w-3.5 text-[#D97757]" />
              Registered Loans / Charges
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="font-editorial text-lg font-medium text-white tabular-nums">
                {totalLoanRecorded > 0 ? formatINRCompact(totalLoanRecorded) : 'None'}
              </span>
              {loanConflict && (
                <Badge tone="coral" className="!py-0 text-[10px]">
                  Date conflict
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#CBD5E1]">
              {company.loans[0]?.lender ?? 'No lender recorded'} · Repayment filing flagged
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
