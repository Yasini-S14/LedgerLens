import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Info, RotateCcw } from 'lucide-react';
import type {
  ComparisonViewOptions,
  DerivedSummaryMetrics,
  ProcessedDataset,
} from '../../types/filings';
import {
  formatINRAxisTick,
  formatINRCompact,
  formatINRFull,
  formatPercent,
} from '../../lib/formatters';
import { SectionHeader } from '../ui/SectionHeader';
import { Badge } from '../ui/Badge';

interface FinancialChartsProps {
  dataset: ProcessedDataset;
  metrics: DerivedSummaryMetrics;
  options: ComparisonViewOptions;
  onChangeOptions: (next: ComparisonViewOptions) => void;
}

interface ChartPoint {
  fy: string;
  shortFy: string;
  isMissing: boolean;
  filingId: string | null;
  revenueInr: number | null;
  profitInr: number | null;
  netMarginPct: number | null;
  yoyRevenuePct: number | null;
  declaredUnit: string | null;
  unitUsed: string | null;
  isScaleAdjusted: boolean;
  isRevisedYear: boolean;
  isShowingOriginal: boolean;
  hasUnitAnomaly: boolean;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
  mode: 'revenue' | 'profit' | 'margin';
}

function EditorialTooltip({ active, payload, mode }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;

  if (pt.isMissing) {
    return (
      <div className="max-w-xs rounded-xl border border-[#D97757]/50 bg-[#111827] px-4 py-3 text-[#F7F4ED] shadow-lg">
        <p className="font-editorial text-sm font-medium text-[#F6B49E]">
          FY {pt.fy} — Missing Filing
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
          No Accounts or Annual Return found in source JSON. Gap intentionally left blank — never estimated.
        </p>
      </div>
    );
  }

  return (
    <div className="min-w-[230px] rounded-xl border border-white/10 bg-[#111827] px-4 py-3.5 text-[#F7F4ED] shadow-xl">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2">
        <div>
          <p className="font-editorial text-base font-medium text-white">FY {pt.fy}</p>
          <p className="font-mono text-[10px] text-[#94A3B8]">
            {pt.filingId} · {pt.isScaleAdjusted ? 'crores (analytical)' : pt.declaredUnit}
          </p>
        </div>
        {pt.isRevisedYear && (
          <span className="rounded bg-[#C79A5B]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#E6C38E]">
            {pt.isShowingOriginal ? 'Original' : 'Revised'}
          </span>
        )}
        {pt.hasUnitAnomaly && (
          <span className="rounded bg-[#D97757]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#F6B49E]">
            {pt.isScaleAdjusted ? 'Cr-scaled' : 'Unit flag'}
          </span>
        )}
      </div>

      <div className="mt-2.5 space-y-1.5 text-xs tabular-nums">
        {(mode === 'revenue' || mode === 'margin') && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#94A3B8]">Revenue</span>
            <span className="font-semibold text-white">
              {formatINRCompact(pt.revenueInr)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#94A3B8]">Net Profit / Loss</span>
          <span
            className={`font-semibold ${
              (pt.profitInr ?? 0) < 0 ? 'text-[#F6B49E]' : 'text-[#5ED4BD]'
            }`}
          >
            {formatINRCompact(pt.profitInr)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#94A3B8]">Net Margin</span>
          <span className="font-medium text-[#E2E8F0]">
            {formatPercent(pt.netMarginPct, { decimals: 2 })}
          </span>
        </div>
        {pt.yoyRevenuePct !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#94A3B8]">Revenue YoY</span>
            <span
              className={`font-medium ${
                pt.yoyRevenuePct >= 0 ? 'text-[#5ED4BD]' : 'text-[#F6B49E]'
              }`}
            >
              {Math.abs(pt.yoyRevenuePct) > 999
                ? `${pt.yoyRevenuePct > 0 ? '+' : ''}${Math.round(pt.yoyRevenuePct).toLocaleString('en-IN')}%`
                : formatPercent(pt.yoyRevenuePct, { showPlus: true })}
            </span>
          </div>
        )}
      </div>

      <p className="mt-2.5 border-t border-white/10 pt-2 font-mono text-[10px] text-[#94A3B8] tabular-nums">
        Exact INR: {formatINRFull(mode === 'profit' ? pt.profitInr : pt.revenueInr)}
      </p>
    </div>
  );
}

export function FinancialCharts({
  dataset,
  metrics,
  options,
  onChangeOptions,
}: FinancialChartsProps) {
  const [unitAxis, setUnitAxis] = useState<'crores' | 'lakhs'>('crores');

  const chartData = useMemo<ChartPoint[]>(() => {
    return metrics.series.map((s) => {
      const annualMeta = dataset.annualSeries.find((a) => a.financialYear === s.financialYear);
      return {
        fy: s.financialYear,
        shortFy: `'${s.financialYear.slice(2)}`,
        isMissing: s.isMissing,
        filingId: s.filingId,
        revenueInr: s.revenueInr,
        profitInr: s.profitInr,
        netMarginPct: s.netMarginPct !== null ? Number(s.netMarginPct.toFixed(2)) : null,
        yoyRevenuePct: s.yoyRevenuePct,
        declaredUnit: s.declaredUnit,
        unitUsed: s.unitUsed,
        isScaleAdjusted: s.isScaleAdjusted,
        isRevisedYear: s.isRevisedYear,
        isShowingOriginal: s.isShowingOriginal,
        hasUnitAnomaly: Boolean(annualMeta?.unitComparison),
      };
    });
  }, [dataset.annualSeries, metrics.series]);

  const missingShortFys = chartData.filter((d) => d.isMissing).map((d) => d.shortFy);
  const hasAnyAnomaly = dataset.unitComparisons.length > 0;
  const hasAnyRevision = dataset.revisions.length > 0;
  const isModifiedView = options.useSuspectedScaleForAnomaly || options.useOriginalForRevised;

  return (
    <section id="performance" className="pt-12 sm:pt-16">
      <SectionHeader
        eyebrow="Annual Performance"
        title="Revenue, Profitability & Margin Trajectory"
        description="Every bar and data point is normalized to exact Indian Rupees (INR) before rendering. Missing financial years remain visibly blank without interpolation."
        rightSlot={
          <div className="inline-flex items-center rounded-lg border border-[#E1D9CA] bg-white p-1">
            <button
              type="button"
              onClick={() => setUnitAxis('crores')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                unitAxis === 'crores'
                  ? 'bg-[#111827] text-[#F7F4ED]'
                  : 'text-[#475569] hover:text-[#111827]'
              }`}
            >
              Axis: Crores
            </button>
            <button
              type="button"
              onClick={() => setUnitAxis('lakhs')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                unitAxis === 'lakhs'
                  ? 'bg-[#111827] text-[#F7F4ED]'
                  : 'text-[#475569] hover:text-[#111827]'
              }`}
            >
              Axis: Lakhs
            </button>
          </div>
        }
      />

      {/* Interactive comparison controls */}
      {(hasAnyAnomaly || hasAnyRevision) && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-[#E1D9CA] bg-[#EFEAE0]/60 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            {hasAnyAnomaly && (
              <label className="inline-flex items-center gap-2.5 rounded-lg border border-[#CFC4B0] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] cursor-pointer hover:border-[#D97757]/60 transition-colors">
                <input
                  type="checkbox"
                  checked={options.useSuspectedScaleForAnomaly}
                  onChange={(e) =>
                    onChangeOptions({
                      ...options,
                      useSuspectedScaleForAnomaly: e.target.checked,
                    })
                  }
                  className="h-3.5 w-3.5 accent-[#D97757]"
                />
                <span>
                  Compare <span className="font-mono font-semibold">S1239</span> (FY 2023-24) at{' '}
                  <strong className="text-[#A9492B]">crore scale</strong>
                </span>
              </label>
            )}

            {hasAnyRevision && (
              <label className="inline-flex items-center gap-2.5 rounded-lg border border-[#CFC4B0] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] cursor-pointer hover:border-[#C79A5B] transition-colors">
                <input
                  type="checkbox"
                  checked={options.useOriginalForRevised}
                  onChange={(e) =>
                    onChangeOptions({
                      ...options,
                      useOriginalForRevised: e.target.checked,
                    })
                  }
                  className="h-3.5 w-3.5 accent-[#C79A5B]"
                />
                <span>
                  Show original <span className="font-mono font-semibold">S1166</span> instead of
                  revised <span className="font-mono font-semibold">S1171</span>
                </span>
              </label>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#475569]">
            {isModifiedView ? (
              <button
                type="button"
                onClick={() =>
                  onChangeOptions({
                    useSuspectedScaleForAnomaly: false,
                    useOriginalForRevised: false,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CFC4B0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F7F4ED] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset to Default MCA Basis
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-[#1E8A76]" />
                Default basis: revised accounts preferred, raw units unaltered
              </span>
            )}
          </div>
        </div>
      )}

      {/* Charts grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Revenue & Net Margin Composed Chart */}
        <div className="rounded-xl border border-[#E1D9CA] bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-editorial text-xl font-medium text-[#111827]">
                Annual Revenue &amp; Net Margin
              </h3>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Normalized INR bars · Net margin % line breaks across missing FYs
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {options.useSuspectedScaleForAnomaly && (
                <Badge tone="brass">Analytical Cr-scale active</Badge>
              )}
              {missingShortFys.length > 0 && (
                <Badge tone="coral">Gap: FY {dataset.missingYears.join(', ')}</Badge>
              )}
            </div>
          </div>

          <div className="h-[310px] w-full sm:h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 14, right: 8, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFEAE0" />
                <XAxis
                  dataKey="shortFy"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#E1D9CA' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tickFormatter={(v: number) => formatINRAxisTick(v, unitAxis)}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickFormatter={(v: number) => `${v}%`}
                  tick={{ fill: '#C79A5B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  domain={['auto', 'auto']}
                />
                <Tooltip content={<EditorialTooltip mode="revenue" />} cursor={{ fill: '#F7F4ED', opacity: 0.7 }} />
                {missingShortFys.map((sfy) => (
                  <ReferenceArea
                    key={sfy}
                    yAxisId="left"
                    x1={sfy}
                    x2={sfy}
                    fill="#D97757"
                    fillOpacity={0.09}
                    stroke="#D97757"
                    strokeDasharray="3 3"
                    strokeOpacity={0.45}
                    label={{
                      value: 'Gap',
                      position: 'insideTop',
                      fill: '#A9492B',
                      fontSize: 10,
                      fontWeight: 600,
                      offset: 8,
                    }}
                  />
                ))}
                <Bar
                  yAxisId="left"
                  dataKey="revenueInr"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={44}
                  animationDuration={300}
                >
                  {chartData.map((entry) => {
                    let fill = '#111827';
                    if (entry.hasUnitAnomaly) {
                      fill = entry.isScaleAdjusted ? '#C79A5B' : '#D97757';
                    } else if (entry.isRevisedYear) {
                      fill = '#1E8A76';
                    }
                    return <Cell key={entry.fy} fill={fill} />;
                  })}
                </Bar>
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="netMarginPct"
                  stroke="#C79A5B"
                  strokeWidth={2.25}
                  connectNulls={false}
                  animationDuration={300}
                  dot={{ r: 4, fill: '#FFFFFF', stroke: '#C79A5B', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#C79A5B', stroke: '#111827', strokeWidth: 1.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#F0EBE0] pt-3 text-[11px] text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#111827]" /> Active accounts
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#1E8A76]" /> Revised FY (2021-22)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`h-2.5 w-2.5 rounded-sm ${
                  options.useSuspectedScaleForAnomaly ? 'bg-[#C79A5B]' : 'bg-[#D97757]'
                }`}
              />
              {options.useSuspectedScaleForAnomaly ? 'Cr-scale comparison (S1239)' : 'Unit-tag flag (S1239)'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-[#C79A5B]" /> Net margin %
            </span>
          </div>
        </div>

        {/* Annual Profit / Loss Bar Chart */}
        <div className="rounded-xl border border-[#E1D9CA] bg-white p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4">
            <h3 className="font-editorial text-xl font-medium text-[#111827]">
              Annual Profit &amp; Loss
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Emerald marks net profit years; coral marks net losses
            </p>
          </div>

          <div className="h-[310px] w-full sm:h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 14, right: 8, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFEAE0" />
                <XAxis
                  dataKey="shortFy"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#E1D9CA' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) =>
                    formatINRAxisTick(
                      v,
                      unitAxis === 'crores' && Math.max(...chartData.map((d) => Math.abs(d.profitInr ?? 0))) < 15_000_000
                        ? 'lakhs'
                        : unitAxis
                    )
                  }
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <ReferenceLine y={0} stroke="#111827" strokeOpacity={0.35} />
                <Tooltip content={<EditorialTooltip mode="profit" />} cursor={{ fill: '#F7F4ED', opacity: 0.7 }} />
                {missingShortFys.map((sfy) => (
                  <ReferenceArea
                    key={sfy}
                    x1={sfy}
                    x2={sfy}
                    fill="#D97757"
                    fillOpacity={0.09}
                    stroke="#D97757"
                    strokeDasharray="3 3"
                    strokeOpacity={0.45}
                    label={{
                      value: 'Gap',
                      position: 'insideTop',
                      fill: '#A9492B',
                      fontSize: 10,
                      fontWeight: 600,
                      offset: 8,
                    }}
                  />
                ))}
                <Bar
                  dataKey="profitInr"
                  radius={[4, 4, 4, 4]}
                  maxBarSize={36}
                  animationDuration={300}
                >
                  {chartData.map((entry) => {
                    let fill = (entry.profitInr ?? 0) < 0 ? '#D97757' : '#1E8A76';
                    if (entry.hasUnitAnomaly && entry.isScaleAdjusted) fill = '#C79A5B';
                    return <Cell key={entry.fy} fill={fill} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-[#F0EBE0] pt-3 text-[11px] leading-relaxed text-[#475569]">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97757]" />
            <span>
              Losses occurred in{' '}
              {metrics.series
                .filter((s) => (s.profitInr ?? 0) < 0)
                .map((s) => `FY ${s.financialYear}`)
                .join(' & ') || 'no reported years'}
              . FY 2020-21 has no filed Accounts.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
