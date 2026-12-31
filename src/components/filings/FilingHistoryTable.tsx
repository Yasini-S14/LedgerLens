import { Fragment, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  ChevronDown,
  ChevronUp,
  FileSearch,
  Search,
  X,
} from 'lucide-react';
import type { FilingCategory, FilingStatus, NormalizedFiling, ProcessedDataset } from '../../types/filings';
import {
  capitalizeUnit,
  formatDateDisplay,
  formatINRCompact,
  formatINRFull,
  formatNumberIN,
  formatPercent,
  formatRawDeclaredValue,
} from '../../lib/formatters';
import { SectionHeader } from '../ui/SectionHeader';
import { Badge } from '../ui/Badge';

interface FilingHistoryTableProps {
  dataset: ProcessedDataset;
}

type SortField = 'filed' | 'id' | 'fy' | 'revenue';

function statusBadge(status: FilingStatus) {
  if (status === 'revised') return <Badge tone="emerald">Revised</Badge>;
  if (status === 'superseded') return <Badge tone="brass">Superseded</Badge>;
  if (status === 'duplicate') return <Badge tone="brass">Duplicate</Badge>;
  return <Badge tone="neutral">Active</Badge>;
}

function getKeyAmountText(f: NormalizedFiling): string {
  if (f.form.toLowerCase() === 'accounts') {
    return `${formatINRCompact(f.revenueInr)} rev`;
  }
  if (f.capitalInr) return `${formatINRCompact(f.capitalInr)} cap`;
  if (f.raisedInr) return `${formatINRCompact(f.raisedInr)} raised`;
  if (f.loanAmountInr) return `${formatINRCompact(f.loanAmountInr)} loan`;
  if (f.shareholders !== null) return `${f.shareholders} shareholders`;
  if (f.personName) return f.personName;
  return '—';
}

