import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  IndianRupee,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import type { ComparisonViewOptions, DerivedSummaryMetrics, ProcessedDataset } from '../../types/filings';
import { formatINRCompact, formatINRFull, formatPercent } from '../../lib/formatters';
import { Badge } from '../ui/Badge';

interface KpiGridProps {
  dataset: ProcessedDataset;
  metrics: DerivedSummaryMetrics;
  options: ComparisonViewOptions;
}

export function KpiGrid({ dataset, metrics, options }: KpiGridProps) {
  const latest = metrics.latestYear;
  const previous = metrics.previousYear;
  const yoyRev = latest?.yoyRevenuePct ?? null;
  const yoyProfit = latest?.yoyProfitPct ?? null;

  const isLatestExtremeAnomaly =
    !options.useSuspectedScaleForAnomaly &&
    yoyRev !== null &&
    Math.abs(yoyRev) > 500;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* Latest Revenue */}
      <article className="flex flex-col justify-between rounded-xl border border-[#E1D9CA] bg-white p-5 transition-colors hover:border-[#CFC4B0]">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-[0.12em] text-[#64748B] uppercase">
              Latest Revenue
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F3F0] text-[#1E8A76]">
              <IndianRupee className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-3 font-editorial text-3xl font-medium tracking-tight text-[#111827] tabular-nums">
            {formatINRCompact(latest?.revenueInr)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">
            Exact: {formatINRFull(latest?.revenueInr)}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EBE0] pt-3">
          <span className="text-[11px] font-medium text-[#475569]">
            FY {latest?.financialYear ?? '—'} · {latest?.filingId ?? '—'}
          </span>
          {yoyRev !== null && (
            <Badge
              tone={isLatestExtremeAnomaly ? 'coral' : yoyRev >= 0 ? 'emerald' : 'coral'}
              title={
                isLatestExtremeAnomaly
                  ? `Driven by declared lakhs scale on FY ${previous?.financialYear} (${previous?.filingId}). Toggle crore comparison below to inspect normalized growth.`
                  : `Year-over-year vs FY ${previous?.financialYear}`
              }
            >
              {yoyRev >= 0 ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {Math.abs(yoyRev) > 999
                ? `${yoyRev > 0 ? '+' : ''}${Math.round(yoyRev).toLocaleString('en-IN')}% YoY*`
                : `${formatPercent(yoyRev, { showPlus: true })} YoY`}
            </Badge>
          )}
        </div>
      </article>

      {/* Latest Profit */}
      <article className="flex flex-col justify-between rounded-xl border border-[#E1D9CA] bg-white p-5 transition-colors hover:border-[#CFC4B0]">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-[0.12em] text-[#64748B] uppercase">
              Latest Net Profit
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F3F0] text-[#1E8A76]">
              <TrendingUp className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-3 font-editorial text-3xl font-medium tracking-tight text-[#111827] tabular-nums">
            {formatINRCompact(latest?.profitInr)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">
            Net margin: {formatPercent(latest?.netMarginPct, { decimals: 2 })}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EBE0] pt-3">
          <span className="text-[11px] font-medium text-[#475569]">
            {metrics.profitableYears} profit / {metrics.lossYears} loss FYs
          </span>
          {yoyProfit !== null && (
            <Badge
              tone={isLatestExtremeAnomaly ? 'coral' : yoyProfit >= 0 ? 'emerald' : 'coral'}
            >
              {yoyProfit >= 0 ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {Math.abs(yoyProfit) > 999
                ? `${yoyProfit > 0 ? '+' : ''}${Math.round(yoyProfit).toLocaleString('en-IN')}%*`
                : `${formatPercent(yoyProfit, { showPlus: true })} YoY`}
            </Badge>
          )}
        </div>
      </article>

      {/* Cumulative Reported Revenue & Profit */}
      <article className="flex flex-col justify-between rounded-xl border border-[#E1D9CA] bg-white p-5 transition-colors hover:border-[#CFC4B0]">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-[0.12em] text-[#64748B] uppercase">
              Cumulative Revenue
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F7EFE2] text-[#8B6528]">
              <BarChart3 className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-3 font-editorial text-3xl font-medium tracking-tight text-[#111827] tabular-nums">
            {formatINRCompact(metrics.totalRevenueInr)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">
            Cumulative profit: {formatINRCompact(metrics.totalProfitInr)}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EBE0] pt-3">
          <span className="text-[11px] font-medium text-[#475569]">
            {metrics.reportedYears} reported FYs (excl. dup/rev)
          </span>
          <Badge tone={options.useSuspectedScaleForAnomaly ? 'brass' : 'neutral'}>
            {options.useSuspectedScaleForAnomaly ? 'Cr-scaled' : 'Declared'}
          </Badge>
        </div>
      </article>

      {/* CAGR & Data Integrity */}
      <article className="flex flex-col justify-between rounded-xl border border-[#E1D9CA] bg-white p-5 transition-colors hover:border-[#CFC4B0]">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-[0.12em] text-[#64748B] uppercase">
              Revenue CAGR ({metrics.cagrYears}Y)
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FAECE7] text-[#D97757]">
              <ShieldAlert className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-3 font-editorial text-3xl font-medium tracking-tight text-[#111827] tabular-nums">
            {formatPercent(metrics.cagrPct)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">
            Blended margin: {formatPercent(metrics.averageMarginPct, { decimals: 2 })}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EBE0] pt-3">
          <span className="text-[11px] font-medium text-[#475569]">
            {dataset.missingYears.length} missing · {dataset.revisions.length} rev · {dataset.company.duplicateCount} dup
          </span>
          <Badge tone={dataset.counts.criticalIssues > 0 ? 'coral' : 'emerald'}>
            {dataset.counts.criticalIssues} flags
          </Badge>
        </div>
      </article>
    </div>
  );
}
