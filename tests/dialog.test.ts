import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/button';
import '../src/components/dialog';
import '../src/components/field';
import type { MsiDialog } from '../src/components/dialog';
import { axeRun, deepActive, formatViolations, mount, until } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
  document.documentElement.style.overflow = '';
});

const page = `<button id="opener">Open</button><button id="after">After</button>
<msi-dialog heading="Delete this record?">
  <p>This cannot be undone.</p>
  <msi-field label="Type DELETE to confirm" id="confirm"></msi-field>
  <msi-button slot="footer" variant="outline" data-msi-close="cancel" id="cancel">Cancel</msi-button>
  <msi-button slot="footer" variant="danger" data-msi-close="delete" id="ok">Delete</msi-button>
</msi-dialog>`;

const setup = () => {
  const host = mount(page);
  const dialog = host.querySelector('msi-dialog') as MsiDialog;
  const opener = host.querySelector('#opener') as HTMLButtonElement;
  return { host, dialog, opener, native: dialog.shadowRoot!.querySelector('dialog')! };
};

describe('msi-dialog', () => {
  it('is a modal native <dialog> named by its heading', () => {
    const { dialog, native } = setup();
    dialog.show();
    expect(native.open).toBe(true);
    expect(native.matches(':modal')).toBe(true);
    expect(native.getAttribute('aria-labelledby')).toBe(dialog.shadowRoot!.querySelector('h2')!.id);
    expect(dialog.shadowRoot!.querySelector('h2')!.textContent).toBe('Delete this record?');
  });

  it('moves focus into the dialog on open (first focusable content)', () => {
    const { dialog } = setup();
    dialog.show();
    const field = dialog.querySelector('#confirm')!.shadowRoot!.querySelector('input');
    expect(deepActive()).toBe(field);
  });

  it('honours [autofocus] for the initial focus target', () => {
    const { dialog } = setup();
    dialog.querySelector('#cancel')!.setAttribute('autofocus', '');
    dialog.show();
    expect(deepActive()).toBe(dialog.querySelector('#cancel')!.shadowRoot!.querySelector('button'));
  });

  it('makes the page behind inert', () => {
    const { dialog, opener } = setup();
    dialog.show();
    // The modal top layer blocks hit-testing everything outside the dialog
    const r = opener.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + 2, r.y + 2);
    expect(hit).not.toBe(opener);
  });

  it('closes on Escape and returns focus to the opener', async () => {
    const { dialog, opener } = setup();
    opener.focus();
    dialog.show();
    await userEvent.keyboard('{Escape}');
    await until(() => !dialog.open);
    expect(document.activeElement).toBe(opener);
  });

  it('returns focus to the opener after a footer action', async () => {
    const { dialog, opener } = setup();
    opener.focus();
    dialog.show();
    const closed = new Promise<string>((res) =>
      dialog.addEventListener('msi-close', (e) => res((e as CustomEvent).detail.returnValue)),
    );
    await userEvent.click(dialog.querySelector('#ok') as HTMLElement);
    expect(await closed).toBe('delete');
    expect(document.activeElement).toBe(opener);
  });

  it('traps Tab and Shift+Tab inside the dialog, through shadow roots', async () => {
    const { dialog } = setup();
    dialog.show();
    const seen: Element[] = [];
    for (let i = 0; i < 6; i++) {
      seen.push(deepActive()!);
      await userEvent.tab();
    }
    const inside = (el: Element) =>
      dialog.contains(el) ||
      dialog.shadowRoot!.contains(el) ||
      dialog.querySelector('#confirm')!.shadowRoot!.contains(el) ||
      [...dialog.querySelectorAll('msi-button')].some((b) => b.shadowRoot!.contains(el));
    expect(seen.every(inside)).toBe(true);
    // 4 tabbables: field, close, cancel, delete (close button comes first in DOM order)
    expect(new Set(seen).size).toBe(4);
    await userEvent.tab({ shift: true });
    expect(inside(deepActive()!)).toBe(true);
  });

  it('light-dismisses on backdrop click unless static-backdrop', async () => {
    const { dialog, native } = setup();
    dialog.show();
    native.dispatchEvent(new MouseEvent('click', { bubbles: true })); // target === dialog means a backdrop click
    expect(dialog.open).toBe(false);
    dialog.setAttribute('static-backdrop', '');
    dialog.show();
    native.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(dialog.open).toBe(true);
  });

  it('can be cancelled via msi-cancel', async () => {
    const { dialog } = setup();
    dialog.addEventListener('msi-cancel', (e) => e.preventDefault());
    dialog.show();
    await userEvent.keyboard('{Escape}');
    expect(dialog.open).toBe(true);
  });

  it('locks page scroll while open and restores it', async () => {
    const { dialog } = setup();
    dialog.show();
    expect(document.documentElement.style.overflow).toBe('hidden');
    dialog.close();
    await until(() => document.documentElement.style.overflow === '');
  });

  it('the close button dismisses with returnValue "dismiss"', async () => {
    const { dialog } = setup();
    dialog.show();
    const closed = new Promise<string>((res) =>
      dialog.addEventListener('msi-close', (e) => res((e as CustomEvent).detail.returnValue)),
    );
    (dialog.shadowRoot!.querySelector('.close') as HTMLButtonElement).click();
    expect(await closed).toBe('dismiss');
  });

  it('has no axe violations while open', async () => {
    const { dialog, host } = setup();
    dialog.show();
    const v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
