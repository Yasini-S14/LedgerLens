import { AlertTriangle, FileX2, RefreshCw } from 'lucide-react';

export function LoadingState() {
  return (
    <div className="min-h-screen bg-[#F7F4ED] px-4 py-10 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-7xl animate-pulse space-y-8">
        <div className="flex items-center justify-between border-b border-[#E1D9CA] pb-5">
          <div className="h-7 w-40 rounded bg-[#E1D9CA]" />
          <div className="hidden gap-4 sm:flex">
            <div className="h-4 w-20 rounded bg-[#E1D9CA]" />
            <div className="h-4 w-20 rounded bg-[#E1D9CA]" />
            <div className="h-4 w-20 rounded bg-[#E1D9CA]" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="h-4 w-48 rounded bg-[#E1D9CA]" />
          <div className="h-12 w-3/4 rounded bg-[#E1D9CA]" />
          <div className="h-5 w-1/2 rounded bg-[#E1D9CA]" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-xl border border-[#E1D9CA] bg-white p-5">
              <div className="h-3 w-24 rounded bg-[#F0EBE0]" />
              <div className="mt-4 h-8 w-32 rounded bg-[#E1D9CA]" />
              <div className="mt-3 h-3 w-20 rounded bg-[#F0EBE0]" />
            </div>
          ))}
        </div>

        <div className="h-80 rounded-xl border border-[#E1D9CA] bg-white" />
      </div>
      <p className="mt-6 text-center text-xs font-medium tracking-wide text-[#64748B]">
        Parsing, normalizing INR units &amp; auditing MCA filing records…
      </p>
    </div>
  );
}

interface ErrorStateProps {
  title: string;
  detail: string;
  onRetry: () => void;
}

export function ErrorState({ title, detail, onRetry }: ErrorStateProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F4ED] px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-[#D97757]/35 bg-white p-8 shadow-sm">
        <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAECE7] text-[#D97757]">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="font-editorial text-2xl font-medium text-[#111827]">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#475569]">
          LedgerLens could not process <code className="rounded bg-[#F0EBE0] px-1.5 py-0.5 font-mono text-xs">/data/filings.json</code>.
          No placeholder or fallback figures are displayed.
        </p>
        <div className="mt-4 rounded-lg border border-[#E1D9CA] bg-[#F7F4ED] p-3.5 font-mono text-xs leading-relaxed text-[#111827]">
          {detail}
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#F7F4ED] transition-colors hover:bg-[#1E293B] cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          Retry Loading
        </button>
      </div>
    </div>
  );
}

interface EmptyStateProps {
  companyName?: string;
  onRetry: () => void;
}

export function EmptyState({ companyName, onRetry }: EmptyStateProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F4ED] px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-[#E1D9CA] bg-white p-8 text-center">
        <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0EBE0] text-[#64748B]">
          <FileX2 className="h-6 w-6" />
        </div>
        <h1 className="font-editorial text-2xl font-medium text-[#111827]">No Filing Records Found</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#475569]">
          {companyName ? `${companyName} loaded successfully, ` : 'The JSON file loaded successfully, '}
          but it contains zero MCA filing entries to analyze.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex items-center gap-2 rounded-lg border border-[#CFC4B0] bg-white px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F0EBE0] cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          Reload Data
        </button>
      </div>
    </div>
  );
}
