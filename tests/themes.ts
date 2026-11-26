export interface Theme {
  name: string;
  scheme: 'light' | 'dark';
  contrast: boolean;
  brand: string | null;
}

const brands: (string | null)[] = [null, 'savanna', 'lagoon', 'plum'];
export const THEMES: Theme[] = brands.flatMap((brand) =>
  (['light', 'dark'] as const).flatMap((scheme) =>
    [false, true].map((contrast) => ({
      name: `${brand ?? 'msingi'} / ${scheme}${contrast ? ' / high contrast' : ''}`,
      scheme,
      contrast,
      brand,
    })),
  ),
);

export function applyTheme(t: Theme): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', t.scheme);
  root.setAttribute('data-msi-page', '');
  if (t.contrast) root.setAttribute('data-contrast', 'more');
  else root.removeAttribute('data-contrast');
  if (t.brand) root.setAttribute('data-brand', t.brand);
  else root.removeAttribute('data-brand');
}

export function resetTheme(): void {
  const root = document.documentElement;
  for (const a of ['data-theme', 'data-contrast', 'data-brand', 'data-msi-page']) root.removeAttribute(a);
}
