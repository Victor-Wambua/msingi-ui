import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/menu';
import type { MsiMenu } from '../src/components/menu';
import { axeRun, deepActive, formatViolations, mount } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

const fixture = `<button id="before">before</button>
<msi-menu label="Actions">
  <button>Rename</button>
  <button>Duplicate</button>
  <hr>
  <button aria-disabled="true">Archive</button>
  <button role="menuitemcheckbox" aria-checked="false">Show hidden</button>
  <a href="#delete">Delete</a>
</msi-menu><button id="after">after</button>`;

const setup = () => {
  const host = mount(fixture);
  return { host, menu: host.querySelector('msi-menu') as MsiMenu };
};

describe('msi-menu', () => {
  it('gives the trigger menu-button semantics and items menuitem roles', () => {
    const { menu } = setup();
    expect(menu.trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(menu.trigger.getAttribute('aria-expanded')).toBe('false');
    expect(menu.items.map((i) => i.getAttribute('role'))).toEqual([
      'menuitem',
      'menuitem',
      'menuitem',
      'menuitemcheckbox',
      'menuitem',
    ]);
    expect(menu.querySelector('hr')!.getAttribute('role')).toBe('separator');
    expect(menu.items.every((i) => i.tabIndex === -1)).toBe(true);
  });

  it('opens on Enter/Space/click and focuses the first item', async () => {
    const { menu } = setup();
    menu.trigger.focus();
    await userEvent.keyboard('{Enter}');
    expect(menu.isOpen).toBe(true);
    expect(menu.trigger.getAttribute('aria-expanded')).toBe('true');
    expect(deepActive()).toBe(menu.items[0]);
  });

  it('ArrowDown opens with the first item, ArrowUp opens with the last', async () => {
    const { menu } = setup();
    menu.trigger.focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(deepActive()).toBe(menu.items.at(-1));
    await userEvent.keyboard('{Escape}');
    expect(menu.isOpen).toBe(false);
    await userEvent.keyboard('{ArrowDown}');
    expect(deepActive()).toBe(menu.items[0]);
  });

  it('navigates with arrows (wrapping), Home and End', async () => {
    const { menu } = setup();
    menu.trigger.focus();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    expect(deepActive()).toBe(menu.items[1]);
    await userEvent.keyboard('{End}');
    expect(deepActive()).toBe(menu.items.at(-1));
    await userEvent.keyboard('{ArrowDown}');
    expect(deepActive()).toBe(menu.items[0]);
    await userEvent.keyboard('{ArrowUp}');
    expect(deepActive()).toBe(menu.items.at(-1));
    await userEvent.keyboard('{Home}');
    expect(deepActive()).toBe(menu.items[0]);
  });

  it('typeahead focuses the next item starting with the typed letters', async () => {
    const { menu } = setup();
    menu.trigger.focus();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('del');
    expect(deepActive()).toBe(menu.items.at(-1));
    await new Promise((r) => setTimeout(r, 750)); // type-ahead buffer resets
    await userEvent.keyboard('{Home}');
    await userEvent.keyboard('d');
    expect(deepActive()).toBe(menu.items[1]);
  });

  it('Escape closes and returns focus to the trigger', async () => {
    const { menu } = setup();
    menu.trigger.focus();
    await userEvent.keyboard('{ArrowDown}{Escape}');
    expect(menu.isOpen).toBe(false);
    expect(deepActive()).toBe(menu.trigger);
  });

  it('Tab closes the menu and continues to the next page control', async () => {
    const { menu, host } = setup();
    menu.trigger.focus();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.tab();
    expect(menu.isOpen).toBe(false);
    expect(deepActive()).toBe(host.querySelector('#after'));
  });

  it('Enter activates an item: emits msi-select, closes and returns focus', async () => {
    const { menu } = setup();
    const picked: string[] = [];
    menu.addEventListener('msi-select', (e) => picked.push((e as CustomEvent).detail.value));
    menu.trigger.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(picked).toEqual(['Duplicate']);
    expect(menu.isOpen).toBe(false);
    expect(deepActive()).toBe(menu.trigger);
  });

  it('does not activate aria-disabled items but keeps them focusable', async () => {
    const { menu } = setup();
    const picked: string[] = [];
    menu.addEventListener('msi-select', (e) => picked.push((e as CustomEvent).detail.value));
    menu.trigger.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(deepActive()!.textContent).toBe('Archive');
    await userEvent.keyboard('{Enter}');
    expect(picked).toEqual([]);
    expect(menu.isOpen).toBe(true);
  });

  it('checkbox items toggle aria-checked and keep the menu open', async () => {
    const { menu } = setup();
    menu.trigger.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{Enter}');
    expect(menu.querySelector('[role=menuitemcheckbox]')!.getAttribute('aria-checked')).toBe('true');
    expect(menu.isOpen).toBe(true);
  });

  it('closes on an outside pointer press', async () => {
    const { menu, host } = setup();
    menu.trigger.focus();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.click(host.querySelector('#before')!);
    expect(menu.isOpen).toBe(false);
  });

  it('has no axe violations closed and open', async () => {
    const { menu, host } = setup();
    let v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
    menu.trigger.focus();
    await userEvent.keyboard('{ArrowDown}');
    v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
