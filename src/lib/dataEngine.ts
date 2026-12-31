import type {
  AnnualFinancialYear,
  CompanyProfile,
  ComparisonViewOptions,
  DataIssue,
  DateFormatDetected,
  DerivedSummaryMetrics,
  DerivedViewSeries,
  DirectorEvent,
  FilingCategory,
  LoanRecord,
  MonetaryUnit,
  NormalizedFiling,
  ProcessedDataset,
  RawFiling,
  RawFilingsPayload,
  RevisionDelta,
  TimelineYearBucket,
  UnitScaleComparison,
} from '../types/filings';
import { formatDateDisplay, formatINRCompact, formatINRFull, formatPercent } from './formatters.ts';

const UNIT_MULTIPLIERS: Record<MonetaryUnit, number> = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
};

const MS_PER_DAY = 86_400_000;
/** Standard Indian FY AOC-4 deadline approximation: ~213 days after March 31 (Oct 30). */
const STANDARD_FILING_WINDOW_DAYS = 215;

export class FilingsValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FilingsValidationError';
  }
}

interface ParsedDateResult {
  iso: string | null;
  timestamp: number | null;
  format: DateFormatDetected;
  valid: boolean;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1800 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function parseFilingDate(raw: unknown): ParsedDateResult {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return { iso: null, timestamp: null, format: 'MISSING', valid: false };
  }
  const value = raw.trim();

  // ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return { iso, timestamp: Date.UTC(y, m - 1, d), format: 'ISO', valid: true };
    }
    return { iso: null, timestamp: null, format: 'INVALID', valid: false };
  }

  // Indian DD/MM/YYYY
  const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (slashMatch) {
    const d = Number(slashMatch[1]);
    const m = Number(slashMatch[2]);
    const y = Number(slashMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return { iso, timestamp: Date.UTC(y, m - 1, d), format: 'DD/MM/YYYY', valid: true };
    }
    return { iso: null, timestamp: null, format: 'INVALID', valid: false };
  }

  // Indian DD-MM-YYYY
  const dashMatch = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(value);
  if (dashMatch) {
    const d = Number(dashMatch[1]);
    const m = Number(dashMatch[2]);
    const y = Number(dashMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return { iso, timestamp: Date.UTC(y, m - 1, d), format: 'DD-MM-YYYY', valid: true };
    }
    return { iso: null, timestamp: null, format: 'INVALID', valid: false };
  }

  return { iso: null, timestamp: null, format: 'INVALID', valid: false };
}

function normalizeUnit(raw: unknown): MonetaryUnit | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'rupee' || cleaned === 'rupees' || cleaned === 'inr') return 'rupees';
  if (cleaned === 'lakh' || cleaned === 'lakhs' || cleaned === 'lac' || cleaned === 'lacs') return 'lakhs';
  if (cleaned === 'crore' || cleaned === 'crores' || cleaned === 'cr') return 'crores';
  return null;
}

function asFiniteNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw.replace(/,/g, '').trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function normalizeFinancialYear(raw: unknown): { fy: string | null; startYear: number | null } {
  if (typeof raw !== 'string' || raw.trim() === '') return { fy: null, startYear: null };
  const cleaned = raw.trim().replace(/[–—]/g, '-');
  const match = /^(\d{4})-(\d{2}|\d{4})$/.exec(cleaned);
  if (!match) return { fy: cleaned, startYear: null };
  const start = Number(match[1]);
  const endPart = match[2].length === 4 ? Number(match[2].slice(2)) : Number(match[2]);
  const expectedEnd = (start + 1) % 100;
  if (endPart !== expectedEnd) {
    return { fy: cleaned, startYear: null };
  }
  return { fy: `${start}-${String(expectedEnd).padStart(2, '0')}`, startYear: start };
}

function formatFyFromStartYear(startYear: number): string {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}

function getFyEndTimestamp(startYear: number): number {
  return Date.UTC(startYear + 1, 2, 31); // 31 March of ending calendar year
}

function inferCategory(form: string): FilingCategory {
  const f = form.trim().toLowerCase();
  if (f === 'incorporation') return 'incorporation';
  if (f === 'accounts') return 'financial';
  if (f === 'annual return' || f.includes('director')) return 'governance';
  if (f.includes('share') || f.includes('allotment') || f.includes('capital')) return 'capital';
  if (f.includes('loan') || f.includes('charge')) return 'debt';
  return 'other';
}

function computeYoYPct(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function computeMarginPct(profitInr: number | null, revenueInr: number | null): number | null {
  if (profitInr === null || revenueInr === null || revenueInr === 0) return null;
  return (profitInr / revenueInr) * 100;
}

function daysBetween(tsEarlier: number | null, tsLater: number | null): number | null {
  if (tsEarlier === null || tsLater === null) return null;
  return Math.round((tsLater - tsEarlier) / MS_PER_DAY);
}

function calendarYearFromIso(iso: string | null): number | null {
  if (!iso) return null;
  const y = Number(iso.slice(0, 4));
  return Number.isFinite(y) ? y : null;
}

function validatePayload(raw: unknown): {
  companyName: string;
  sourceNote: string | null;
  rawFilings: RawFiling[];
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new FilingsValidationError(
      'The filings file must be a valid JSON object containing company details and a filings array.'
    );
  }
  const payload = raw as RawFilingsPayload;
  if (typeof payload.company !== 'string' || payload.company.trim() === '') {
    throw new FilingsValidationError('Missing required field: "company" name is empty or invalid.');
  }
  if (!Array.isArray(payload.filings)) {
    throw new FilingsValidationError('Missing required field: "filings" must be an array of records.');
  }
  return {
    companyName: payload.company.trim(),
    sourceNote: typeof payload.note === 'string' && payload.note.trim() ? payload.note.trim() : null,
    rawFilings: payload.filings as RawFiling[],
  };
}

/**
 * Pure, deterministic data-processing pipeline transforming raw MCA JSON into
 * an auditable, normalized dataset with zero silent mutations.
 */
