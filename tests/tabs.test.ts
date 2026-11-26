import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/tabs';
import type { MsiTabs } from '../src/components/tabs';
import { axeRun, deepActive, formatViolations, mount } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

const fixture = (attrs = '') => `<msi-tabs label="Account" ${attrs}>
  <button slot="tab">Profile</button><button slot="tab">Billing</button><button slot="tab">Team</button>
  <div slot="panel"><p>Profile panel</p></div><div slot="panel"><p>Billing panel</p></div><div slot="panel"><button>Invite</button></div>
</msi-tabs>`;

describe('msi-tabs', () => {
  it('applies tablist/tab/tabpanel semantics and cross-references', () => {
    const t = mount(fixture()).firstElementChild as MsiTabs;
    expect(t.shadowRoot!.querySelector('[role=tablist]')!.getAttribute('aria-label')).toBe('Account');
    t.tabs.forEach((tab, i) => {
      expect(tab.getAttribute('role')).toBe('tab');
      expect(tab.getAttribute('aria-controls')).toBe(t.panels[i]!.id);
      expect(t.panels[i]!.getAttribute('aria-labelledby')).toBe(tab.id);
      expect(t.panels[i]!.getAttribute('role')).toBe('tabpanel');
    });
  });

  it('selects the first tab by default with a roving tabindex', () => {
    const t = mount(fixture()).firstElementChild as MsiTabs;
    expect(t.tabs.map((x) => x.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    expect(t.tabs.map((x) => x.tabIndex)).toEqual([0, -1, -1]);
    expect(t.panels.map((p) => p.hidden)).toEqual([false, true, true]);
  });

  it('ArrowRight/ArrowLeft move and activate, wrapping at the ends', async () => {
    const t = mount(fixture()).firstElementChild as MsiTabs;
    t.tabs[0]!.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(deepActive()).toBe(t.tabs[1]);
    expect(t.tabs[1]!.getAttribute('aria-selected')).toBe('true');
    expect(t.panels[1]!.hidden).toBe(false);
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(deepActive()).toBe(t.tabs[2]);
  });

  it('Home and End jump to the first and last tab', async () => {
    const t = mount(fixture()).firstElementChild as MsiTabs;
    t.tabs[0]!.focus();
    await userEvent.keyboard('{End}');
    expect(deepActive()).toBe(t.tabs[2]);
    await userEvent.keyboard('{Home}');
    expect(deepActive()).toBe(t.tabs[0]);
  });

  it('Tab moves from the active tab into the panel, not to the next tab', async () => {
    const t = mount(fixture()).firstElementChild as MsiTabs;
    t.tabs[0]!.focus();
    await userEvent.tab();
    expect(deepActive()).toBe(t.panels[0]); // panel with no focusable content is itself tabbable
  });

  it('manual activation moves focus without selecting until Enter', async () => {
    const t = mount(fixture('activation="manual"')).firstElementChild as MsiTabs;
    t.tabs[0]!.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(deepActive()).toBe(t.tabs[1]);
    expect(t.tabs[0]!.getAttribute('aria-selected')).toBe('true');
    await userEvent.keyboard('{Enter}');
    expect(t.tabs[1]!.getAttribute('aria-selected')).toBe('true');
  });

  it('vertical orientation uses ArrowUp/ArrowDown and sets aria-orientation', async () => {
    const t = mount(fixture('orientation="vertical"')).firstElementChild as MsiTabs;
    expect(t.shadowRoot!.querySelector('[role=tablist]')!.getAttribute('aria-orientation')).toBe('vertical');
    t.tabs[0]!.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(deepActive()).toBe(t.tabs[1]);
  });

  it('reverses horizontal arrows in RTL', async () => {
    const host = mount(fixture());
    host.setAttribute('dir', 'rtl');
    const t = host.firstElementChild as MsiTabs;
    t.tabs[0]!.focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(deepActive()).toBe(t.tabs[1]);
  });

  it('clicking a tab selects it and emits msi-tab-change', async () => {
    const t = mount(fixture()).firstElementChild as MsiTabs;
    const events: number[] = [];
    t.addEventListener('msi-tab-change', (e) => events.push((e as CustomEvent).detail.index));
    await userEvent.click(t.tabs[2]!);
    expect(t.panels[2]!.hidden).toBe(false);
    expect(events).toEqual([2]);
    expect(t.selected).toBe(2);
  });

  it('picks up tabs added later', async () => {
    const t = mount(fixture()).firstElementChild as MsiTabs;
    const tab = document.createElement('button');
    tab.slot = 'tab';
    tab.textContent = 'Extra';
    const panel = document.createElement('div');
    panel.slot = 'panel';
    panel.textContent = 'Extra panel';
    t.append(tab, panel);
    await new Promise((r) => setTimeout(r, 30));
    expect(tab.getAttribute('role')).toBe('tab');
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
  });

  it('has no axe violations (horizontal, vertical, switched tab)', async () => {
    const host = mount(fixture() + fixture('orientation="vertical"'));
    let v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
    await userEvent.click((host.firstElementChild as MsiTabs).tabs[1]!);
    v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
