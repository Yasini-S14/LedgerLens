import { useState } from 'react';
import { Menu, Printer, ShieldCheck, X } from 'lucide-react';

interface NavbarProps {
  companyName: string;
  criticalCount: number;
}

const NAV_ITEMS = [
  { href: '#overview', label: 'Overview' },
  { href: '#performance', label: 'Performance' },
  { href: '#comparisons', label: 'Comparisons' },
  { href: '#summary', label: 'Analysis' },
  { href: '#timeline', label: 'Timeline' },
  { href: '#audit', label: 'Data Quality' },
  { href: '#filings', label: 'Filings' },
];

export function Navbar({ companyName, criticalCount }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E1D9CA] bg-[#F7F4ED]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <a href="#overview" className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#111827] text-[#F7F4ED]">
            <ShieldCheck className="h-4.5 w-4.5 text-[#C79A5B]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="font-editorial text-xl font-semibold tracking-tight text-[#111827]">
                LedgerLens
              </span>
              <span className="hidden text-[10px] font-semibold tracking-[0.14em] text-[#C79A5B] uppercase sm:inline">
                FileSure Dossier
              </span>
            </div>
            <p className="truncate text-[11px] text-[#64748B] max-w-[235px] sm:max-w-[280px]">
              {companyName}
            </p>
          </div>
        </a>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="relative rounded-md px-3 py-1.5 text-[13px] font-medium text-[#334155] transition-colors hover:bg-[#EFEAE0] hover:text-[#111827]"
            >
              {item.label}
              {item.href === '#audit' && criticalCount > 0 && (
                <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D97757] px-1 text-[10px] font-semibold text-white">
                  {criticalCount}
                </span>
              )}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="hidden items-center gap-1.5 rounded-lg border border-[#CFC4B0] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F0EBE0] sm:inline-flex cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-[#475569]" />
            Print Dossier
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E1D9CA] bg-white text-[#111827] lg:hidden cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          className="border-t border-[#E1D9CA] bg-[#F7F4ED] px-4 py-3 lg:hidden"
          aria-label="Mobile navigation"
        >
          <div className="grid grid-cols-2 gap-1.5">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-[#334155] hover:bg-[#EFEAE0] hover:text-[#111827]"
              >
                <span>{item.label}</span>
                {item.href === '#audit' && criticalCount > 0 && (
                  <span className="rounded-full bg-[#D97757] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {criticalCount}
                  </span>
                )}
              </a>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              window.print();
            }}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#CFC4B0] bg-white px-3 py-2 text-xs font-medium text-[#111827] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Dossier
          </button>
        </nav>
      )}
    </header>
  );
}