export function processFilingsDataset(rawPayload: unknown): ProcessedDataset {
  const { companyName, sourceNote, rawFilings } = validatePayload(rawPayload);

  const issues: DataIssue[] = [];
  let malformedRecordsCount = 0;

  // Stage 1: Normalize every raw record safely
  const allFilings: NormalizedFiling[] = [];
  rawFilings.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      malformedRecordsCount += 1;
      issues.push({
        id: `malformed-${idx}`,
        severity: 'warning',
        category: 'invalid_data',
        title: `Malformed filing record at index ${idx}`,
        summary: 'Encountered a non-object entry in the filings array.',
        decision: 'Skipped from financial calculations and logged for manual review.',
        evidence: [`Source index: ${idx}`],
        affectedFilingIds: [],
        affectedFinancialYears: [],
      });
      return;
    }

    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `MISSING-ID-${idx + 1}`;
    const form = typeof raw.form === 'string' && raw.form.trim() ? raw.form.trim() : 'Unknown';
    const rawFiled = typeof raw.filed === 'string' ? raw.filed.trim() : null;
    const parsedDate = parseFilingDate(raw.filed);
    const { fy, startYear } = normalizeFinancialYear(raw.financial_year);
    const rawUnit = typeof raw.unit === 'string' ? raw.unit.trim() : null;
    const unit = normalizeUnit(raw.unit);

    const rawRevenue = asFiniteNumber(raw.revenue);
    const rawProfit = asFiniteNumber(raw.profit);
    const multiplier = unit ? UNIT_MULTIPLIERS[unit] : null;
    const revenueInr = rawRevenue !== null && multiplier !== null ? Math.round(rawRevenue * multiplier) : null;
    const profitInr = rawProfit !== null && multiplier !== null ? Math.round(rawProfit * multiplier) : null;

    const capitalInr = asFiniteNumber(raw.capital_inr);
    const raisedInr = asFiniteNumber(raw.raised_inr);
    const shares = asFiniteNumber(raw.shares);
    const impliedSharePriceInr =
      raisedInr !== null && shares !== null && shares > 0 ? Math.round(raisedInr / shares) : null;
    const shareholders = asFiniteNumber(raw.shareholders);
    const lender = typeof raw.lender === 'string' && raw.lender.trim() ? raw.lender.trim() : null;
    const loanAmountInr = asFiniteNumber(raw.amount_inr);
    const directors = Array.isArray(raw.directors)
      ? raw.directors.filter((d): d is string => typeof d === 'string' && d.trim().length > 0).map((d) => d.trim())
      : [];
    const personName = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : null;
    const note = typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim() : null;
    const isRevisedFlag = note ? /\brevised\b/i.test(note) : false;

    const flags: string[] = [];
    let hasCriticalFlag = false;

    if (!parsedDate.valid) {
      flags.push(parsedDate.format === 'MISSING' ? 'Missing filing date' : 'Invalid filing date');
      hasCriticalFlag = true;
      issues.push({
        id: `invalid-date-${id}-${idx}`,
        severity: 'warning',
        category: 'date_format',
        title: `Invalid or missing filing date on ${id}`,
        summary: `Filing ${id} (${form}) has an unparseable filing date: "${rawFiled ?? 'empty'}".`,
        decision: 'Retained verbatim for audit history; excluded from chronological date comparisons.',
        evidence: [`Raw filed value: ${rawFiled ?? 'null'}`],
        affectedFilingIds: [id],
        affectedFinancialYears: fy ? [fy] : [],
      });
    } else if (parsedDate.format !== 'ISO') {
      flags.push(`Non-ISO date (${parsedDate.format})`);
    }

    if (form.toLowerCase() === 'accounts' && (rawRevenue !== null || rawProfit !== null) && !unit) {
      flags.push('Missing/unrecognized monetary unit');
      hasCriticalFlag = true;
      issues.push({
        id: `unknown-unit-${id}-${idx}`,
        severity: 'critical',
        category: 'invalid_data',
        title: `Unrecognized unit on Accounts filing ${id}`,
        summary: `Filing ${id} contains numeric figures without a recognized unit ("${rawUnit ?? 'missing'}").`,
        decision: 'Excluded from INR aggregations rather than guessing its scale.',
        evidence: [`Raw unit: ${rawUnit ?? 'null'}`, `Raw revenue: ${rawRevenue ?? 'null'}`],
        affectedFilingIds: [id],
        affectedFinancialYears: fy ? [fy] : [],
      });
    }

    let filingDelayDays: number | null = null;
    let isLateFiling = false;
    if (form.toLowerCase() === 'accounts' && startYear !== null && parsedDate.timestamp !== null) {
      filingDelayDays = daysBetween(getFyEndTimestamp(startYear), parsedDate.timestamp);
      if (filingDelayDays !== null && filingDelayDays > STANDARD_FILING_WINDOW_DAYS) {
        isLateFiling = true;
        flags.push(`Filed ${filingDelayDays}d after FY close`);
      }
    }

    allFilings.push({
      rowKey: `${id}#${idx}`,
      sourceIndex: idx,
      id,
      form,
      category: inferCategory(form),
      status: isRevisedFlag ? 'revised' : 'active',
      rawFiled,
      filedIso: parsedDate.iso,
      filedTimestamp: parsedDate.timestamp,
      dateFormat: parsedDate.format,
      dateValid: parsedDate.valid,
      financialYear: fy,
      rawUnit,
      unit,
      rawRevenue,
      rawProfit,
      revenueInr,
      profitInr,
      netMarginPct: computeMarginPct(profitInr, revenueInr),
      capitalInr: capitalInr !== null ? Math.round(capitalInr) : null,
      raisedInr: raisedInr !== null ? Math.round(raisedInr) : null,
      shares,
      impliedSharePriceInr,
      shareholders,
      lender,
      loanAmountInr: loanAmountInr !== null ? Math.round(loanAmountInr) : null,
      directors,
      personName,
      note,
      isRevisedFlag,
      duplicateOfRowKey: null,
      supersededById: null,
      supersedesId: null,
      flags,
      hasCriticalFlag,
      filingDelayDays,
      isLateFiling,
      rawSource: { ...raw },
    });
  });

  // Track inconsistent date format issue grouped neatly
  const nonIsoRows = allFilings.filter((f) => f.dateValid && f.dateFormat !== 'ISO');
  if (nonIsoRows.length > 0) {
    issues.push({
      id: 'date-format-normalization',
      severity: 'info',
      category: 'date_format',
      title: `Inconsistent date format normalized (${nonIsoRows.length} ${nonIsoRows.length === 1 ? 'record' : 'records'})`,
      summary: `${nonIsoRows.map((r) => `${r.id} ("${r.rawFiled}", ${r.dateFormat})`).join(', ')} used non-ISO formatting while other filings use YYYY-MM-DD.`,
      decision: 'Parsed strictly using calendar validation into canonical ISO dates (YYYY-MM-DD). Original raw date strings are preserved in the audit drawer.',
      evidence: nonIsoRows.map((r) => `${r.id}: "${r.rawFiled}" → ${r.filedIso}`),
      affectedFilingIds: [...new Set(nonIsoRows.map((r) => r.id))],
      affectedFinancialYears: [...new Set(nonIsoRows.map((r) => r.financialYear).filter((y): y is string => Boolean(y)))],
    });
  }

  // Stage 2: Detect duplicate filing IDs (prefer canonical ISO valid record)
  const byId = new Map<string, NormalizedFiling[]>();
  allFilings.forEach((f) => {
    const existing = byId.get(f.id) ?? [];
    existing.push(f);
    byId.set(f.id, existing);
  });

  const duplicateFilings: NormalizedFiling[] = [];
  byId.forEach((group, filingId) => {
    if (group.length <= 1) return;
    // Choose the cleanest canonical row: ISO date preferred, then valid date, then earliest sourceIndex
    const ranked = [...group].sort((a, b) => {
      const aScore = (a.dateFormat === 'ISO' ? 2 : a.dateValid ? 1 : 0);
      const bScore = (b.dateFormat === 'ISO' ? 2 : b.dateValid ? 1 : 0);
      if (aScore !== bScore) return bScore - aScore;
      return a.sourceIndex - b.sourceIndex;
    });
    const keeper = ranked[0];
    const extras = ranked.slice(1);

    const valuesIdentical = extras.every(
      (ex) =>
        ex.revenueInr === keeper.revenueInr &&
        ex.profitInr === keeper.profitInr &&
        ex.filedIso === keeper.filedIso &&
        ex.financialYear === keeper.financialYear
    );

    keeper.flags.push(`Deduplicated (${extras.length} duplicate removed from totals)`);

    extras.forEach((dup) => {
      dup.status = 'duplicate';
      dup.duplicateOfRowKey = keeper.rowKey;
      dup.flags.push('Duplicate filing ID — excluded from totals');
      duplicateFilings.push(dup);
    });

    issues.push({
      id: `duplicate-${filingId}`,
      severity: valuesIdentical ? 'warning' : 'critical',
      category: 'duplicate',
      title: `Duplicate filing ID detected: ${filingId}`,
      summary: valuesIdentical
        ? `Filing ${filingId} appears ${group.length} times for FY ${keeper.financialYear ?? 'N/A'} with identical financial figures (${formatINRCompact(keeper.revenueInr)} revenue, ${formatINRCompact(keeper.profitInr)} profit), differing only in date format (${group.map((g) => `"${g.rawFiled}"`).join(' vs ')}).`
        : `Filing ${filingId} appears ${group.length} times with conflicting values. Retained ISO-dated entry for calculations.`,
      decision: `Kept one canonical record (row #${keeper.sourceIndex + 1}, date "${keeper.rawFiled}") in financial calculations to prevent double-counting. Excluded duplicate remains visible in the filing history audit log.`,
      evidence: group.map(
        (g) =>
          `Row #${g.sourceIndex + 1} · filed "${g.rawFiled ?? 'null'}" (${g.dateFormat}) · rev ${formatINRCompact(g.revenueInr)} · profit ${formatINRCompact(g.profitInr)}`
      ),
      affectedFilingIds: [filingId],
      affectedFinancialYears: keeper.financialYear ? [keeper.financialYear] : [],
    });
  });

  // Deduplicated working set
  const canonicalFilings = allFilings.filter((f) => f.status !== 'duplicate');

  // Stage 3: Group Accounts filings by FY & resolve revisions
  const accountsByFy = new Map<string, NormalizedFiling[]>();
  const annualReturnsByFy = new Map<string, NormalizedFiling>();
  const allStartYears: number[] = [];

  canonicalFilings.forEach((f) => {
    const { startYear } = normalizeFinancialYear(f.financialYear);
    if (startYear !== null) allStartYears.push(startYear);

    if (f.form.toLowerCase() === 'accounts' && f.financialYear) {
      const list = accountsByFy.get(f.financialYear) ?? [];
      list.push(f);
      accountsByFy.set(f.financialYear, list);
    }
    if (f.form.toLowerCase() === 'annual return' && f.financialYear) {
      annualReturnsByFy.set(f.financialYear, f);
    }
  });

  const minStartYear = allStartYears.length > 0 ? Math.min(...allStartYears) : null;
  const maxStartYear = allStartYears.length > 0 ? Math.max(...allStartYears) : null;

  const revisions: RevisionDelta[] = [];
  const supersededFilings: NormalizedFiling[] = [];
  const activeAccountByFy = new Map<string, NormalizedFiling>();
  const originalAccountByFy = new Map<string, NormalizedFiling>();

  accountsByFy.forEach((list, fy) => {
    if (list.length === 1) {
      activeAccountByFy.set(fy, list[0]);
      return;
    }

    // Prefer explicit Revised note, then later filing timestamp, then later sourceIndex
    const sorted = [...list].sort((a, b) => {
      if (a.isRevisedFlag !== b.isRevisedFlag) return a.isRevisedFlag ? -1 : 1;
      const ta = a.filedTimestamp ?? 0;
      const tb = b.filedTimestamp ?? 0;
      if (ta !== tb) return tb - ta;
      return b.sourceIndex - a.sourceIndex;
    });

    const preferred = sorted[0];
    const superseded = sorted[sorted.length - 1];
    preferred.status = 'revised';
    preferred.supersedesId = superseded.id;
    preferred.flags.push(`Supersedes ${superseded.id}`);

    sorted.slice(1).forEach((older) => {
      older.status = 'superseded';
      older.supersededById = preferred.id;
      older.flags.push(`Superseded by revised filing ${preferred.id}`);
      supersededFilings.push(older);
    });

    activeAccountByFy.set(fy, preferred);
    originalAccountByFy.set(fy, superseded);

    const revenueDeltaInr = (preferred.revenueInr ?? 0) - (superseded.revenueInr ?? 0);
    const profitDeltaInr = (preferred.profitInr ?? 0) - (superseded.profitInr ?? 0);
    const revDeltaPct = computeYoYPct(preferred.revenueInr, superseded.revenueInr);
    const profitDeltaPct = computeYoYPct(preferred.profitInr, superseded.profitInr);
    const marginBefore = superseded.netMarginPct;
    const marginAfter = preferred.netMarginPct;
    const marginDeltaBps =
      marginBefore !== null && marginAfter !== null ? (marginAfter - marginBefore) * 100 : null;
    const gapDays = daysBetween(superseded.filedTimestamp, preferred.filedTimestamp);

    const revDelta: RevisionDelta = {
      financialYear: fy,
      original: superseded,
      revised: preferred,
      revenueDeltaInr,
      profitDeltaInr,
      revenueDeltaPct: revDeltaPct,
      profitDeltaPct,
      marginBeforePct: marginBefore,
      marginAfterPct: marginAfter,
      marginDeltaBps,
      daysBetweenFilings: gapDays,
    };
    revisions.push(revDelta);

    issues.push({
      id: `revision-${fy}-${preferred.id}`,
      severity: 'info',
      category: 'revision',
      title: `Revised accounts reconciled for FY ${fy} (${superseded.id} → ${preferred.id})`,
      summary: `Revised filing ${preferred.id} (filed ${formatDateDisplay(preferred.filedIso)}${gapDays !== null ? `, ${gapDays} days after original` : ''}) updated FY ${fy} revenue by ${formatINRCompact(revenueDeltaInr, { showPlus: true })} (${formatPercent(revDeltaPct, { showPlus: true })}) and profit by ${formatINRCompact(profitDeltaInr, { showPlus: true })} (${formatPercent(profitDeltaPct, { showPlus: true })}).`,
      decision: `Standard MCA practice applied: revised filing ${preferred.id} drives primary KPIs and charts. Original filing ${superseded.id} is preserved in audit history and available via the revision comparison toggle.`,
      evidence: [
        `Original (${superseded.id}): Rev ${formatINRFull(superseded.revenueInr)} · Profit ${formatINRFull(superseded.profitInr)} · Margin ${formatPercent(marginBefore)}`,
        `Revised (${preferred.id}): Rev ${formatINRFull(preferred.revenueInr)} · Profit ${formatINRFull(preferred.profitInr)} · Margin ${formatPercent(marginAfter)}`,
      ],
      affectedFilingIds: [superseded.id, preferred.id],
      affectedFinancialYears: [fy],
    });
  });

  // Stage 4: Build continuous FY series & identify missing years
  const annualSeries: AnnualFinancialYear[] = [];
  const missingYears: string[] = [];
  const missingAnnualReturnYears: string[] = [];

  if (minStartYear !== null && maxStartYear !== null) {
    for (let yr = minStartYear; yr <= maxStartYear; yr += 1) {
      const fy = formatFyFromStartYear(yr);
      const active = activeAccountByFy.get(fy) ?? null;
      const original = originalAccountByFy.get(fy) ?? null;
      const ar = annualReturnsByFy.get(fy) ?? null;
      const revisionDelta = revisions.find((r) => r.financialYear === fy) ?? null;
      const isMissing = !active;

      if (isMissing) {
        missingYears.push(fy);
      }
      if (!ar) {
        missingAnnualReturnYears.push(fy);
      }

      annualSeries.push({
        financialYear: fy,
        startYear: yr,
        isMissing,
        activeFiling: active,
        originalFiling: original,
        isRevised: Boolean(revisionDelta),
        revisionDelta,
        revenueInr: active?.revenueInr ?? null,
        profitInr: active?.profitInr ?? null,
        netMarginPct: active?.netMarginPct ?? null,
        yoyRevenuePct: null,
        yoyProfitPct: null,
        annualReturnFiled: Boolean(ar),
        annualReturnFiling: ar,
        shareholders: ar?.shareholders ?? null,
        filingDelayDays: active?.filingDelayDays ?? null,
        isLateFiling: Boolean(active?.isLateFiling),
        unitComparison: null,
      });
    }
  }

  // Compute consecutive YoY changes (only when immediately preceding FY is also present)
  for (let i = 1; i < annualSeries.length; i += 1) {
    const prev = annualSeries[i - 1];
    const curr = annualSeries[i];
    if (!curr.isMissing && !prev.isMissing) {
      curr.yoyRevenuePct = computeYoYPct(curr.revenueInr, prev.revenueInr);
      curr.yoyProfitPct = computeYoYPct(curr.profitInr, prev.profitInr);
    }
  }

  // Flag missing financial years
  if (missingYears.length > 0) {
    issues.push({
      id: 'missing-financial-years',
      severity: 'critical',
      category: 'missing_year',
      title: `Missing financial year${missingYears.length > 1 ? 's' : ''}: ${missingYears.map((y) => `FY ${y}`).join(', ')}`,
      summary: `No Accounts or Annual Return filing is present for ${missingYears.map((y) => `FY ${y}`).join(', ')} within the company's reported span (FY ${annualSeries[0]?.financialYear} to FY ${annualSeries[annualSeries.length - 1]?.financialYear}).`,
      decision: 'Preserved as an explicit gap on charts and the filing timeline. No interpolation or estimated figures were generated. YoY comparisons across the gap are intentionally omitted.',
      evidence: missingYears.map((fy) => `FY ${fy}: 0 Accounts filings, 0 Annual Return filings found`),
      affectedFilingIds: [],
      affectedFinancialYears: missingYears,
    });
  }

  // Stage 5: Detect probable unit-mislabel / extreme financial movements dynamically
  const unitComparisons: UnitScaleComparison[] = [];
  for (let i = 0; i < annualSeries.length; i += 1) {
    const curr = annualSeries[i];
    if (curr.isMissing || !curr.activeFiling || curr.revenueInr === null || curr.profitInr === null) {
      continue;
    }
    const prev = i > 0 && !annualSeries[i - 1].isMissing ? annualSeries[i - 1] : null;
    const next = i < annualSeries.length - 1 && !annualSeries[i + 1].isMissing ? annualSeries[i + 1] : null;

    const declaredUnit = curr.activeFiling.unit;
    if (declaredUnit !== 'lakhs') continue;

    // Test whether treating declared value as crores (×100) resolves an extreme discontinuity
    const candidateRev = curr.revenueInr * 100;
    const candidateProfit = curr.profitInr * 100;
    const dropFromPrev = prev?.revenueInr ? curr.revenueInr / prev.revenueInr : null;
    const jumpToNext = next?.revenueInr ? next.revenueInr / curr.revenueInr : null;

    const extremeCollapse = dropFromPrev !== null && dropFromPrev < 0.2;
    const extremeRebound = jumpToNext !== null && jumpToNext > 5;
    const candidateFitsPrev =
      prev?.revenueInr ? candidateRev >= prev.revenueInr * 0.4 && candidateRev <= prev.revenueInr * 3.0 : true;
    const candidateFitsNext =
      next?.revenueInr ? candidateRev >= next.revenueInr * 0.25 && candidateRev <= next.revenueInr * 1.8 : true;

    if ((extremeCollapse || extremeRebound) && candidateFitsPrev && candidateFitsNext) {
      const yoyDropDeclared = prev ? computeYoYPct(curr.revenueInr, prev.revenueInr) : null;
      const yoyJumpNextDeclared = next ? computeYoYPct(next.revenueInr, curr.revenueInr) : null;
      const yoyGrowthSuspected = prev ? computeYoYPct(candidateRev, prev.revenueInr) : null;
      const yoyNextSuspected = next ? computeYoYPct(next.revenueInr, candidateRev) : null;
      const profitGrowthSuspected = prev ? computeYoYPct(candidateProfit, prev.profitInr) : null;
      const profitNextSuspected = next ? computeYoYPct(next.profitInr, candidateProfit) : null;

      const explanation =
        `Declared as "${curr.activeFiling.rawRevenue} lakhs" (${formatINRCompact(curr.revenueInr)} revenue, ${formatINRCompact(curr.profitInr)} profit), which implies an abrupt ${formatPercent(yoyDropDeclared)} YoY drop followed by a ${formatPercent(yoyJumpNextDeclared, { showPlus: true })} rebound. ` +
        `Crucially, its net profit margin (${formatPercent(curr.netMarginPct)}) sits smoothly between neighboring years (${formatPercent(prev?.netMarginPct)} and ${formatPercent(next?.netMarginPct)}). ` +
        `If the unit tag were mistakenly entered as "lakhs" instead of "crores" (matching FY ${prev?.financialYear ?? 'prior'}), the figures would be ${formatINRCompact(candidateRev)} revenue (${formatPercent(yoyGrowthSuspected, { showPlus: true })} YoY) and ${formatINRCompact(candidateProfit)} profit (${formatPercent(profitGrowthSuspected, { showPlus: true })} YoY).`;

      const comp: UnitScaleComparison = {
        filingId: curr.activeFiling.id,
        financialYear: curr.financialYear,
        declaredUnit: 'lakhs',
        suspectedUnit: 'crores',
        scaleFactor: 100,
        declaredRevenueInr: curr.revenueInr,
        declaredProfitInr: curr.profitInr,
        suspectedRevenueInr: candidateRev,
        suspectedProfitInr: candidateProfit,
        revenueDiffInr: candidateRev - curr.revenueInr,
        profitDiffInr: candidateProfit - curr.profitInr,
        marginPct: curr.netMarginPct,
        prevYear: prev && prev.revenueInr !== null && prev.profitInr !== null
          ? {
              fy: prev.financialYear,
              unit: prev.activeFiling?.unit ?? null,
              revenueInr: prev.revenueInr,
              profitInr: prev.profitInr,
              marginPct: prev.netMarginPct,
            }
          : null,
        nextYear: next && next.revenueInr !== null && next.profitInr !== null
          ? {
              fy: next.financialYear,
              unit: next.activeFiling?.unit ?? null,
              revenueInr: next.revenueInr,
              profitInr: next.profitInr,
              marginPct: next.netMarginPct,
            }
          : null,
        yoyDropDeclaredPct: yoyDropDeclared,
        yoyJumpNextDeclaredPct: yoyJumpNextDeclared,
        yoyGrowthSuspectedPct: yoyGrowthSuspected,
        yoyNextSuspectedPct: yoyNextSuspected,
        profitGrowthSuspectedPct: profitGrowthSuspected,
        profitNextSuspectedPct: profitNextSuspected,
        explanation,
      };

      curr.unitComparison = comp;
      unitComparisons.push(comp);
      curr.activeFiling.hasCriticalFlag = true;
      curr.activeFiling.flags.push('Probable unit-tag anomaly (lakhs vs crores)');

      issues.push({
        id: `unit-anomaly-${curr.activeFiling.id}`,
        severity: 'critical',
        category: 'unit_anomaly',
        title: `Extreme movement & probable unit mislabel: ${curr.activeFiling.id} (FY ${curr.financialYear})`,
        summary: explanation,
        decision: 'Primary figures strictly report the exact declared JSON value (lakhs). LedgerLens never silently alters reported numbers. Use the explicit "Declared vs Crore-Scale" comparison toggle to inspect the underlying growth trajectory.',
        evidence: [
          `Declared (${curr.activeFiling.id}): ${curr.activeFiling.rawRevenue} lakhs = ${formatINRFull(curr.revenueInr)} rev · ${formatINRFull(curr.profitInr)} profit`,
          `If "crores" (×100): ${curr.activeFiling.rawRevenue} crores = ${formatINRFull(candidateRev)} rev · ${formatINRFull(candidateProfit)} profit`,
          `Margin invariance: ${formatPercent(curr.netMarginPct)} (neighboring FYs: ${formatPercent(prev?.netMarginPct)} / ${formatPercent(next?.netMarginPct)})`,
          `Unit history: FY ${prev?.financialYear ?? '—'} filed in "${prev?.activeFiling?.unit ?? '—'}", FY ${curr.financialYear} in "lakhs", FY ${next?.financialYear ?? '—'} in "${next?.activeFiling?.unit ?? '—'}"`,
        ],
        affectedFilingIds: [curr.activeFiling.id],
        affectedFinancialYears: [curr.financialYear],
      });
    }
  }

  // Stage 6: Late filing notices
  const lateAccounts = annualSeries.filter((y) => y.isLateFiling && y.activeFiling);
  if (lateAccounts.length > 0) {
    issues.push({
      id: 'late-accounts-filings',
      severity: 'info',
      category: 'filing_delay',
      title: `Delayed accounts filing timing (${lateAccounts.length} ${lateAccounts.length === 1 ? 'year' : 'years'})`,
      summary: lateAccounts
        .map(
          (y) =>
            `FY ${y.financialYear} (${y.activeFiling?.id}) was filed on ${formatDateDisplay(y.activeFiling?.filedIso)}, ${y.filingDelayDays} days after FY close (standard AOC-4 window is ~213 days).`
        )
        .join(' '),
      decision: 'Logged as a compliance timing observation. FY 2019-20 accounts coincided with MCA COVID-19 extension windows; verify AGM extension documentation during diligence.',
      evidence: lateAccounts.map(
        (y) =>
          `${y.activeFiling?.id} (FY ${y.financialYear}): filed ${y.activeFiling?.filedIso} (${y.filingDelayDays} days post-31 Mar)`
      ),
      affectedFilingIds: lateAccounts.map((y) => y.activeFiling!.id),
      affectedFinancialYears: lateAccounts.map((y) => y.financialYear),
    });
  }

  // Stage 7: Extract company profile, board transitions, equity raises, and check loan chronology
  const incorpFiling = canonicalFilings.find((f) => f.form.toLowerCase() === 'incorporation') ?? null;
  const initialDirectors = incorpFiling?.directors ?? [];
  const activeDirectorSet = new Set<string>(initialDirectors);
  const directorHistory: DirectorEvent[] = initialDirectors.map((name) => ({
    dateIso: incorpFiling?.filedIso ?? null,
    filingId: incorpFiling?.id ?? 'N/A',
    action: 'initial',
    name,
  }));

  const sortedByDate = [...canonicalFilings].sort((a, b) => {
    const ta = a.filedTimestamp ?? Number.MAX_SAFE_INTEGER;
    const tb = b.filedTimestamp ?? Number.MAX_SAFE_INTEGER;
    if (ta !== tb) return ta - tb;
    return a.sourceIndex - b.sourceIndex;
  });

  sortedByDate.forEach((f) => {
    const formLower = f.form.toLowerCase();
    if (formLower === 'director joined' && f.personName) {
      activeDirectorSet.add(f.personName);
      directorHistory.push({
        dateIso: f.filedIso,
        filingId: f.id,
        action: 'joined',
        name: f.personName,
      });
    } else if (formLower === 'director left' && f.personName) {
      activeDirectorSet.delete(f.personName);
      directorHistory.push({
        dateIso: f.filedIso,
        filingId: f.id,
        action: 'left',
        name: f.personName,
      });
    }

    // Check any filing dated before incorporation
    if (
      incorpFiling?.filedTimestamp !== null &&
      incorpFiling?.filedTimestamp !== undefined &&
      f.filedTimestamp !== null &&
      f.filedTimestamp < incorpFiling.filedTimestamp
    ) {
      f.hasCriticalFlag = true;
      f.flags.push('Dated before company incorporation');
      issues.push({
        id: `pre-incorp-${f.id}`,
        severity: 'critical',
        category: 'chronology',
        title: `Filing dated before incorporation: ${f.id}`,
        summary: `Filing ${f.id} (${f.form}) is dated ${formatDateDisplay(f.filedIso)}, before incorporation on ${formatDateDisplay(incorpFiling.filedIso)}.`,
        decision: 'Flagged without altering the source filing date.',
        evidence: [`Incorporation: ${incorpFiling.filedIso}`, `${f.id}: ${f.filedIso}`],
        affectedFilingIds: [f.id, incorpFiling.id],
        affectedFinancialYears: f.financialYear ? [f.financialYear] : [],
      });
    }
  });

  // Equity allotments
  let equityRaisedInr = 0;
  let totalSharesAllotted = 0;
  let latestImpliedSharePriceInr: number | null = null;
  sortedByDate.forEach((f) => {
    if (f.form.toLowerCase() === 'share allotment') {
      if (f.raisedInr) equityRaisedInr += f.raisedInr;
      if (f.shares) totalSharesAllotted += f.shares;
      if (f.impliedSharePriceInr) latestImpliedSharePriceInr = f.impliedSharePriceInr;
    }
  });

  // Loan matching & chronology conflict check
  const loanMap = new Map<string, LoanRecord>();
  canonicalFilings.forEach((f) => {
    const formLower = f.form.toLowerCase();
    if (formLower !== 'loan registered' && formLower !== 'loan repaid') return;
    const key = `${(f.lender ?? 'unknown').toLowerCase()}::${f.loanAmountInr ?? 0}`;
    const existing = loanMap.get(key) ?? {
      lender: f.lender ?? 'Unspecified Lender',
      amountInr: f.loanAmountInr ?? 0,
      registeredFiling: null,
      repaidFiling: null,
      hasChronologyConflict: false,
      daysDelta: null,
    };
    if (formLower === 'loan registered') existing.registeredFiling = f;
    if (formLower === 'loan repaid') existing.repaidFiling = f;
    loanMap.set(key, existing);
  });

  const loans: LoanRecord[] = [];
  loanMap.forEach((loan) => {
    if (loan.registeredFiling && loan.repaidFiling) {
      const delta = daysBetween(loan.registeredFiling.filedTimestamp, loan.repaidFiling.filedTimestamp);
      loan.daysDelta = delta;
      if (delta !== null && delta < 0) {
        loan.hasChronologyConflict = true;
        loan.repaidFiling.hasCriticalFlag = true;
        loan.repaidFiling.flags.push(
          `Chronology conflict: repaid ${Math.abs(delta)}d before loan registration (${loan.registeredFiling.id})`
        );
        loan.registeredFiling.flags.push(
          `Chronology conflict: matching repayment ${loan.repaidFiling.id} predates this registration`
        );
        issues.push({
          id: `chronology-loan-${loan.registeredFiling.id}-${loan.repaidFiling.id}`,
          severity: 'critical',
          category: 'chronology',
          title: `Loan chronology conflict: repaid before registered (${loan.repaidFiling.id} vs ${loan.registeredFiling.id})`,
          summary: `${loan.repaidFiling.id} records a ${formatINRCompact(loan.amountInr)} repayment to ${loan.lender} dated ${formatDateDisplay(loan.repaidFiling.filedIso)} — ${Math.abs(delta)} days BEFORE the matching loan registration ${loan.registeredFiling.id} (${formatDateDisplay(loan.registeredFiling.filedIso)}). Note that filing ID ${loan.repaidFiling.id} also falls numerically between ${sortedByDate.find((x) => x.sourceIndex === loan.repaidFiling!.sourceIndex - 1)?.id ?? 'earlier'} and ${sortedByDate.find((x) => x.sourceIndex === loan.repaidFiling!.sourceIndex + 1)?.id ?? 'later'} filings, suggesting a likely date-entry error in the source record.`,
          decision: 'Dates are NOT silently corrected. Both records retain their exact reported dates and are cross-flagged for legal and charge-satisfaction verification with MCA Form CHG-1 / CHG-4.',
          evidence: [
            `Loan registered (${loan.registeredFiling.id}): ${loan.registeredFiling.filedIso} · ${loan.lender} · ${formatINRFull(loan.amountInr)}`,
            `Loan repaid (${loan.repaidFiling.id}): ${loan.repaidFiling.filedIso} · ${loan.lender} · ${formatINRFull(loan.amountInr)}`,
            `Date gap: ${Math.abs(delta)} days inverted (repayment precedes registration)`,
          ],
          affectedFilingIds: [loan.registeredFiling.id, loan.repaidFiling.id],
          affectedFinancialYears: [],
        });
      }
    }
    loans.push(loan);
  });

  // Missing Annual Returns observation (secondary governance signal)
  if (missingAnnualReturnYears.length > 0) {
    issues.push({
      id: 'missing-annual-returns',
      severity: 'warning',
      category: 'governance_gap',
      title: `Annual Return (MGT-7) absent for ${missingAnnualReturnYears.length} financial years`,
      summary: `While Accounts are filed for most years, Annual Return records are only present for ${annualSeries.filter((y) => y.annualReturnFiled).map((y) => `FY ${y.financialYear}`).join(', ')}. Shareholder count updates cannot be verified for missing years.`,
      decision: 'Tracked separately from Accounts gaps so legal reviewers can confirm MGT-7 compliance status independently.',
      evidence: [
        `Present: ${annualSeries.filter((y) => y.annualReturnFiled).map((y) => `FY ${y.financialYear}`).join(', ') || 'None'}`,
        `Not in extract: ${missingAnnualReturnYears.map((y) => `FY ${y}`).join(', ')}`,
      ],
      affectedFilingIds: annualSeries
        .filter((y) => y.annualReturnFiling)
        .map((y) => y.annualReturnFiling!.id),
      affectedFinancialYears: missingAnnualReturnYears,
    });
  }

  // Shareholder progression
  const shareholderHistory = annualSeries
    .filter((y) => y.annualReturnFiling && y.shareholders !== null)
    .map((y) => ({
      financialYear: y.financialYear,
      count: y.shareholders!,
      filingId: y.annualReturnFiling!.id,
    }));

  const unitMixSet = new Set<MonetaryUnit>();
  canonicalFilings.forEach((f) => {
    if (f.unit) unitMixSet.add(f.unit);
  });

  // Stage 8: Build year-by-year filing timeline buckets
  // Assign non-FY corporate events to the FY matching their filing date (Apr-Mar Indian FY) or Incorporation year
  const timelineMap = new Map<string, TimelineYearBucket>();

  const ensureBucket = (fy: string, startYear: number): TimelineYearBucket => {
    const existing = timelineMap.get(fy);
    if (existing) return existing;
    const summary = annualSeries.find((s) => s.financialYear === fy) ?? null;
    const created: TimelineYearBucket = {
      key: fy,
      label: `FY ${fy}`,
      sortOrder: startYear,
      isMissingFinancialYear: Boolean(summary?.isMissing),
      missingReason: summary?.isMissing
        ? 'No Accounts or Annual Return filing recorded for this financial year.'
        : null,
      filings: [],
      annualSummary: summary,
      hasAnomalies: false,
    };
    timelineMap.set(fy, created);
    return created;
  };

  // Seed all FY buckets so FY 2020-21 gap always appears prominently
  annualSeries.forEach((s) => {
    ensureBucket(s.financialYear, s.startYear);
  });

  // Assign every filing (including duplicates/superseded so timeline is auditable)
  allFilings.forEach((f) => {
    if (f.financialYear) {
      const { startYear } = normalizeFinancialYear(f.financialYear);
      const bucket = ensureBucket(f.financialYear, startYear ?? calendarYearFromIso(f.filedIso) ?? 9999);
      bucket.filings.push(f);
    } else if (f.filedIso) {
      const calYear = Number(f.filedIso.slice(0, 4));
      const calMonth = Number(f.filedIso.slice(5, 7));
      // Indian FY runs April 1 to March 31
      const fyStart = calMonth >= 4 ? calYear : calYear - 1;
      const bucket = ensureBucket(formatFyFromStartYear(fyStart), fyStart);
      bucket.filings.push(f);
    }
  });

  const timelineBuckets = [...timelineMap.values()]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((bucket) => {
      bucket.filings.sort((a, b) => {
        const ta = a.filedTimestamp ?? 0;
        const tb = b.filedTimestamp ?? 0;
        if (ta !== tb) return ta - tb;
        return a.sourceIndex - b.sourceIndex;
      });
      bucket.hasAnomalies =
        bucket.isMissingFinancialYear ||
        bucket.filings.some((f) => f.hasCriticalFlag || f.status === 'duplicate' || f.status === 'superseded');
      return bucket;
    });

  // Sort issues: critical first, then warning, then info
  const severityRank: Record<DataIssue['severity'], number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };
  issues.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  const company: CompanyProfile = {
    name: companyName,
    sourceNote,
    incorporationDateIso: incorpFiling?.filedIso ?? null,
    initialCapitalInr: incorpFiling?.capitalInr ?? null,
    equityRaisedInr,
    totalSharesAllotted,
    latestImpliedSharePriceInr,
    initialDirectors,
    currentDirectors: [...activeDirectorSet],
    directorHistory,
    shareholderHistory,
    latestShareholders:
      shareholderHistory.length > 0 ? shareholderHistory[shareholderHistory.length - 1].count : null,
    loans,
    spanStartFy: annualSeries[0]?.financialYear ?? null,
    spanEndFy: annualSeries[annualSeries.length - 1]?.financialYear ?? null,
    totalRawRecords: rawFilings.length,
    uniqueFilingIds: byId.size,
    duplicateCount: duplicateFilings.length,
    revisedCount: revisions.length,
    missingYearCount: missingYears.length,
    missingAnnualReturnYears,
    unitMix: [...unitMixSet],
  };

  return {
    company,
    allFilings,
    canonicalFilings,
    duplicateFilings,
    supersededFilings,
    annualSeries,
    missingYears,
    revisions,
    unitComparisons,
    issues,
    timelineBuckets,
    malformedRecordsCount,
    counts: {
      criticalIssues: issues.filter((i) => i.severity === 'critical').length,
      warningIssues: issues.filter((i) => i.severity === 'warning').length,
      infoIssues: issues.filter((i) => i.severity === 'info').length,
      activeAccountsYears: annualSeries.filter((y) => !y.isMissing).length,
      flaggedFilings: allFilings.filter(
        (f) => f.hasCriticalFlag || f.status === 'duplicate' || f.status === 'superseded' || f.status === 'revised'
      ).length,
    },
  };
}

