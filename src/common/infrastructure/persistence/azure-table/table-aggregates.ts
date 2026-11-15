import { Money } from '../../../domain/value-objects/money.js';

/**
 * Helpers for the reports Postgres computes with GROUP BY: on Azure Table
 * the rows are read and aggregated in memory.
 */

const formatters = new Map<string, Intl.DateTimeFormat>();

/** `(timestamp AT TIME ZONE tz)::date` → 'YYYY-MM-DD'. */
export function localDate(value: Date, timeZone: string): string {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter.format(value);
}

/** Inclusive 'YYYY-MM-DD' range check (string order is date order). */
export function withinDates(date: string, from: string, to: string): boolean {
  return date >= from && date <= to;
}

/** SUM(numeric) without float drift: added as cents. */
export function sumAmounts(
  values: (number | string | null | undefined)[],
): number {
  return Money.sum(values.map((value) => Money.parse(value ?? 0))).amount;
}

/** GROUP BY key → rows. */
export function groupBy<T, K>(rows: T[], key: (row: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const k = key(row);
    const group = groups.get(k);
    if (group) {
      group.push(row);
    } else {
      groups.set(k, [row]);
    }
  }
  return groups;
}

/** Same page shape as TypeOrmBaseRepository.findPageBy. */
export function paginate<T>(
  rows: T[],
  request: { page: number; limit: number },
): { items: T[]; total: number; page: number; limit: number } {
  const start = (request.page - 1) * request.limit;
  return {
    items: rows.slice(start, start + request.limit),
    total: rows.length,
    page: request.page,
    limit: request.limit,
  };
}