export function FilingHistoryTable({ dataset }: FilingHistoryTableProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FilingCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | FilingStatus | 'flagged'>('all');
  const [fyFilter, setFyFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('filed');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const uniqueFys = useMemo(() => {
    const set = new Set<string>();
    dataset.allFilings.forEach((f) => {
      if (f.financialYear) set.add(f.financialYear);
    });
    return [...set].sort().reverse();
  }, [dataset.allFilings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dataset.allFilings
      .filter((f) => {
        if (categoryFilter !== 'all' && f.category !== categoryFilter) return false;
        if (statusFilter === 'flagged') {
          if (!f.hasCriticalFlag && f.status !== 'duplicate' && f.status !== 'superseded' && f.status !== 'revised') {
            return false;
          }
        } else if (statusFilter !== 'all' && f.status !== statusFilter) {
          return false;
        }
        if (fyFilter === '__none__' && f.financialYear !== null) return false;
        if (fyFilter !== 'all' && fyFilter !== '__none__' && f.financialYear !== fyFilter) return false;

        if (!q) return true;
        const haystack = [
          f.id,
          f.form,
          f.financialYear ?? '',
          f.rawFiled ?? '',
          f.filedIso ?? '',
          f.lender ?? '',
          f.personName ?? '',
          f.directors.join(' '),
          f.note ?? '',
          f.rawUnit ?? '',
          f.flags.join(' '),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'filed') {
          cmp = (a.filedTimestamp ?? 0) - (b.filedTimestamp ?? 0);
        } else if (sortField === 'id') {
          cmp = a.id.localeCompare(b.id);
        } else if (sortField === 'fy') {
          cmp = (a.financialYear ?? '').localeCompare(b.financialYear ?? '');
        } else if (sortField === 'revenue') {
          cmp = (a.revenueInr ?? -Infinity) - (b.revenueInr ?? -Infinity);
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [dataset.allFilings, query, categoryFilter, statusFilter, fyFilter, sortField, sortDir]);

  const hasFilters = query || categoryFilter !== 'all' || statusFilter !== 'all' || fyFilter !== 'all';

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'id' ? 'asc' : 'desc');
    }
  };

  const resetFilters = () => {
    setQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setFyFilter('all');
  };

  return (
    <section id="filings" className="pt-12 pb-16 sm:pt-16">
      <SectionHeader
        eyebrow="Complete Audit Register"
        title="Filing History & Raw-to-INR Inspector"
        description={`Includes all ${dataset.allFilings.length} raw source records — active, revised, superseded originals, and deduplicated rows. Click any record to inspect its raw JSON payload alongside normalized values.`}
      />

      {/* Search & Filter Toolbar */}
      <div className="mb-5 rounded-xl border border-[#E1D9CA] bg-white p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, form, director, lender…"
              className="w-full rounded-lg border border-[#CFC4B0] bg-[#FAF7F1] py-2 pr-9 pl-9 text-sm text-[#111827] placeholder:text-[#94A3B8] focus:border-[#1E8A76] focus:bg-white"
              aria-label="Search filings"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B] hover:text-[#111827] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="md:col-span-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | FilingCategory)}
              className="w-full rounded-lg border border-[#CFC4B0] bg-[#FAF7F1] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#1E8A76] focus:bg-white"
              aria-label="Filter by category"
            >
              <option value="all">All Categories</option>
              <option value="financial">Accounts / Financial</option>
              <option value="governance">Governance &amp; Board</option>
              <option value="capital">Share Capital</option>
              <option value="debt">Loans &amp; Charges</option>
              <option value="incorporation">Incorporation</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | FilingStatus | 'flagged')}
              className="w-full rounded-lg border border-[#CFC4B0] bg-[#FAF7F1] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#1E8A76] focus:bg-white"
              aria-label="Filter by status"
            >
              <option value="all">All Statuses</option>
              <option value="flagged">Flagged / Revised / Dup</option>
              <option value="active">Active Only</option>
              <option value="revised">Revised Only</option>
              <option value="superseded">Superseded Originals</option>
              <option value="duplicate">Duplicates Only</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={fyFilter}
              onChange={(e) => setFyFilter(e.target.value)}
              className="w-full rounded-lg border border-[#CFC4B0] bg-[#FAF7F1] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#1E8A76] focus:bg-white"
              aria-label="Filter by financial year"
            >
              <option value="all">All Years</option>
              {uniqueFys.map((fy) => (
                <option key={fy} value={fy}>
                  FY {fy}
                </option>
              ))}
              <option value="__none__">Event-based (No FY)</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>
            Showing <strong className="font-semibold text-[#111827]">{filtered.length}</strong> of{' '}
            {dataset.allFilings.length} records
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-[#1E8A76] hover:underline cursor-pointer"
            >
              Clear all filters
            </button>
          )}
        </div>
      </div>

      {/* Empty filter result */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E1D9CA] bg-white p-10 text-center">
          <FileSearch className="mx-auto h-8 w-8 text-[#94A3B8]" />
          <p className="mt-2 font-editorial text-lg font-medium text-[#111827]">
            No matching filings found
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Try clearing your search query or adjusting the category/status filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-lg border border-[#CFC4B0] px-3.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F0EBE0] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-[#E1D9CA] bg-white md:block">
            <div className="overflow-x-auto ledger-scroll">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E1D9CA] bg-[#FAF7F1] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleSort('id')}
                        className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                      >
                        ID <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Form</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleSort('filed')}
                        className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                      >
                        Filed Date <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleSort('fy')}
                        className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                      >
                        FY <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('revenue')}
                        className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                      >
                        Normalized Figures <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Status &amp; Flags</th>
                    <th className="px-4 py-3 text-right">Audit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EBE0]">
                  {filtered.map((f) => {
                    const isExpanded = expandedRow === f.rowKey;
                    return (
                      <Fragment key={f.rowKey}>
                        <tr
                          onClick={() => setExpandedRow(isExpanded ? null : f.rowKey)}
                          className={`transition-colors cursor-pointer ${
                            isExpanded ? 'bg-[#FAF7F1]' : 'hover:bg-[#FAF7F1]/70'
                          } ${f.status === 'duplicate' ? 'opacity-80' : ''}`}
                        >
                          <td className="px-4 py-3.5 font-mono font-semibold text-[#111827]">
                            {f.id}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-medium text-[#111827]">{f.form}</span>
                            {f.rawUnit && (
                              <span className="ml-1.5 text-[10px] text-[#64748B]">
                                ({f.rawUnit})
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 tabular-nums text-[#334155]">
                            <div>{formatDateDisplay(f.filedIso)}</div>
                            {f.dateFormat !== 'ISO' && f.dateValid && (
                              <div className="font-mono text-[10px] text-[#8B6528]">
                                Raw: {f.rawFiled}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-[#334155] tabular-nums">
                            {f.financialYear ? `FY ${f.financialYear}` : 'Event'}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            {f.form.toLowerCase() === 'accounts' ? (
                              <div>
                                <span className="font-semibold text-[#111827]">
                                  {formatINRCompact(f.revenueInr)}
                                </span>
                                <div
                                  className={`text-[11px] ${
                                    (f.profitInr ?? 0) < 0 ? 'text-[#D97757]' : 'text-[#1E8A76]'
                                  }`}
                                >
                                  P: {formatINRCompact(f.profitInr)} ({formatPercent(f.netMarginPct)})
                                </div>
                              </div>
                            ) : (
                              <span className="text-[#334155]">{getKeyAmountText(f)}</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {statusBadge(f.status)}
                              {f.hasCriticalFlag && <Badge tone="coral">Flagged</Badge>}
                              {f.isLateFiling && <Badge tone="brass">Late</Badge>}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right text-[#64748B]">
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#111827]">
                              {isExpanded ? (
                                <>
                                  Hide <ChevronUp className="h-3.5 w-3.5" />
                                </>
                              ) : (
                                <>
                                  Inspect <ChevronDown className="h-3.5 w-3.5" />
                                </>
                              )}
                            </span>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-[#FAF7F1]">
                            <td colSpan={7} className="px-5 py-4">
                              <ExpandedAuditPanel filing={f} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {filtered.map((f) => {
              const isExpanded = expandedRow === f.rowKey;
              return (
                <article
                  key={f.rowKey}
                  className="overflow-hidden rounded-xl border border-[#E1D9CA] bg-white"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedRow(isExpanded ? null : f.rowKey)}
                    className="w-full p-4 text-left cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-[#111827]">
                            {f.id}
                          </span>
                          <span className="text-sm font-semibold text-[#111827]">{f.form}</span>
                        </div>
                        <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                          {formatDateDisplay(f.filedIso)} ·{' '}
                          {f.financialYear ? `FY ${f.financialYear}` : 'Event-based'}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {statusBadge(f.status)}
                        {f.hasCriticalFlag && <Badge tone="coral">Flagged</Badge>}
                        {f.isLateFiling && <Badge tone="brass">Late</Badge>}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EBE0] pt-2.5 text-xs tabular-nums">
                      <div>
                        <span className="font-medium text-[#111827]">{getKeyAmountText(f)}</span>
                        {f.form.toLowerCase() === 'accounts' && (
                          <span
                            className={`ml-2 text-[11px] font-medium ${
                              (f.profitInr ?? 0) < 0 ? 'text-[#D97757]' : 'text-[#1E8A76]'
                            }`}
                          >
                            P: {formatINRCompact(f.profitInr)} ({formatPercent(f.netMarginPct)})
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[#1E8A76] font-medium">
                        {isExpanded ? 'Hide Audit' : 'Inspect Audit'}
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </span>
                    </div>
                  </button>
                  {isExpanded && (
                    <div className="border-t border-[#E1D9CA] bg-[#FAF7F1] p-4">
                      <ExpandedAuditPanel filing={f} />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function ExpandedAuditPanel({ filing }: { filing: NormalizedFiling }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="rounded-lg border border-[#E1D9CA] bg-white p-4">
        <p className="text-[11px] font-semibold tracking-wider text-[#1E8A76] uppercase">
          Normalized Interpretation
        </p>
        <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-xs tabular-nums">
          <div>
            <dt className="text-[#64748B]">Canonical Date</dt>
            <dd className="font-mono font-medium text-[#111827]">
              {filing.filedIso ?? 'Invalid'} ({filing.dateFormat})
            </dd>
          </div>
          <div>
            <dt className="text-[#64748B]">Source Row #</dt>
            <dd className="font-mono font-medium text-[#111827]">#{filing.sourceIndex + 1}</dd>
          </div>
          {filing.form.toLowerCase() === 'accounts' && (
            <>
              <div>
                <dt className="text-[#64748B]">Declared Unit</dt>
                <dd className="font-medium text-[#111827]">{capitalizeUnit(filing.unit)}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Raw Declared Values</dt>
                <dd className="font-mono text-[#111827]">
                  {formatRawDeclaredValue(filing.rawRevenue, filing.unit)} /{' '}
                  {formatRawDeclaredValue(filing.rawProfit, filing.unit)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Revenue (Exact INR)</dt>
                <dd className="font-mono font-semibold text-[#111827]">
                  {formatINRFull(filing.revenueInr)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Profit (Exact INR)</dt>
                <dd className="font-mono font-semibold text-[#111827]">
                  {formatINRFull(filing.profitInr)}
                </dd>
              </div>
            </>
          )}
          {filing.shares !== null && (
            <div>
              <dt className="text-[#64748B]">Shares Allotted</dt>
              <dd className="font-mono text-[#111827]">{formatNumberIN(filing.shares)}</dd>
            </div>
          )}
          {filing.lender && (
            <div>
              <dt className="text-[#64748B]">Lender</dt>
              <dd className="font-medium text-[#111827]">{filing.lender}</dd>
            </div>
          )}
        </dl>

        {filing.flags.length > 0 && (
          <div className="mt-3 border-t border-[#F0EBE0] pt-2.5">
            <p className="text-[11px] font-semibold text-[#A9492B]">Audit Flags:</p>
            <ul className="mt-1 space-y-0.5 text-[11px] text-[#7C2D12]">
              {filing.flags.map((fl, i) => (
                <li key={i}>• {fl}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-[#E1D9CA] bg-[#111827] p-4 text-[#E2E8F0]">
        <p className="text-[11px] font-semibold tracking-wider text-[#C79A5B] uppercase">
          Original JSON Record (/data/filings.json)
        </p>
        <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed text-[#CBD5E1] ledger-scroll">
          {JSON.stringify(filing.rawSource, null, 2)}
        </pre>
      </div>
    </div>
  );
}
