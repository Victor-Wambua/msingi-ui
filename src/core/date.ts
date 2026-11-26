/** Calendar-date helpers. Dates are plain {y,m,d} values and ISO strings: never a timezone-shifted Date. */

export interface YMD {
  y: number;
  m: number;
  d: number;
}

export const pad = (n: number, len = 2): string => String(n).padStart(len, '0');
export const toISO = ({ y, m, d }: YMD): string => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
export const daysInMonth = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function isValidYMD(y: number, m: number, d: number): boolean {
  return (
    Number.isInteger(y) && y >= 1000 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m)
  );
}

export function parseISO(s: string | null | undefined): YMD | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');
  if (!m) return null;
  const v = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  return isValidYMD(v.y, v.m, v.d) ? v : null;
}

const fromDate = (dt: Date): YMD => ({ y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() });
export const dateOf = ({ y, m, d }: YMD): Date => new Date(Date.UTC(y, m - 1, d));
export const addDays = (v: YMD, n: number): YMD => fromDate(new Date(Date.UTC(v.y, v.m - 1, v.d + n)));
/** Add months, clamping the day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(v: YMD, n: number): YMD {
  const idx = v.y * 12 + (v.m - 1) + n;
  const y = Math.floor(idx / 12);
  const m = (idx % 12) + 1;
  return { y, m, d: Math.min(v.d, daysInMonth(y, m)) };
}
export const weekday = (v: YMD): number => dateOf(v).getUTCDay();
export const compare = (a: YMD, b: YMD): number => a.y - b.y || a.m - b.m || a.d - b.d;
export const sameDay = (a: YMD | null, b: YMD | null): boolean => Boolean(a && b && compare(a, b) === 0);
export function today(): YMD {
  const n = new Date();
  return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() };
}
export function clamp(v: YMD, min: YMD | null, max: YMD | null): YMD {
  if (min && compare(v, min) < 0) return min;
  if (max && compare(v, max) > 0) return max;
  return v;
}

export function fmt(v: YMD, locale: string, opts: Intl.DateTimeFormatOptions): string {
  try {
    return new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(dateOf(v));
  } catch {
    return new Intl.DateTimeFormat('en', { ...opts, timeZone: 'UTC' }).format(dateOf(v));
  }
}

/** First day of the week for a locale: 0 = Sunday … 6 = Saturday. */
export function weekStart(locale: string): number {
  try {
    const l = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const first = (l.getWeekInfo?.() ?? l.weekInfo)?.firstDay;
    if (first) return first % 7;
  } catch {
    /* fall through */
  }
  return 1;
}

export type SegType = 'day' | 'month' | 'year';

/** Field order and separators for a locale, e.g. en-KE -> day / month / year. */
export function segmentLayout(locale: string): { order: SegType[]; literals: string[] } {
  const order: SegType[] = [];
  const literals: string[] = [];
  try {
    const parts = new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'UTC',
    }).formatToParts(new Date(Date.UTC(2000, 10, 22)));
    for (const p of parts) {
      if (p.type === 'day' || p.type === 'month' || p.type === 'year') order.push(p.type);
      else if (order.length && order.length < 3) literals.push(p.value.replace(/[‎‏؜]/g, ''));
    }
  } catch {
    /* fall through to ISO-like default */
  }
  if (order.length !== 3) return { order: ['year', 'month', 'day'], literals: ['-', '-'] };
  while (literals.length < 2) literals.push('/');
  return { order, literals };
}
