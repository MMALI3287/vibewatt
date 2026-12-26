const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-US");

// A priced cost under a cent is not $0.00: that reads as free or unpriced (A-079).
export const fmtUsd = (v: number) => (v > 0 && v < 0.01 ? "<$0.01" : usd.format(v));
export const fmtCompact = (v: number) => compact.format(v);
export const fmtInt = (v: number) => whole.format(v);
export const fmtPct = (v: number) => `${Math.round(v * 100)}%`;

/**
 * A stored timestamp for display, always in UTC so the label is unambiguous and
 * does not depend on the browser's locale or zone. `exact` keeps the source
 * value for a <time dateTime> or a title; it is null when there is none to show,
 * so missing and invalid values read the same honest "unavailable".
 */
export function fmtTimestamp(value: string | null | undefined): { display: string; exact: string | null } {
  if (!value) return { display: "unavailable", exact: null };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { display: "unavailable", exact: null };
  return { display: date.toISOString().replace("T", " ").replace(/\.\d{3}Z$/, " UTC"), exact: value };
}

import type { Bucket } from "../api/client";

// Mirrors Bucket.total_tokens in vibewatt/aggregate.py; thinking is already inside output.
export function bucketTokens(b: Bucket): number {
  return b.input + b.cache_write_5m + b.cache_write_1h + b.cache_read + b.output;
}
