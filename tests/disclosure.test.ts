import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/disclosure';
import type { MsiAccordion, MsiDisclosure } from '../src/components/disclosure';
import { axeRun, deepActive, formatViolations, mount } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

const acc = (attrs = '') => `<msi-accordion ${attrs}>
  <msi-disclosure open><span slot="summary">One</span>First body</msi-disclosure>
  <msi-disclosure><span slot="summary">Two</span>Second body</msi-disclosure>
  <msi-disclosure><span slot="summary">Three</span>Third body</msi-disclosure>
</msi-accordion>`;

describe('msi-disclosure', () => {
  it('exposes a heading containing a button with aria-expanded/aria-controls', () => {
    const d = mount('<msi-disclosure level="2"><span slot="summary">Title</span>Body</msi-disclosure>')
      .firstElementChild as MsiDisclosure;
    const head = d.shadowRoot!.querySelector('[role=heading]')!;
    expect(head.getAttribute('aria-level')).toBe('2');
    const btn = d.trigger;
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(d.shadowRoot!.getElementById(btn.getAttribute('aria-controls')!)).not.toBeNull();
  });

  it('toggles with click, Enter and Space', async () => {
    const d = mount('<msi-disclosure><span slot="summary">T</span>B</msi-disclosure>')
      .firstElementChild as MsiDisclosure;
    d.trigger.focus();
    await userEvent.keyboard('{Enter}');
    expect(d.open).toBe(true);
    expect(d.trigger.getAttribute('aria-expanded')).toBe('true');
    await userEvent.keyboard(' ');
    expect(d.open).toBe(false);
    await userEvent.click(d.trigger);
    expect(d.open).toBe(true);
  });

  it('hides collapsed content with hidden=until-found so find-in-page can reveal it', () => {
    const d = mount('<msi-disclosure><span slot="summary">T</span>B</msi-disclosure>')
      .firstElementChild as MsiDisclosure;
    expect(d.shadowRoot!.querySelector('.panel')!.getAttribute('hidden')).toBe('until-found');
  });

  it('emits msi-toggle', async () => {
    const d = mount('<msi-disclosure><span slot="summary">T</span>B</msi-disclosure>')
      .firstElementChild as MsiDisclosure;
    const seen: boolean[] = [];
    d.addEventListener('msi-toggle', (e) => seen.push((e as CustomEvent).detail.open));
    await userEvent.click(d.trigger);
    expect(seen).toEqual([true]);
  });

  it('does not toggle when disabled', async () => {
    const d = mount('<msi-disclosure disabled><span slot="summary">T</span>B</msi-disclosure>')
      .firstElementChild as MsiDisclosure;
    d.trigger.click(); // aria-disabled, so a synthetic click is still dispatched
    expect(d.open).toBe(false);
  });
});

describe('msi-accordion', () => {
  it('opens one at a time by default', async () => {
    const a = mount(acc()).firstElementChild as MsiAccordion;
    await userEvent.click(a.items[1]!.trigger);
    expect(a.items.map((i) => i.open)).toEqual([false, true, false]);
  });

  it('allows several open with `multiple`', async () => {
    const a = mount(acc('multiple')).firstElementChild as MsiAccordion;
    await userEvent.click(a.items[1]!.trigger);
    expect(a.items.map((i) => i.open)).toEqual([true, true, false]);
  });

  it('moves between headers with ArrowDown/ArrowUp/Home/End', async () => {
    const a = mount(acc()).firstElementChild as MsiAccordion;
    a.items[0]!.focusTrigger();
    await userEvent.keyboard('{ArrowDown}');
    expect(deepActive()).toBe(a.items[1]!.trigger);
    await userEvent.keyboard('{End}');
    expect(deepActive()).toBe(a.items[2]!.trigger);
    await userEvent.keyboard('{ArrowDown}');
    expect(deepActive()).toBe(a.items[0]!.trigger);
    await userEvent.keyboard('{ArrowUp}');
    expect(deepActive()).toBe(a.items[2]!.trigger);
  });

  it('has no axe violations open and closed', async () => {
    const host = mount(acc('multiple'));
    let v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
    for (const i of (host.firstElementChild as MsiAccordion).items) i.open = true;
    v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
