export interface Appearance {
  scheme: 'system' | 'light' | 'dark';
  contrast: boolean;
  brand: 'msingi' | 'savanna' | 'lagoon' | 'plum';
  dir: 'ltr' | 'rtl';
}

const KEY = 'msi-docs-appearance';
const DEFAULT: Appearance = { scheme: 'system', contrast: false, brand: 'msingi', dir: 'ltr' };

export const BRANDS: { id: Appearance['brand']; name: string; a: string; b: string }[] = [
  { id: 'msingi', name: 'Msingi', a: '#14213d', b: '#fca311' },
  { id: 'savanna', name: 'Savanna', a: '#17381f', b: '#e76f51' },
  { id: 'lagoon', name: 'Lagoon', a: '#0b3c49', b: '#ff6b6b' },
  { id: 'plum', name: 'Plum', a: '#2d1b4e', b: '#b8d62a' },
];

let state: Appearance = load();
const listeners = new Set<(a: Appearance) => void>();

function load(): Appearance {
  try {
    return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULT };
  }
}

export const getAppearance = (): Appearance => state;

export function apply(root: HTMLElement | Document = document): void {
  const r = root instanceof Document ? root.documentElement : root;
  setAttr(r, 'data-theme', state.scheme === 'system' ? null : state.scheme);
  setAttr(r, 'data-contrast', state.contrast ? 'more' : null);
  setAttr(r, 'data-brand', state.brand === 'msingi' ? null : state.brand);
}

function setAttr(el: HTMLElement, name: string, value: string | null): void {
  if (value === null) el.removeAttribute(name);
  else el.setAttribute(name, value);
}

export function setAppearance(patch: Partial<Appearance>): void {
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: the setting just won't persist */
  }
  apply();
  for (const l of listeners) l(state);
}

export function onAppearance(fn: (a: Appearance) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
