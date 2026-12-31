import { AlertTriangle, ArrowRight, CheckCircle2, FileDiff, Scale } from 'lucide-react';
import type { ComparisonViewOptions, ProcessedDataset } from '../../types/filings';
import {
  formatBps,
  formatDateDisplay,
  formatINRCompact,
  formatINRFull,
  formatPercent,
} from '../../lib/formatters';
import { SectionHeader } from '../ui/SectionHeader';
import { Badge } from '../ui/Badge';

interface VersionComparisonsProps {
  dataset: ProcessedDataset;
  options: ComparisonViewOptions;
  onChangeOptions: (next: ComparisonViewOptions) => void;
}

export function VersionComparisons({
  dataset,
  options,
  onChangeOptions,
}: VersionComparisonsProps) {
  const unitComp = dataset.unitComparisons[0] ?? null;
  const revision = dataset.revisions[0] ?? null;

  if (!unitComp && !revision) return null;

  return (
    <section id="comparisons" className="pt-12 sm:pt-16">
      <SectionHeader
        eyebrow="Side-by-Side Reconciliation"
        title="Version & Scale Comparisons"
        description="Toggle between official declared figures and comparative views to understand every revision and suspected unit-label discrepancy without mutating source JSON records."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* S1239 Declared Lakhs vs Analytical Crore Scale */}
        {unitComp && (
          <article className="flex flex-col overflow-hidden rounded-2xl border border-[#E1D9CA] bg-white">
            <div className="border-b border-[#E1D9CA] bg-[#FAF7F1] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#FAECE7] text-[#D97757]">
                      <Scale className="h-4 w-4" />
                    </span>
                    <h3 className="font-editorial text-xl font-medium text-[#111827]">
                      {unitComp.filingId} (FY {unitComp.financialYear}) — Unit-Scale Check
                    </h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                    Only <strong>one MCA record</strong> exists for FY {unitComp.financialYear}. It is{' '}
                    <span className="underline decoration-[#D97757]/60 underline-offset-2">
                      not a revised filing
                    </span>{' '}
                    — it is tagged <code className="rounded bg-[#EFEAE0] px-1 font-mono">{unitComp.declaredUnit}</code> despite
                    sitting directly after a <code className="rounded bg-[#EFEAE0] px-1 font-mono">{unitComp.prevYear?.unit ?? 'crores'}</code> filing.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="coral">Probable Unit Mislabel</Badge>
                  {options.useSuspectedScaleForAnomaly && (
                    <Badge tone="brass">Cr-Scale Preview</Badge>
                  )}
                </div>
              </div>

              {/* Segmented Toggle */}
              <div
                className="mt-4 inline-flex w-full rounded-lg border border-[#CFC4B0] bg-white p-1 sm:w-auto"
                role="group"
                aria-label="S1239 scale comparison mode"
              >
                <button
                  type="button"
                  onClick={() =>
                    onChangeOptions({ ...options, useSuspectedScaleForAnomaly: false })
                  }
                  className={`flex-1 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors sm:flex-none cursor-pointer ${
                    !options.useSuspectedScaleForAnomaly
                      ? 'bg-[#111827] text-[#F7F4ED]'
                      : 'text-[#475569] hover:text-[#111827]'
                  }`}
                >
                  As Declared (Lakhs)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeOptions({ ...options, useSuspectedScaleForAnomaly: true })
                  }
                  className={`flex-1 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors sm:flex-none cursor-pointer ${
                    options.useSuspectedScaleForAnomaly
                      ? 'bg-[#D97757] text-white'
                      : 'text-[#475569] hover:text-[#111827]'
                  }`}
                >
                  Compare Crore Scale (×100)
                </button>
              </div>
            </div>

            <div className="flex-1 p-5 sm:p-6">
              {/* Mobile stacked comparison cards (zero horizontal clipping at 390px) */}
              <div className="space-y-2.5 sm:hidden tabular-nums">
                {[
                  {
                    label: 'Revenue',
                    left: formatINRCompact(unitComp.declaredRevenueInr),
                    leftSub: formatINRFull(unitComp.declaredRevenueInr),
                    right: formatINRCompact(unitComp.suspectedRevenueInr),
                    rightSub: formatINRFull(unitComp.suspectedRevenueInr),
                    rightTone: 'text-[#A9492B]',
                    diff: formatINRCompact(unitComp.revenueDiffInr, { showPlus: true }),
                  },
                  {
                    label: 'Net Profit',
                    left: formatINRCompact(unitComp.declaredProfitInr),
                    leftSub: formatINRFull(unitComp.declaredProfitInr),
                    right: formatINRCompact(unitComp.suspectedProfitInr),
                    rightSub: formatINRFull(unitComp.suspectedProfitInr),
                    rightTone: 'text-[#A9492B]',
                    diff: formatINRCompact(unitComp.profitDiffInr, { showPlus: true }),
                  },
                  {
                    label: 'Net Profit Margin',
                    left: formatPercent(unitComp.marginPct, { decimals: 2 }),
                    right: formatPercent(unitComp.marginPct, { decimals: 2 }),
                    rightTone: 'text-[#1E8A76]',
                    diff: 'Unchanged',
                  },
                  {
                    label: `YoY vs FY ${unitComp.prevYear?.fy}`,
                    left: formatPercent(unitComp.yoyDropDeclaredPct, { showPlus: true }),
                    leftTone: 'text-[#D97757]',
                    right: formatPercent(unitComp.yoyGrowthSuspectedPct, { showPlus: true }),
                    rightTone: 'text-[#1E8A76]',
                    diff: 'Plausible trend',
                  },
                  {
                    label: `Next FY (${unitComp.nextYear?.fy}) YoY`,
                    left: formatPercent(unitComp.yoyJumpNextDeclaredPct, { showPlus: true, decimals: 0 }),
                    leftTone: 'text-[#D97757]',
                    right: formatPercent(unitComp.yoyNextSuspectedPct, { showPlus: true }),
                    rightTone: 'text-[#1E8A76]',
                    diff: 'Plausible trend',
                  },
                ].map((row) => (
                  <div key={row.label} className="rounded-xl border border-[#F0EBE0] bg-[#FAF7F1]/70 p-3">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#334155]">{row.label}</span>
                      <span className="font-medium text-[#64748B]">{row.diff}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-[#64748B]">
                          Declared ({unitComp.declaredUnit})
                        </p>
                        <p className={`mt-0.5 font-semibold ${row.leftTone ?? 'text-[#111827]'}`}>
                          {row.left}
                        </p>
                        {row.leftSub && (
                          <p className="font-mono text-[10px] text-[#64748B]">{row.leftSub}</p>
                        )}
                      </div>
                      <div className="border-l border-[#E1D9CA] pl-3">
                        <p className="text-[10px] uppercase tracking-wider text-[#64748B]">
                          If {unitComp.suspectedUnit} (×100)
                        </p>
                        <p className={`mt-0.5 font-semibold ${row.rightTone}`}>
                          {row.right}
                        </p>
                        {row.rightSub && (
                          <p className="font-mono text-[10px] text-[#64748B]">{row.rightSub}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet 4-column table */}
              <div className="hidden overflow-x-auto sm:block ledger-scroll">
                <table className="w-full min-w-[440px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E1D9CA] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
                      <th className="pb-2.5 pr-3">Metric</th>
                      <th className="pb-2.5 pr-3 text-right">Declared ({unitComp.declaredUnit})</th>
                      <th className="pb-2.5 pr-3 text-right">If {unitComp.suspectedUnit} (×100)</th>
                      <th className="pb-2.5 text-right">Scale Diff</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EBE0] tabular-nums">
                    <tr>
                      <td className="py-3 pr-3 font-medium text-[#334155]">Revenue</td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#111827]">
                        {formatINRCompact(unitComp.declaredRevenueInr)}
                        <div className="font-mono text-[10px] font-normal text-[#64748B]">
                          {formatINRFull(unitComp.declaredRevenueInr)}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#A9492B]">
                        {formatINRCompact(unitComp.suspectedRevenueInr)}
                        <div className="font-mono text-[10px] font-normal text-[#64748B]">
                          {formatINRFull(unitComp.suspectedRevenueInr)}
                        </div>
                      </td>
                      <td className="py-3 text-right text-[#475569]">
                        {formatINRCompact(unitComp.revenueDiffInr, { showPlus: true })}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-3 font-medium text-[#334155]">Net Profit</td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#111827]">
                        {formatINRCompact(unitComp.declaredProfitInr)}
                        <div className="font-mono text-[10px] font-normal text-[#64748B]">
                          {formatINRFull(unitComp.declaredProfitInr)}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#A9492B]">
                        {formatINRCompact(unitComp.suspectedProfitInr)}
                        <div className="font-mono text-[10px] font-normal text-[#64748B]">
                          {formatINRFull(unitComp.suspectedProfitInr)}
                        </div>
                      </td>
                      <td className="py-3 text-right text-[#475569]">
                        {formatINRCompact(unitComp.profitDiffInr, { showPlus: true })}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-3 font-medium text-[#334155]">Net Profit Margin</td>
                      <td className="py-3 pr-3 text-right font-medium text-[#111827]">
                        {formatPercent(unitComp.marginPct, { decimals: 2 })}
                      </td>
                      <td className="py-3 pr-3 text-right font-medium text-[#1E8A76]">
                        {formatPercent(unitComp.marginPct, { decimals: 2 })}
                      </td>
                      <td className="py-3 text-right text-[#1E8A76]">Unchanged</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-3 font-medium text-[#334155]">
                        YoY vs FY {unitComp.prevYear?.fy}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#D97757]">
                        {formatPercent(unitComp.yoyDropDeclaredPct, { showPlus: true })}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#1E8A76]">
                        {formatPercent(unitComp.yoyGrowthSuspectedPct, { showPlus: true })}
                      </td>
                      <td className="py-3 text-right text-[#64748B]">Plausible trend</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-3 font-medium text-[#334155]">
                        Next FY ({unitComp.nextYear?.fy}) YoY
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#D97757]">
                        +{Math.round(unitComp.yoyJumpNextDeclaredPct ?? 0).toLocaleString('en-IN')}%
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#1E8A76]">
                        {formatPercent(unitComp.yoyNextSuspectedPct, { showPlus: true })}
                      </td>
                      <td className="py-3 text-right text-[#64748B]">Plausible trend</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-5 rounded-xl border border-[#D97757]/25 bg-[#FAECE7]/55 p-3.5 text-xs leading-relaxed text-[#475569]">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97757]" />
                  <p>
                    <strong className="text-[#111827]">Why this matters:</strong> Margin invariance ({formatPercent(unitComp.marginPct, { decimals: 2 })} vs neighboring{' '}
                    {formatPercent(unitComp.prevYear?.marginPct, { decimals: 2 })} and{' '}
                    {formatPercent(unitComp.nextYear?.marginPct, { decimals: 2 })}) strongly indicates a unit-entry error rather than a 99% business collapse. LedgerLens{' '}
                    <strong>never overwrites source data</strong> — request the signed PDF AOC-4 filing to confirm.
                  </p>
                </div>
              </div>
            </div>
          </article>
        )}

        {/* S1166 Original vs S1171 Revised Filing Comparison */}
        {revision && (
          <article className="flex flex-col overflow-hidden rounded-2xl border border-[#E1D9CA] bg-white">
            <div className="border-b border-[#E1D9CA] bg-[#FAF7F1] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#E6F3F0] text-[#1E8A76]">
                      <FileDiff className="h-4 w-4" />
                    </span>
                    <h3 className="font-editorial text-xl font-medium text-[#111827]">
                      FY {revision.financialYear} — Original vs Revised Accounts
                    </h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                    Two genuine MCA filings exist for FY {revision.financialYear}:{' '}
                    <span className="font-mono font-semibold">{revision.original.id}</span> (filed{' '}
                    {formatDateDisplay(revision.original.filedIso)}) and{' '}
                    <span className="font-mono font-semibold">{revision.revised.id}</span> (filed{' '}
                    {formatDateDisplay(revision.revised.filedIso)}, {revision.daysBetweenFilings} days later, marked “Revised”).
                  </p>
                </div>
                <Badge tone={options.useOriginalForRevised ? 'brass' : 'emerald'}>
                  {options.useOriginalForRevised
                    ? `Viewing Original (${revision.original.id})`
                    : `Revised Active (${revision.revised.id})`}
                </Badge>
              </div>

              {/* Segmented Toggle */}
              <div
                className="mt-4 inline-flex w-full rounded-lg border border-[#CFC4B0] bg-white p-1 sm:w-auto"
                role="group"
                aria-label="FY 2021-22 original vs revised version toggle"
              >
                <button
                  type="button"
                  onClick={() => onChangeOptions({ ...options, useOriginalForRevised: false })}
                  className={`flex-1 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors sm:flex-none cursor-pointer ${
                    !options.useOriginalForRevised
                      ? 'bg-[#1E8A76] text-white'
                      : 'text-[#475569] hover:text-[#111827]'
                  }`}
                >
                  Revised ({revision.revised.id}) · Default
                </button>
                <button
                  type="button"
                  onClick={() => onChangeOptions({ ...options, useOriginalForRevised: true })}
                  className={`flex-1 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors sm:flex-none cursor-pointer ${
                    options.useOriginalForRevised
                      ? 'bg-[#C79A5B] text-white'
                      : 'text-[#475569] hover:text-[#111827]'
                  }`}
                >
                  Original ({revision.original.id})
                </button>
              </div>
            </div>

            <div className="flex-1 p-5 sm:p-6">
              {/* Mobile stacked revision cards */}
              <div className="space-y-2.5 sm:hidden tabular-nums">
                {[
                  {
                    label: 'Revenue',
                    orig: formatINRCompact(revision.original.revenueInr),
                    origSub: formatINRFull(revision.original.revenueInr),
                    rev: formatINRCompact(revision.revised.revenueInr),
                    revSub: formatINRFull(revision.revised.revenueInr),
                    delta: `${formatINRCompact(revision.revenueDeltaInr, { showPlus: true })} (${formatPercent(revision.revenueDeltaPct, { showPlus: true, decimals: 2 })})`,
                    deltaTone: 'text-[#1E8A76]',
                  },
                  {
                    label: 'Net Profit',
                    orig: formatINRCompact(revision.original.profitInr),
                    origSub: formatINRFull(revision.original.profitInr),
                    rev: formatINRCompact(revision.revised.profitInr),
                    revSub: formatINRFull(revision.revised.profitInr),
                    delta: `${formatINRCompact(revision.profitDeltaInr, { showPlus: true })} (${formatPercent(revision.profitDeltaPct, { showPlus: true, decimals: 2 })})`,
                    deltaTone: 'text-[#D97757]',
                  },
                  {
                    label: 'Net Margin',
                    orig: formatPercent(revision.marginBeforePct, { decimals: 2 }),
                    rev: formatPercent(revision.marginAfterPct, { decimals: 2 }),
                    delta: formatBps(revision.marginDeltaBps),
                    deltaTone: 'text-[#8B6528]',
                  },
                  {
                    label: 'Filing Date',
                    orig: formatDateDisplay(revision.original.filedIso),
                    rev: formatDateDisplay(revision.revised.filedIso),
                    delta: `+${revision.daysBetweenFilings} days`,
                    deltaTone: 'text-[#64748B]',
                  },
                ].map((row) => (
                  <div key={row.label} className="rounded-xl border border-[#F0EBE0] bg-[#FAF7F1]/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#334155]">{row.label}</span>
                      <span className={`font-semibold ${row.deltaTone}`}>{row.delta}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-[#64748B]">
                          Original ({revision.original.id})
                        </p>
                        <p className="mt-0.5 font-medium text-[#475569]">{row.orig}</p>
                        {row.origSub && (
                          <p className="font-mono text-[10px] text-[#64748B]">{row.origSub}</p>
                        )}
                      </div>
                      <div className="border-l border-[#E1D9CA] pl-3">
                        <p className="text-[10px] uppercase tracking-wider text-[#64748B]">
                          Revised ({revision.revised.id})
                        </p>
                        <p className="mt-0.5 font-semibold text-[#111827]">{row.rev}</p>
                        {row.revSub && (
                          <p className="font-mono text-[10px] text-[#64748B]">{row.revSub}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet 4-column table */}
              <div className="hidden overflow-x-auto sm:block ledger-scroll">
                <table className="w-full min-w-[440px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E1D9CA] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
                      <th className="pb-2.5 pr-3">Metric</th>
                      <th className="pb-2.5 pr-3 text-right">Original ({revision.original.id})</th>
                      <th className="pb-2.5 pr-3 text-right">Revised ({revision.revised.id})</th>
                      <th className="pb-2.5 text-right">Revision Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EBE0] tabular-nums">
                    <tr>
                      <td className="py-3 pr-3 font-medium text-[#334155]">Revenue</td>
                      <td className="py-3 pr-3 text-right font-medium text-[#475569]">
                        {formatINRCompact(revision.original.revenueInr)}
                        <div className="font-mono text-[10px] font-normal text-[#64748B]">
                          {formatINRFull(revision.original.revenueInr)}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#111827]">
                        {formatINRCompact(revision.revised.revenueInr)}
                        <div className="font-mono text-[10px] font-normal text-[#64748B]">
                          {formatINRFull(revision.revised.revenueInr)}
                        </div>
                      </td>
                      <td className="py-3 text-right font-semibold text-[#1E8A76]">
                        {formatINRCompact(revision.revenueDeltaInr, { showPlus: true })}
                        <div className="text-[10px] font-medium">
                          {formatPercent(revision.revenueDeltaPct, { showPlus: true, decimals: 2 })}
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-3 font-medium text-[#334155]">Net Profit</td>
                      <td className="py-3 pr-3 text-right font-medium text-[#475569]">
                        {formatINRCompact(revision.original.profitInr)}
                        <div className="font-mono text-[10px] font-normal text-[#64748B]">
                          {formatINRFull(revision.original.profitInr)}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#111827]">
                        {formatINRCompact(revision.revised.profitInr)}
                        <div className="font-mono text-[10px] font-normal text-[#64748B]">
                          {formatINRFull(revision.revised.profitInr)}
                        </div>
                      </td>
                      <td className="py-3 text-right font-semibold text-[#D97757]">
                        {formatINRCompact(revision.profitDeltaInr, { showPlus: true })}
                        <div className="text-[10px] font-medium">
                          {formatPercent(revision.profitDeltaPct, { showPlus: true, decimals: 2 })}
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-3 font-medium text-[#334155]">Net Margin</td>
                      <td className="py-3 pr-3 text-right font-medium text-[#475569]">
                        {formatPercent(revision.marginBeforePct, { decimals: 2 })}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#111827]">
                        {formatPercent(revision.marginAfterPct, { decimals: 2 })}
                      </td>
                      <td className="py-3 text-right font-medium text-[#8B6528]">
                        {formatBps(revision.marginDeltaBps)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-3 font-medium text-[#334155]">Filing Date</td>
                      <td className="py-3 pr-3 text-right text-[#475569]">
                        {formatDateDisplay(revision.original.filedIso)}
                      </td>
                      <td className="py-3 pr-3 text-right font-medium text-[#111827]">
                        {formatDateDisplay(revision.revised.filedIso)}
                      </td>
                      <td className="py-3 text-right text-[#64748B]">
                        +{revision.daysBetweenFilings} days
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-3 font-medium text-[#334155]">Audit Status</td>
                      <td className="py-3 pr-3 text-right">
                        <Badge tone="brass">Superseded</Badge>
                      </td>
                      <td className="py-3 pr-3 text-right">
                        <Badge tone="emerald">Active</Badge>
                      </td>
                      <td className="py-3 text-right text-[#64748B]">
                        <span className="inline-flex items-center gap-1">
                          {revision.original.id} <ArrowRight className="h-3 w-3" /> {revision.revised.id}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-5 rounded-xl border border-[#1E8A76]/25 bg-[#E6F3F0]/55 p-3.5 text-xs leading-relaxed text-[#475569]">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E8A76]" />
                  <p>
                    <strong className="text-[#111827]">Reconciliation note:</strong> Restated revenue rose{' '}
                    <strong>{formatINRCompact(revision.revenueDeltaInr, { showPlus: true })}</strong> while profit decreased{' '}
                    <strong>{formatINRCompact(revision.profitDeltaInr)}</strong> — typically reflecting higher recognized costs, tax adjustments, or audit reclassifications. Both records remain intact in the Filing History below.
                  </p>
                </div>
              </div>
            </div>
          </article>
        )}
      </div>
    </section>
  );
}
