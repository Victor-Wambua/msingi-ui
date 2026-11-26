/**
 * Headless phone parsing and formatting for Kenya and a few neighbouring markets.
 *
 * Scope, stated plainly: this checks the *shape* of a mobile number (calling code, length,
 * leading digits). It cannot know whether a number is assigned or reachable. For anything beyond
 * these countries, use a full library such as libphonenumber.
 */

export interface PhoneCountry {
  /** ISO 3166-1 alpha-2 */
  code: string;
  /** English country name */
  name: string;
  /** Adjective used in messages: "Kenyan mobile number" */
  demonym: string;
  /** Calling code without "+" */
  dial: string;
  /** Pattern for the national significant number (no trunk 0) of a mobile line */
  mobile: RegExp;
  /** National significant number grouping, for display */
  groups: number[];
  /** Obviously fake example, as a national significant number */
  example: string;
}

export const COUNTRIES: Record<string, PhoneCountry> = {
  KE: {
    code: 'KE',
    name: 'Kenya',
    demonym: 'Kenyan',
    dial: '254',
    mobile: /^(?:7\d{8}|1[01]\d{7})$/,
    groups: [3, 3, 3],
    example: '700000001',
  },
  UG: {
    code: 'UG',
    name: 'Uganda',
    demonym: 'Ugandan',
    dial: '256',
    mobile: /^7\d{8}$/,
    groups: [3, 3, 3],
    example: '700000001',
  },
  TZ: {
    code: 'TZ',
    name: 'Tanzania',
    demonym: 'Tanzanian',
    dial: '255',
    mobile: /^[67]\d{8}$/,
    groups: [3, 3, 3],
    example: '700000001',
  },
  RW: {
    code: 'RW',
    name: 'Rwanda',
    demonym: 'Rwandan',
    dial: '250',
    mobile: /^7[2389]\d{7}$/,
    groups: [3, 3, 3],
    example: '720000001',
  },
  NG: {
    code: 'NG',
    name: 'Nigeria',
    demonym: 'Nigerian',
    dial: '234',
    mobile: /^[789][01]\d{8}$/,
    groups: [3, 3, 4],
    example: '8000000001',
  },
  GH: {
    code: 'GH',
    name: 'Ghana',
    demonym: 'Ghanaian',
    dial: '233',
    mobile: /^[235]\d{8}$/,
    groups: [2, 3, 4],
    example: '200000001',
  },
  ZA: {
    code: 'ZA',
    name: 'South Africa',
    demonym: 'South African',
    dial: '27',
    mobile: /^[678]\d{8}$/,
    groups: [2, 3, 4],
    example: '600000001',
  },
};

export type PhoneFailure =
  | 'empty'
  | 'invalid-chars'
  | 'too-short'
  | 'too-long'
  | 'not-mobile'
  | 'unsupported-country';

export type PhoneResult =
  | { ok: true; e164: string; country: PhoneCountry; national: string }
  | { ok: false; reason: PhoneFailure; country: PhoneCountry };

const byDial = (allowed: PhoneCountry[]): PhoneCountry[] =>
  [...allowed].sort((a, b) => b.dial.length - a.dial.length);

/**
 * Parse what a person might type: `0712 345 678`, `712345678`, `+254 712 345 678`, `254712345678`,
 * `00254712345678`, `0712-345-678`. Returns the E.164 form when it is a plausible mobile number.
 */
export function parsePhone(
  input: string,
  countryCode = 'KE',
  allowed: string[] = [countryCode],
): PhoneResult {
  const selected = COUNTRIES[countryCode] ?? COUNTRIES.KE!;
  const pool = allowed.map((c) => COUNTRIES[c]).filter((c): c is PhoneCountry => Boolean(c));
  const raw = input.trim();
  if (!raw) return { ok: false, reason: 'empty', country: selected };
  if (/[^\d\s().+-]/.test(raw) || (raw.includes('+') && !raw.startsWith('+'))) {
    return { ok: false, reason: 'invalid-chars', country: selected };
  }
  let digits = raw.replace(/\D/g, '');
  let country = selected;
  let international = raw.startsWith('+');
  if (digits.startsWith('00')) {
    international = true;
    digits = digits.slice(2);
  }
  if (international) {
    const match = byDial(pool.length ? pool : [selected]).find((c) => digits.startsWith(c.dial));
    if (!match) {
      return { ok: false, reason: 'unsupported-country', country: selected };
    }
    country = match;
    digits = digits.slice(country.dial.length);
    if (digits.startsWith('0')) digits = digits.slice(1); // "+254 0712…" is a common slip
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1);
  } else if (
    digits.startsWith(selected.dial) &&
    digits.length - selected.dial.length === selected.groups.reduce((a, b) => a + b, 0)
  ) {
    digits = digits.slice(selected.dial.length); // 254712345678 typed without the plus
  }
  const expected = country.groups.reduce((a, b) => a + b, 0);
  if (digits.length < expected) return { ok: false, reason: 'too-short', country };
  if (digits.length > expected) return { ok: false, reason: 'too-long', country };
  if (!country.mobile.test(digits)) return { ok: false, reason: 'not-mobile', country };
  return { ok: true, e164: `+${country.dial}${digits}`, country, national: digits };
}

const group = (digits: string, sizes: number[]): string => {
  const out: string[] = [];
  let i = 0;
  for (const n of sizes) {
    out.push(digits.slice(i, i + n));
    i += n;
  }
  return out.filter(Boolean).join(' ');
};

/** `+254712345678` -> `0712 345 678` (national) or `+254 712 345 678` (international). */
export function formatPhone(e164: string, style: 'national' | 'international' = 'national'): string {
  const country = byDial(Object.values(COUNTRIES)).find((c) => e164.startsWith(`+${c.dial}`));
  if (!country) return e164;
  const nsn = e164.slice(country.dial.length + 1);
  return style === 'international'
    ? `+${country.dial} ${group(nsn, country.groups)}`
    : `0${group(nsn, country.groups)}`;
}

/** Human-readable validation message with an example in the right format. */
export function phoneMessage(reason: PhoneFailure, country: PhoneCountry): string {
  const example = formatPhone(`+${country.dial}${country.example}`);
  if (reason === 'invalid-chars') return `Use digits only, for example ${example}.`;
  if (reason === 'unsupported-country') return 'That country code is not supported here.';
  return `Enter a valid ${country.demonym} mobile number, for example ${example}.`;
}
