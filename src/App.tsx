import { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useFilingsData } from './hooks/useFilingsData';
import { buildDerivedMetrics } from './lib/dataEngine';
import { buildExecutiveNarrative } from './lib/narrative';
import type { ComparisonViewOptions } from './types/filings';
import { Navbar } from './components/layout/Navbar';
import { CompanyHero } from './components/overview/CompanyHero';
import { KpiGrid } from './components/overview/KpiGrid';
import { FinancialCharts } from './components/charts/FinancialCharts';
import { VersionComparisons } from './components/analysis/VersionComparisons';
import { ExecutiveSummary } from './components/analysis/ExecutiveSummary';
import { FilingTimeline } from './components/timeline/FilingTimeline';
import { DataQualityCenter } from './components/audit/DataQualityCenter';
import { FilingHistoryTable } from './components/filings/FilingHistoryTable';
import { EmptyState, ErrorState, LoadingState } from './components/ui/StateViews';

export function App() {
  const { status, data, errorMessage, errorDetail, reload } = useFilingsData();

  const [viewOptions, setViewOptions] = useState<ComparisonViewOptions>({
    useSuspectedScaleForAnomaly: false,
    useOriginalForRevised: false,
  });

  const derivedMetrics = useMemo(() => {
    if (!data) return null;
    return buildDerivedMetrics(data, viewOptions);
  }, [data, viewOptions]);

  const narrative = useMemo(() => {
    if (!data || !derivedMetrics) return null;
    return buildExecutiveNarrative(data, derivedMetrics, viewOptions);
  }, [data, derivedMetrics, viewOptions]);

  if (status === 'loading') return <LoadingState />;
  if (status === 'error') {
    return (
      <ErrorState
        title={errorMessage ?? 'Unable to Load Data'}
        detail={errorDetail ?? 'Please verify /data/filings.json exists and contains valid JSON.'}
        onRetry={reload}
      />
    );
  }
  if (status === 'empty' || !data || !derivedMetrics || !narrative) {
    return <EmptyState companyName={data?.company.name} onRetry={reload} />;
  }

  return (
    <div className="min-h-screen bg-[#F7F4ED] text-[#111827]">
      <Navbar
        companyName={data.company.name}
        criticalCount={data.counts.criticalIssues}
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <CompanyHero dataset={data} options={viewOptions} />

        <div className="pt-2">
          <KpiGrid
            dataset={data}
            metrics={derivedMetrics}
            options={viewOptions}
          />
        </div>

        <FinancialCharts
          dataset={data}
          metrics={derivedMetrics}
          options={viewOptions}
          onChangeOptions={setViewOptions}
        />

        <VersionComparisons
          dataset={data}
          options={viewOptions}
          onChangeOptions={setViewOptions}
        />

        <ExecutiveSummary narrative={narrative} />

        <FilingTimeline dataset={data} />

        <DataQualityCenter dataset={data} />

        <FilingHistoryTable dataset={data} />
      </main>

      <footer className="border-t border-[#E1D9CA] bg-[#111827] text-[#CBD5E1]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
              <ShieldCheck className="h-4 w-4 text-[#C79A5B]" />
            </div>
            <div>
              <p className="font-editorial text-base font-medium text-white">LedgerLens</p>
              <p className="text-[11px] text-[#94A3B8]">
                Financial intelligence &amp; audit dossier for {data.company.name}
              </p>
            </div>
          </div>

          <div className="text-left text-[11px] leading-relaxed text-[#94A3B8] sm:text-right">
            <p>
              Source: <code className="font-mono text-[#E2E8F0]">/data/filings.json</code> ·{' '}
              {data.company.totalRawRecords} raw records processed locally in your browser.
            </p>
            {data.company.sourceNote && (
              <p className="mt-0.5 text-[#E6C38E]">
                Source note: “{data.company.sourceNote}”
              </p>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
