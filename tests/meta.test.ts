import { describe, expect, it } from 'vitest';
import '../src/index';
import meta from '../meta/components.json';
import { MsiToast } from '../src/components/toast';

type Meta = (typeof meta.components)[number];

/** A minimal, valid instance of each element, so its shadow DOM (and parts) exist. */
const FIXTURES: Record<string, string> = {
  'msi-button': '<msi-button>x</msi-button>',
  'msi-field': '<msi-field label="x"></msi-field>',
  'msi-phone-field': '<msi-phone-field label="x" countries="KE,UG"></msi-phone-field>',
  'msi-select': '<msi-select label="x"><option value="a">A</option></msi-select>',
  'msi-combobox': '<msi-combobox label="x"><option value="a">A</option></msi-combobox>',
  'msi-date-field': '<msi-date-field label="x"></msi-date-field>',
  'msi-calendar': '<msi-calendar></msi-calendar>',
  'msi-dialog': '<msi-dialog heading="x">x</msi-dialog>',
  'msi-tabs': '<msi-tabs><button slot="tab">a</button><div slot="panel">a</div></msi-tabs>',
  'msi-disclosure': '<msi-disclosure><span slot="summary">a</span>a</msi-disclosure>',
  'msi-accordion': '<msi-accordion></msi-accordion>',
  'msi-menu': '<msi-menu label="x"><button>a</button></msi-menu>',
  'msi-toast': '<msi-toast></msi-toast>',
  'msi-tooltip': '<msi-tooltip text="x"><button>a</button></msi-tooltip>',
  'msi-data-table': '<msi-data-table caption="x"></msi-data-table>',
};

const mountOne = (tag: string): Element => {
  const host = document.createElement('div');
  host.innerHTML = FIXTURES[tag]!;
  document.body.append(host);
  const el = host.firstElementChild!;
  if (el instanceof MsiToast) el.show({ message: 'x', duration: 0 });
  return el;
};

// Attributes that are intentionally undocumented per element: none. Anything observed must be in the docs.
const ARIA_FORWARDED = /^aria-/;

describe('component metadata matches the real elements', () => {
  it('documents every element that the library defines (and nothing that does not exist)', () => {
    const documented = meta.components.map((c) => c.tag).sort();
    const defined = Object.keys(FIXTURES).sort();
    expect(documented).toEqual(defined);
    for (const tag of documented) expect(customElements.get(tag), tag).toBeDefined();
  });

  describe.each(meta.components as Meta[])('$tag', (c) => {
    it('documents exactly the attributes the element observes', () => {
      const ctor = customElements.get(c.tag) as unknown as { observedAttributes: string[] };
      const observed = ctor.observedAttributes.filter((a) => !ARIA_FORWARDED.test(a));
      const parent = 'extends' in c ? meta.components.find((p) => p.tag === c.extends) : undefined;
      const documented = [...c.attributes, ...(parent?.attributes ?? [])]
        .map((a) => a.name)
        .filter((a) => !ARIA_FORWARDED.test(a));
      expect([...new Set(documented)].sort()).toEqual([...observed].sort());
    });

    it('documents only parts that exist in the rendered shadow DOM', () => {
      const el = mountOne(c.tag);
      for (const part of c.parts) {
        expect(
          el.shadowRoot!.querySelector(`[part~="${part.name}"]`),
          `${c.tag} part "${part.name}"`,
        ).not.toBeNull();
      }
      el.parentElement!.remove();
    });

    it('lists keyboard behaviour and a pattern link', () => {
      expect(c.keyboard.length).toBeGreaterThan(0);
      expect(c.pattern.url).toMatch(/^https:\/\/www\.w3\.org\//);
      expect(c.summary.length).toBeGreaterThan(40);
    });

    it('documents public methods that really exist', () => {
      const el = mountOne(c.tag) as unknown as Record<string, unknown>;
      const proto = el;
      for (const m of c.methods) {
        if (m.name.includes('.')) continue; // static helpers such as MsiToast.show
        expect(typeof proto[m.name], `${c.tag}.${m.name}()`).toBe('function');
      }
      for (const p of c.properties) {
        expect(p.name in proto, `${c.tag}.${p.name}`).toBe(true);
      }
      (el as unknown as Element).parentElement!.remove();
    });
  });
});
