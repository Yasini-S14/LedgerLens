export type MonetaryUnit = 'rupees' | 'lakhs' | 'crores';

export type FilingFormType =
  | 'Incorporation'
  | 'Accounts'
  | 'Annual return'
  | 'Share allotment'
  | 'Loan registered'
  | 'Loan repaid'
  | 'Director left'
  | 'Director joined'
  | (string & {});

export type FilingCategory =
  | 'financial'
  | 'governance'
  | 'capital'
  | 'debt'
  | 'incorporation'
  | 'other';

export type FilingStatus = 'active' | 'revised' | 'superseded' | 'duplicate';

export type DateFormatDetected = 'ISO' | 'DD/MM/YYYY' | 'DD-MM-YYYY' | 'INVALID' | 'MISSING';

export type IssueSeverity = 'critical' | 'warning' | 'info';

export type IssueCategory =
  | 'unit_anomaly'
  | 'chronology'
  | 'missing_year'
  | 'duplicate'
  | 'revision'
  | 'date_format'
  | 'filing_delay'
  | 'governance_gap'
  | 'invalid_data';

export interface RawFiling {
  id?: unknown;
  form?: unknown;
  filed?: unknown;
  financial_year?: unknown;
  unit?: unknown;
  revenue?: unknown;
  profit?: unknown;
  note?: unknown;
  directors?: unknown;
  capital_inr?: unknown;
  shareholders?: unknown;
  shares?: unknown;
  raised_inr?: unknown;
  lender?: unknown;
  amount_inr?: unknown;
  name?: unknown;
  [key: string]: unknown;
}

export interface RawFilingsPayload {
  note?: unknown;
  company?: unknown;
  filings?: unknown;
}

export interface NormalizedFiling {
  /** Stable unique row key including original index in source JSON */
  rowKey: string;
  sourceIndex: number;
  id: string;
  form: FilingFormType;
  category: FilingCategory;
  status: FilingStatus;
  /** Raw string from source JSON */
  rawFiled: string | null;
  /** Canonical ISO YYYY-MM-DD when parseable */
  filedIso: string | null;
  filedTimestamp: number | null;
  dateFormat: DateFormatDetected;
  dateValid: boolean;
  financialYear: string | null;
  rawUnit: string | null;
  unit: MonetaryUnit | null;
  rawRevenue: number | null;
  rawProfit: number | null;
  /** Normalized INR values (exact integer rupees where possible) */
  revenueInr: number | null;
  profitInr: number | null;
  netMarginPct: number | null;
  /** Non-financial event fields normalized to INR */
  capitalInr: number | null;
  raisedInr: number | null;
  shares: number | null;
  impliedSharePriceInr: number | null;
  shareholders: number | null;
  lender: string | null;
  loanAmountInr: number | null;
  directors: string[];
  personName: string | null;
  note: string | null;
  isRevisedFlag: boolean;
  /** Cross-references for audit trails */
  duplicateOfRowKey: string | null;
  supersededById: string | null;
  supersedesId: string | null;
  /** Anomaly / governance flags attached to this specific row */
  flags: string[];
  hasCriticalFlag: boolean;
  /** Filing timing relative to FY end (March 31) */
  filingDelayDays: number | null;
  isLateFiling: boolean;
  /** Exact source object retained for audit inspection */
  rawSource: Record<string, unknown>;
}

export interface RevisionDelta {
  financialYear: string;
  original: NormalizedFiling;
  revised: NormalizedFiling;
  revenueDeltaInr: number;
  profitDeltaInr: number;
  revenueDeltaPct: number | null;
  profitDeltaPct: number | null;
  marginBeforePct: number | null;
  marginAfterPct: number | null;
  marginDeltaBps: number | null;
  daysBetweenFilings: number | null;
}

export interface UnitScaleComparison {
  filingId: string;
  financialYear: string;
  declaredUnit: MonetaryUnit;
  suspectedUnit: MonetaryUnit;
  scaleFactor: number;
  declaredRevenueInr: number;
  declaredProfitInr: number;
  suspectedRevenueInr: number;
  suspectedProfitInr: number;
  revenueDiffInr: number;
  profitDiffInr: number;
  marginPct: number | null;
  prevYear: {
    fy: string;
    unit: MonetaryUnit | null;
    revenueInr: number;
    profitInr: number;
    marginPct: number | null;
  } | null;
  nextYear: {
    fy: string;
    unit: MonetaryUnit | null;
    revenueInr: number;
    profitInr: number;
    marginPct: number | null;
  } | null;
  yoyDropDeclaredPct: number | null;
  yoyJumpNextDeclaredPct: number | null;
  yoyGrowthSuspectedPct: number | null;
  yoyNextSuspectedPct: number | null;
  profitGrowthSuspectedPct: number | null;
  profitNextSuspectedPct: number | null;
  explanation: string;
}

