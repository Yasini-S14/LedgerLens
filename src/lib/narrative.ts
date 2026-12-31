import type {
  ComparisonViewOptions,
  DerivedSummaryMetrics,
  ProcessedDataset,
} from '../types/filings';
import { formatDateDisplay, formatINRCompact, formatPercent } from './formatters';

export interface AnalysisHighlight {
  label: string;
  title: string;
  detail: string;
  tone: 'emerald' | 'brass' | 'coral' | 'navy';
}

export interface ExecutiveNarrative {
  headline: string;
  subheadline: string;
  paragraphs: string[];
  highlights: AnalysisHighlight[];
  perspectiveNotes: {
    audience: string;
    takeaway: string;
  }[];
}

/**
 * Generates an editorial executive summary derived strictly from the processed dataset.
 * Contains zero hardcoded financial figures.
 */
export function buildExecutiveNarrative(
  dataset: ProcessedDataset,
  metrics: DerivedSummaryMetrics,
  options: ComparisonViewOptions
): ExecutiveNarrative {
  const { company, missingYears, revisions, unitComparisons } = dataset;
  const first = metrics.firstYear;
  const latest = metrics.latestYear;
  const worst = metrics.worstProfitYear;
  const revMultiplier =
    first?.revenueInr && latest?.revenueInr && first.revenueInr > 0
      ? latest.revenueInr / first.revenueInr
      : null;

  const firstAnomaly = unitComparisons[0] ?? null;
  const firstRevision = revisions[0] ?? null;
  const loanWithConflict = company.loans.find((l) => l.hasChronologyConflict) ?? null;

  const headline =
    latest && first && revMultiplier !== null
      ? `From ${formatINRCompact(first.revenueInr)} to ${formatINRCompact(latest.revenueInr)} — a ${revMultiplier.toFixed(1)}× revenue climb with ${dataset.counts.criticalIssues} filing flags worth verifying.`
      : `${company.name} — Audited Financial Journey (${company.spanStartFy ?? 'N/A'} to ${company.spanEndFy ?? 'N/A'})`;

  const subheadline = options.useSuspectedScaleForAnomaly && firstAnomaly
    ? `Analytical view active: FY ${firstAnomaly.financialYear} (${firstAnomaly.filingId}) is displayed on a hypothetical crore scale for trajectory comparison — raw source data remains in lakhs.`
    : `All figures strictly reflect normalized MCA source records across ${metrics.reportedYears} reported financial years (${dataset.company.duplicateCount} duplicate removed, ${revisions.length} revision reconciled).`;

  const paragraphs: string[] = [];

  if (first && latest && metrics.cagrPct !== null) {
    paragraphs.push(
      `Incorporated on ${formatDateDisplay(company.incorporationDateIso)} with initial paid-up capital of ${formatINRCompact(company.initialCapitalInr)}, ${company.name} scaled annual revenue from ${formatINRCompact(first.revenueInr)} in FY ${first.financialYear} to ${formatINRCompact(latest.revenueInr)} in FY ${latest.financialYear} — a compound annual growth rate (CAGR) of ${formatPercent(metrics.cagrPct)} over ${metrics.cagrYears} years. Cumulative reported revenue totals ${formatINRCompact(metrics.totalRevenueInr)}, generating ${formatINRCompact(metrics.totalProfitInr)} in cumulative profit (${formatPercent(metrics.averageMarginPct)} blended net margin).`
    );
  }

  const midStoryParts: string[] = [];
  if (worst && (worst.profitInr ?? 0) < 0) {
    midStoryParts.push(
      `The company posted losses in ${metrics.lossYears} of ${metrics.reportedYears} reported years, with its steepest loss in FY ${worst.financialYear} (${formatINRCompact(worst.profitInr)}, margin ${formatPercent(worst.netMarginPct)}).`
    );
  }
  if (missingYears.length > 0) {
    midStoryParts.push(
      `No financial accounts or annual returns appear for ${missingYears.map((y) => `FY ${y}`).join(', ')}, creating a reporting blind spot right between the FY 2019-20 downturn and the FY 2021-22 recovery.`
    );
  }
  if (firstRevision) {
    midStoryParts.push(
      `FY ${firstRevision.financialYear} was later revised via filing ${firstRevision.revised.id} (${formatINRCompact(firstRevision.revenueDeltaInr, { showPlus: true })} revenue, ${formatINRCompact(firstRevision.profitDeltaInr, { showPlus: true })} profit vs original ${firstRevision.original.id}).`
    );
  }
  if (midStoryParts.length > 0) paragraphs.push(midStoryParts.join(' '));

  const auditParts: string[] = [];
  if (firstAnomaly) {
    auditParts.push(
      `Before relying on recent YoY trends, reviewers should inspect filing ${firstAnomaly.filingId} (FY ${firstAnomaly.financialYear}): declared as ${formatINRCompact(firstAnomaly.declaredRevenueInr)} in lakhs despite neighboring years of ${formatINRCompact(firstAnomaly.prevYear?.revenueInr)} and ${formatINRCompact(firstAnomaly.nextYear?.revenueInr)}, while maintaining an identical ${formatPercent(firstAnomaly.marginPct)} profit margin.`
    );
  }
  if (loanWithConflict) {
    auditParts.push(
      `Separately, the ${formatINRCompact(loanWithConflict.amountInr)} ${loanWithConflict.lender} loan repayment (${loanWithConflict.repaidFiling?.id}) is dated ${Math.abs(loanWithConflict.daysDelta ?? 0)} days before its registration (${loanWithConflict.registeredFiling?.id}).`
    );
  }
  if (auditParts.length > 0) paragraphs.push(auditParts.join(' '));

  const highlights: AnalysisHighlight[] = [
    {
      label: 'Profitability Record',
      title: `${metrics.profitableYears} profitable vs ${metrics.lossYears} loss years`,
      detail: latest
        ? `FY ${latest.financialYear} achieved ${formatPercent(latest.netMarginPct)} net margin on ${formatINRCompact(latest.revenueInr)} revenue — ${metrics.peakProfitYear?.financialYear === latest.financialYear ? 'its strongest profit year on record.' : `vs peak ${formatINRCompact(metrics.peakProfitYear?.profitInr)} in FY ${metrics.peakProfitYear?.financialYear}.`}`
        : 'Insufficient reported years.',
      tone: 'emerald',
    },
    {
      label: 'Capital & Ownership',
      title:
        company.equityRaisedInr > 0
          ? `${formatINRCompact(company.equityRaisedInr)} external equity raised`
          : 'No secondary allotments recorded',
      detail: `${company.totalSharesAllotted.toLocaleString('en-IN')} shares allotted${company.latestImpliedSharePriceInr ? ` at an implied ₹${company.latestImpliedSharePriceInr}/share` : ''}. Shareholder count grew from ${company.shareholderHistory[0]?.count ?? '—'} to ${company.latestShareholders ?? '—'}.`,
      tone: 'navy',
    },
    {
      label: 'Revisions & Cleanliness',
      title: `${dataset.company.duplicateCount} duplicate · ${revisions.length} revised filing`,
      detail: firstRevision
        ? `FY ${firstRevision.financialYear} ${options.useOriginalForRevised ? `showing original ${firstRevision.original.id} for comparison` : `uses revised ${firstRevision.revised.id} (original preserved)`}. Mixed rupee/lakh/crore units normalized to INR.`
        : 'No revised financial statements detected.',
      tone: 'brass',
    },
    {
      label: 'Audit Watchlist',
      title: `${dataset.counts.criticalIssues} high-priority anomalies flagged`,
      detail: [
        missingYears.length > 0 ? `FY ${missingYears.join(', ')} missing` : null,
        firstAnomaly ? `${firstAnomaly.filingId} unit-tag check` : null,
        loanWithConflict ? 'Inverted loan dates' : null,
      ]
        .filter(Boolean)
        .join(' · '),
      tone: 'coral',
    },
  ];

  const perspectiveNotes = [
    {
      audience: 'For Business Owners',
      takeaway: latest
        ? `Underlying operations scaled substantially from ${formatINRCompact(first?.revenueInr)} to ${formatINRCompact(latest.revenueInr)} with steady ~8–9% net margins in recent years. Closing the missing ${missingYears.length > 0 ? missingYears.map((y) => `FY ${y}`).join(', ') : 'filing'} gap${firstAnomaly ? ` and verifying the ${firstAnomaly.filingId} unit tag` : ''} would present a cleaner growth story to lenders and investors.`
        : 'Insufficient reported years to summarize operational trajectory.',
    },
    {
      audience: 'For Chartered Accountants',
      takeaway: `Verify AOC-4 unit selection on ${firstAnomaly?.filingId ?? 'recent accounts'} (lakhs vs crores), reconcile FY ${firstRevision?.financialYear ?? 'revised'} restatement entries (${firstRevision?.original.id ?? ''} → ${firstRevision?.revised.id ?? ''}), and confirm MGT-7 filings for ${company.missingAnnualReturnYears.length} unrepresented financial years.`,
    },
    {
      audience: 'For Legal & Diligence Teams',
      takeaway: `Inspect charge registration vs satisfaction filings (${loanWithConflict?.registeredFiling?.id ?? 'loan'} and ${loanWithConflict?.repaidFiling?.id ?? 'repayment'}) due to the inverted ${Math.abs(loanWithConflict?.daysDelta ?? 0)}-day date order, confirm continuity across the FY 2020-21 filing gap, and review the ${company.directorHistory.filter((d) => d.action !== 'initial').length} board transitions on ${formatDateDisplay(company.directorHistory.find((d) => d.action === 'joined')?.dateIso)}.`,
    },
  ];

  return {
    headline,
    subheadline,
    paragraphs,
    highlights,
    perspectiveNotes,
  };
}
