import { afterAll, describe, expect, it } from 'vitest';
import { applyTheme, resetTheme, THEMES } from './themes';

function rgbOf(token: string): [number, number, number] {
  const el = document.createElement('span');
  el.style.color = `var(${token})`;
  document.body.append(el);
  const c = getComputedStyle(el).color;
  el.remove();
  const m = c.match(/[\d.]+/g)?.map(Number) ?? [];
  if (c.startsWith('color(')) return [m[0]! * 255, m[1]! * 255, m[2]! * 255];
  return [m[0]!, m[1]!, m[2]!];
}

const lum = ([r, g, b]: number[]): number => {
  const f = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
};
const ratio = (a: string, b: string): number => {
  const [x, y] = [lum(rgbOf(a)), lum(rgbOf(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** [foreground token, background token, minimum ratio, why] */
const PAIRS: [string, string, number, string][] = [
  ['--msi-text', '--msi-bg', 4.5, 'body text on page'],
  ['--msi-text', '--msi-surface', 4.5, 'body text on surface'],
  ['--msi-text-muted', '--msi-bg', 4.5, 'muted text on page'],
  ['--msi-text-muted', '--msi-surface', 4.5, 'muted text on surface'],
  ['--msi-text-muted', '--msi-surface-sunken', 4.5, 'muted text on sunken surface'],
  ['--msi-text-muted', '--msi-surface-raised', 4.5, 'muted text on raised surface'],
  ['--msi-text-on-surface-sunken', '--msi-surface-sunken', 4.5, 'text on sunken surface'],
  ['--msi-link', '--msi-bg', 4.5, 'link on page'],
  ['--msi-primary-fg', '--msi-primary-bg', 4.5, 'primary button'],
  ['--msi-primary-fg', '--msi-primary-bg-hover', 4.5, 'primary button hover'],
  ['--msi-primary-fg', '--msi-primary-bg-active', 4.5, 'primary button active'],
  ['--msi-accent-fg', '--msi-accent-bg', 4.5, 'accent button'],
  ['--msi-accent-fg', '--msi-accent-bg-hover', 4.5, 'accent button hover'],
  ['--msi-accent-fg', '--msi-accent-bg-active', 4.5, 'accent button active'],
  ['--msi-accent-text', '--msi-bg', 4.5, 'accent-coloured text on page'],
  ['--msi-selected-text', '--msi-selected', 4.5, 'selected option'],
  ['--msi-text', '--msi-hover', 4.5, 'text on hover'],
  ['--msi-danger', '--msi-surface', 4.5, 'error text on surface'],
  ['--msi-danger', '--msi-bg', 4.5, 'error text on page'],
  ['--msi-danger-fg', '--msi-danger-bg-solid', 4.5, 'danger button'],
  ['--msi-success', '--msi-surface', 4.5, 'success text'],
  ['--msi-info', '--msi-surface', 4.5, 'info text'],
  ['--msi-warning', '--msi-surface', 4.5, 'warning text'],
  ['--msi-danger', '--msi-surface-raised', 4.5, 'error on raised surface'],
  // Non-text contrast (WCAG 1.4.11): control borders and the focus indicator
  ['--msi-border-control', '--msi-surface', 3, 'control border on surface'],
  ['--msi-border-control', '--msi-bg', 3, 'control border on page'],
  ['--msi-focus', '--msi-bg', 3, 'focus ring on page'],
  ['--msi-focus', '--msi-surface', 3, 'focus ring on surface'],
  ['--msi-focus', '--msi-surface-raised', 3, 'focus ring on raised surface'],
];

afterAll(resetTheme);

describe('design tokens meet WCAG 2.2 AA contrast in every theme', () => {
  for (const theme of THEMES) {
    it(`${theme.name}`, () => {
      applyTheme(theme);
      const failures = PAIRS.map(([fg, bg, min, why]) => ({ why, fg, bg, min, got: ratio(fg, bg) })).filter(
        (p) => p.got < p.min,
      );
      expect(
        failures.map((f) => `${f.why}: ${f.fg} on ${f.bg} = ${f.got.toFixed(2)} (needs ${f.min})`),
      ).toEqual([]);
    });
  }
});