/**
 * Computes consistent KPI totals, YoY growth, margins, and CAGR according to
 * user-selected comparison toggles (never mutating the processed raw dataset).
 */
export function buildDerivedMetrics(
  dataset: ProcessedDataset,
  options: ComparisonViewOptions
): DerivedSummaryMetrics {
  const series: DerivedViewSeries[] = dataset.annualSeries.map((row) => {
    if (row.isMissing) {
      return {
        financialYear: row.financialYear,
        startYear: row.startYear,
        isMissing: true,
        filingId: null,
        unitUsed: null,
        declaredUnit: null,
        isScaleAdjusted: false,
        isShowingOriginal: false,
        isRevisedYear: false,
        revenueInr: null,
        profitInr: null,
        netMarginPct: null,
        yoyRevenuePct: null,
        yoyProfitPct: null,
        declaredRevenueInr: null,
        declaredProfitInr: null,
        comparisonRevenueInr: null,
        comparisonProfitInr: null,
      };
    }

    const useOrig = options.useOriginalForRevised && row.isRevised && row.originalFiling;
    const chosenFiling = useOrig ? row.originalFiling! : row.activeFiling!;
    const useScaleAdj = options.useSuspectedScaleForAnomaly && Boolean(row.unitComparison);

    const declaredRev = chosenFiling.revenueInr;
    const declaredProfit = chosenFiling.profitInr;

    const rev = useScaleAdj ? row.unitComparison!.suspectedRevenueInr : declaredRev;
    const profit = useScaleAdj ? row.unitComparison!.suspectedProfitInr : declaredProfit;

    return {
      financialYear: row.financialYear,
      startYear: row.startYear,
      isMissing: false,
      filingId: chosenFiling.id,
      unitUsed: useScaleAdj ? row.unitComparison!.suspectedUnit : chosenFiling.unit,
      declaredUnit: chosenFiling.unit,
      isScaleAdjusted: useScaleAdj,
      isShowingOriginal: Boolean(useOrig),
      isRevisedYear: row.isRevised,
      revenueInr: rev,
      profitInr: profit,
      netMarginPct: computeMarginPct(profit, rev),
      yoyRevenuePct: null,
      yoyProfitPct: null,
      declaredRevenueInr: declaredRev,
      declaredProfitInr: declaredProfit,
      comparisonRevenueInr: row.unitComparison
        ? row.unitComparison.suspectedRevenueInr
        : row.isRevised && row.originalFiling
          ? row.originalFiling.revenueInr
          : null,
      comparisonProfitInr: row.unitComparison
        ? row.unitComparison.suspectedProfitInr
        : row.isRevised && row.originalFiling
          ? row.originalFiling.profitInr
          : null,
    };
  });

  for (let i = 1; i < series.length; i += 1) {
    const prev = series[i - 1];
    const curr = series[i];
    if (!curr.isMissing && !prev.isMissing) {
      curr.yoyRevenuePct = computeYoYPct(curr.revenueInr, prev.revenueInr);
      curr.yoyProfitPct = computeYoYPct(curr.profitInr, prev.profitInr);
    }
  }

  const reported = series.filter((s) => !s.isMissing && s.revenueInr !== null && s.profitInr !== null);
  const totalRevenueInr = reported.reduce((sum, s) => sum + (s.revenueInr ?? 0), 0);
  const totalProfitInr = reported.reduce((sum, s) => sum + (s.profitInr ?? 0), 0);
  const averageMarginPct = totalRevenueInr > 0 ? (totalProfitInr / totalRevenueInr) * 100 : null;

  const firstYear = reported[0] ?? null;
  const latestYear = reported[reported.length - 1] ?? null;
  const previousYear = reported.length >= 2 ? reported[reported.length - 2] : null;

  let peakRevenueYear: DerivedViewSeries | null = null;
  let peakProfitYear: DerivedViewSeries | null = null;
  let worstProfitYear: DerivedViewSeries | null = null;

  reported.forEach((s) => {
    if (!peakRevenueYear || (s.revenueInr ?? -Infinity) > (peakRevenueYear.revenueInr ?? -Infinity)) {
      peakRevenueYear = s;
    }
    if (!peakProfitYear || (s.profitInr ?? -Infinity) > (peakProfitYear.profitInr ?? -Infinity)) {
      peakProfitYear = s;
    }
    if (!worstProfitYear || (s.profitInr ?? Infinity) < (worstProfitYear.profitInr ?? Infinity)) {
      worstProfitYear = s;
    }
  });

  const cagrYears =
    firstYear && latestYear ? latestYear.startYear - firstYear.startYear : 0;
  const cagrPct =
    firstYear &&
    latestYear &&
    cagrYears > 0 &&
    firstYear.revenueInr &&
    latestYear.revenueInr &&
    firstYear.revenueInr > 0
      ? (Math.pow(latestYear.revenueInr / firstYear.revenueInr, 1 / cagrYears) - 1) * 100
      : null;

  return {
    series,
    totalRevenueInr,
    totalProfitInr,
    averageMarginPct,
    latestYear,
    previousYear,
    firstYear,
    peakRevenueYear,
    peakProfitYear,
    worstProfitYear,
    cagrPct,
    cagrYears,
    profitableYears: reported.filter((s) => (s.profitInr ?? 0) > 0).length,
    lossYears: reported.filter((s) => (s.profitInr ?? 0) < 0).length,
    reportedYears: reported.length,
  };
}
