import axe from 'axe-core';

/** Mount an HTML fixture into a fresh container and return it. */
export function mount(html: string): HTMLElement {
  const host = document.createElement('div');
  host.className = 'fixture';
  host.innerHTML = html;
  document.body.append(host);
  return host;
}

export const nextFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));
export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Wait until the predicate is truthy (polling), or throw. */
export async function until<T>(fn: () => T | undefined | null | false, ms = 2000): Promise<T> {
  const t = performance.now();
  for (;;) {
    const v = fn();
    if (v) return v;
    if (performance.now() - t > ms) throw new Error(`until() timed out: ${fn.toString()}`);
    await wait(15);
  }
}

export const deepActive = (): Element | null => {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
};

export interface Violation {
  id: string;
  impact?: string | null;
  help: string;
  nodes: { target: unknown; html: string; failureSummary?: string }[];
}

/** Run axe against a subtree and return the violations (wcag2a/aa, 2.1, 2.2 and best-practice). */
export async function axeRun(el: Element = document.body): Promise<Violation[]> {
  const res = await axe.run(el, {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    },
    // Fixtures are fragments inside the test runner page, not whole documents
    rules: {
      region: { enabled: false },
      'landmark-one-main': { enabled: false },
      'page-has-heading-one': { enabled: false },
    },
  });
  return res.violations as unknown as Violation[];
}

export function formatViolations(v: Violation[]): string {
  return v
    .map(
      (x) =>
        `${x.id} (${x.impact}): ${x.help}\n${x.nodes.map((n) => `  ${JSON.stringify(n.target)}\n  ${n.html}\n  ${n.failureSummary ?? ''}`).join('\n')}`,
    )
    .join('\n\n');
}