export interface AnnualFinancialYear {
  financialYear: string;
  startYear: number;
  isMissing: boolean;
  /** Active filing used by default (revised preferred over original) */
  activeFiling: NormalizedFiling | null;
  originalFiling: NormalizedFiling | null;
  isRevised: boolean;
  revisionDelta: RevisionDelta | null;
  revenueInr: number | null;
  profitInr: number | null;
  netMarginPct: number | null;
  yoyRevenuePct: number | null;
  yoyProfitPct: number | null;
  annualReturnFiled: boolean;
  annualReturnFiling: NormalizedFiling | null;
  shareholders: number | null;
  filingDelayDays: number | null;
  isLateFiling: boolean;
  /** Optional unit anomaly hypothesis for analytical comparison */
  unitComparison: UnitScaleComparison | null;
}

export interface DataIssue {
  id: string;
  severity: IssueSeverity;
  category: IssueCategory;
  title: string;
  summary: string;
  decision: string;
  evidence: string[];
  affectedFilingIds: string[];
  affectedFinancialYears: string[];
}

export interface DirectorEvent {
  dateIso: string | null;
  filingId: string;
  action: 'initial' | 'joined' | 'left';
  name: string;
}

export interface LoanRecord {
  lender: string;
  amountInr: number;
  registeredFiling: NormalizedFiling | null;
  repaidFiling: NormalizedFiling | null;
  hasChronologyConflict: boolean;
  daysDelta: number | null;
}

export interface CompanyProfile {
  name: string;
  sourceNote: string | null;
  incorporationDateIso: string | null;
  initialCapitalInr: number | null;
  equityRaisedInr: number;
  totalSharesAllotted: number;
  latestImpliedSharePriceInr: number | null;
  initialDirectors: string[];
  currentDirectors: string[];
  directorHistory: DirectorEvent[];
  shareholderHistory: { financialYear: string; count: number; filingId: string }[];
  latestShareholders: number | null;
  loans: LoanRecord[];
  spanStartFy: string | null;
  spanEndFy: string | null;
  totalRawRecords: number;
  uniqueFilingIds: number;
  duplicateCount: number;
  revisedCount: number;
  missingYearCount: number;
  missingAnnualReturnYears: string[];
  unitMix: MonetaryUnit[];
}

export interface TimelineYearBucket {
  key: string;
  label: string;
  sortOrder: number;
  isMissingFinancialYear: boolean;
  missingReason: string | null;
  filings: NormalizedFiling[];
  annualSummary: AnnualFinancialYear | null;
  hasAnomalies: boolean;
}

export interface ProcessedDataset {
  company: CompanyProfile;
  allFilings: NormalizedFiling[];
  canonicalFilings: NormalizedFiling[];
  duplicateFilings: NormalizedFiling[];
  supersededFilings: NormalizedFiling[];
  annualSeries: AnnualFinancialYear[];
  missingYears: string[];
  revisions: RevisionDelta[];
  unitComparisons: UnitScaleComparison[];
  issues: DataIssue[];
  timelineBuckets: TimelineYearBucket[];
  /** Raw parse warnings even if dataset succeeded */
  malformedRecordsCount: number;
  /** Quick counts for UI badges */
  counts: {
    criticalIssues: number;
    warningIssues: number;
    infoIssues: number;
    activeAccountsYears: number;
    flaggedFilings: number;
  };
}

export interface ComparisonViewOptions {
  /** false = raw declared unit (default, faithful to JSON); true = analytical crore scale comparison */
  useSuspectedScaleForAnomaly: boolean;
  /** false = revised filing preferred (default, standard MCA rule); true = show original superseded filing */
  useOriginalForRevised: boolean;
}

export interface DerivedViewSeries {
  financialYear: string;
  startYear: number;
  isMissing: boolean;
  filingId: string | null;
  unitUsed: MonetaryUnit | null;
  declaredUnit: MonetaryUnit | null;
  isScaleAdjusted: boolean;
  isShowingOriginal: boolean;
  isRevisedYear: boolean;
  revenueInr: number | null;
  profitInr: number | null;
  netMarginPct: number | null;
  yoyRevenuePct: number | null;
  yoyProfitPct: number | null;
  /** For side-by-side comparison charts */
  declaredRevenueInr: number | null;
  declaredProfitInr: number | null;
  comparisonRevenueInr: number | null;
  comparisonProfitInr: number | null;
}

export interface DerivedSummaryMetrics {
  series: DerivedViewSeries[];
  totalRevenueInr: number;
  totalProfitInr: number;
  averageMarginPct: number | null;
  latestYear: DerivedViewSeries | null;
  previousYear: DerivedViewSeries | null;
  firstYear: DerivedViewSeries | null;
  peakRevenueYear: DerivedViewSeries | null;
  peakProfitYear: DerivedViewSeries | null;
  worstProfitYear: DerivedViewSeries | null;
  cagrPct: number | null;
  cagrYears: number;
  profitableYears: number;
  lossYears: number;
  reportedYears: number;
}
