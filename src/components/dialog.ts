import { deepActiveElement, define, defineProps, MsiElement } from '../core/element';
import { focusFirst, tabbables } from '../core/focus';
import css from '../styles/dialog.css?inline';

const CLOSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

let locks = 0;
let savedOverflow = '';
function lockScroll(on: boolean): void {
  const root = document.documentElement;
  if (on && locks++ === 0) {
    savedOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
  } else if (!on && --locks === 0) {
    root.style.overflow = savedOverflow;
  }
}

/**
 * `<msi-dialog>`: a modal dialog built on the native `<dialog>` element.
 * The browser provides the top layer, inert background and Escape handling; this adds a Tab loop
 * that works through shadow roots, initial focus, focus return, light dismiss and scroll lock.
 */
export class MsiDialog extends MsiElement {
  static override styles = css;

  declare open: boolean;
  declare heading: string;

  #dialog!: HTMLDialogElement;
  #opener: Element | null = null;
  #locked = false;
  #shown = false;

  protected render(): void {
    this.root.innerHTML = `<dialog part="dialog" aria-labelledby="t">
  <div class="panel" part="panel">
    <header part="header"><h2 id="t" part="title"></h2><button class="close" part="close" type="button" aria-label="Close">${CLOSE_ICON}</button></header>
    <div class="body" part="body"><slot></slot></div>
    <footer part="footer"><slot name="footer"></slot></footer>
  </div>
</dialog>`;
    this.#dialog = this.$('dialog');
    this.$('h2').textContent = this.heading;
    const closeBtn = this.$('.close');
    closeBtn.setAttribute('aria-label', this.getAttribute('close-label') ?? 'Close');
    closeBtn.addEventListener('click', () => this.close('dismiss'));

    this.#dialog.addEventListener('keydown', (e) => this.#trap(e));
    this.#dialog.addEventListener('cancel', (e) => {
      if (!this.emit('msi-cancel', { reason: 'escape' }, true)) e.preventDefault();
    });
    this.#dialog.addEventListener('close', () => this.#afterClose());
    this.#dialog.addEventListener('click', (e) => {
      if (e.target === this.#dialog && !this.hasAttribute('static-backdrop')) this.close('backdrop');
    });
    // Anything in the light DOM marked data-msi-close closes the dialog
    this.addEventListener('click', (e) => {
      const hit = (e.target as Element).closest?.('[data-msi-close]');
      if (hit && this.contains(hit)) this.close(hit.getAttribute('data-msi-close') || 'close');
    });
    if (this.open) this.#show();
  }

  protected override update(name: string): void {
    if (name === 'heading') this.$('h2').textContent = this.heading;
    if (name === 'close-label')
      this.$('.close').setAttribute('aria-label', this.getAttribute('close-label') ?? 'Close');
    if (name === 'open') this.open ? this.#show() : this.#dialog.open && this.#dialog.close();
  }

  protected override disconnected(): void {
    if (this.#locked) {
      this.#locked = false;
      lockScroll(false);
    }
  }

  /** Open as a modal. */
  show(): void {
    this.open = true;
    if (!this.ready) return;
    this.#show();
  }

  /** Close and report why. The reason is available on `event.detail.returnValue`. */
  close(returnValue = ''): void {
    this.#dialog.returnValue = returnValue;
    if (this.#dialog.open) this.#dialog.close(returnValue);
    // The native `close` event is queued as a task; finish synchronously so callers see the new state
    this.#afterClose();
  }

  #show(): void {
    if (this.#dialog.open) return;
    this.#opener = deepActiveElement();
    this.#dialog.showModal();
    if (!this.#locked) {
      this.#locked = true;
      lockScroll(true);
    }
    this.#shown = true;
    this.open = true;
    this.#initialFocus();
    this.emit('msi-open');
  }

  #initialFocus(): void {
    const preferred = this.querySelector<HTMLElement>('[autofocus]');
    if (preferred) preferred.focus();
    else if (!focusFirst(this.$('.body')) && !focusFirst(this.$('footer')))
      this.$<HTMLElement>('.close').focus();
  }

  #afterClose(): void {
    if (!this.#shown) return;
    this.#shown = false;
    this.open = false;
    if (this.#locked) {
      this.#locked = false;
      lockScroll(false);
    }
    const opener = this.#opener;
    this.#opener = null;
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    this.emit('msi-close', { returnValue: this.#dialog.returnValue });
  }

  #trap(e: KeyboardEvent): void {
    if (e.key !== 'Tab') return;
    const list = tabbables(this.#dialog);
    if (list.length === 0) return e.preventDefault();
    const active = deepActiveElement();
    const first = list[0]!;
    const last = list[list.length - 1]!;
    if (e.shiftKey && (active === first || !list.includes(active as HTMLElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }
}

defineProps(MsiDialog, { open: 'bool', heading: 'string' });
MsiDialog.observedAttributes.push('close-label', 'static-backdrop');
define('msi-dialog', MsiDialog);
