import type { MonetaryUnit } from '../types/filings';

const inrIntegerFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats an exact INR integer using Indian digit grouping (e.g., ₹11,24,60,000 or −₹22,60,000).
 */
export function formatINRFull(value: number | null | undefined, showPlus = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const rounded = Math.round(value);
  const absFormatted = inrIntegerFormatter.format(Math.abs(rounded));
  if (rounded < 0) return `−₹${absFormatted}`;
  if (rounded > 0 && showPlus) return `+₹${absFormatted}`;
  return `₹${absFormatted}`;
}

/**
 * Formats an INR amount concisely in Indian scale (Cr / L / ₹) for executive KPIs and charts.
 */
export function formatINRCompact(
  value: number | null | undefined,
  options: { showPlus?: boolean; decimals?: number; preferUnit?: 'auto' | 'lakhs' | 'crores' } = {}
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const { showPlus = false, decimals = 2, preferUnit = 'auto' } = options;
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : value > 0 && showPlus ? '+' : '';

  if (preferUnit === 'crores' || (preferUnit === 'auto' && abs >= 10_000_000)) {
    const cr = abs / 10_000_000;
    return `${sign}₹${cr.toFixed(decimals)} Cr`;
  }
  if (preferUnit === 'lakhs' || (preferUnit === 'auto' && abs >= 100_000)) {
    const l = abs / 100_000;
    return `${sign}₹${l.toFixed(decimals)} L`;
  }
  return `${sign}₹${inrIntegerFormatter.format(Math.round(abs))}`;
}

/**
 * Formats chart Y-axis ticks cleanly in Crores or Lakhs.
 */
export function formatINRAxisTick(value: number, scale: 'crores' | 'lakhs'): string {
  if (value === 0) return '₹0';
  const sign = value < 0 ? '−' : '';
  const abs = Math.abs(value);
  if (scale === 'crores') {
    const cr = abs / 10_000_000;
    return `${sign}₹${Number.isInteger(cr) ? cr : cr.toFixed(1)} Cr`;
  }
  const l = abs / 100_000;
  return `${sign}₹${Number.isInteger(l) ? l : l.toFixed(0)} L`;
}

/**
 * Formats the exact original figure as written in the MCA filing JSON with unit suffix.
 */
export function formatRawDeclaredValue(value: number | null, unit: MonetaryUnit | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  if (unit === 'rupees') return `₹${inrIntegerFormatter.format(value)}`;
  if (unit === 'lakhs') return `${value} lakhs`;
  if (unit === 'crores') return `${value} crores`;
  return `${inrDecimalFormatter.format(value)}`;
}

export function formatPercent(
  value: number | null | undefined,
  options: { decimals?: number; showPlus?: boolean } = {}
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const { decimals = 1, showPlus = false } = options;
  const sign = value < 0 ? '−' : value > 0 && showPlus ? '+' : '';
  const abs = Math.abs(value);
  const formatted =
    abs >= 1000
      ? abs.toLocaleString('en-IN', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : abs.toFixed(decimals);
  return `${sign}${formatted}%`;
}

export function formatBps(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '−' : rounded > 0 ? '+' : '';
  return `${sign}${Math.abs(rounded)} bps`;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Formats a normalized ISO date (YYYY-MM-DD) for editorial display (e.g., 29 Oct 2019).
 */
export function formatDateDisplay(iso: string | null | undefined): string {
  if (!iso) return 'Unknown date';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11) return iso;
  return `${day} ${MONTH_NAMES[monthIdx]} ${year}`;
}

export function formatNumberIN(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return inrIntegerFormatter.format(value);
}

export function capitalizeUnit(unit: MonetaryUnit | null): string {
  if (!unit) return 'Unspecified';
  return unit.charAt(0).toUpperCase() + unit.slice(1);
}
