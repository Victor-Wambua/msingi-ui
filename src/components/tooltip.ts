import { define, defineProps, MsiElement, uid } from '../core/element';
import { hidePopup, type Placement, positionPopup, showPopup } from '../core/popup';
import css from '../styles/tooltip.css?inline';

/**
 * `<msi-tooltip>`: WAI-ARIA Tooltip pattern, meeting WCAG 1.4.13 (dismissible with Escape,
 * hoverable, persistent). The trigger is the first child; tooltip text is `text="..."` or rich
 * content in `slot="content"`. The tooltip is wired to the trigger with `aria-describedby`.
 * Tooltips describe, they never name: the trigger still needs its own accessible name.
 */
export class MsiTooltip extends MsiElement {
  static override styles = css;

  declare text: string;
  declare placement: string;
  declare delay: number;

  #showTimer = 0;
  #hideTimer = 0;
  #content?: HTMLElement;
  readonly #onEsc = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') this.hide();
  };

  protected render(): void {
    this.root.innerHTML = `<slot></slot><div class="bubble" part="bubble" popover="manual"><slot name="content"></slot></div>`;
    this.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && this.#schedule(true));
    this.addEventListener('pointerleave', () => this.#schedule(false));
    this.addEventListener('pointerdown', () => this.hide());
    this.addEventListener('focusin', () => this.show());
    this.addEventListener('focusout', () => this.hide());
    const bubble = this.$('.bubble');
    // Hoverable: moving the pointer onto the tooltip keeps it open
    bubble.addEventListener('pointerenter', () => clearTimeout(this.#hideTimer));
    bubble.addEventListener('pointerleave', () => this.#schedule(false));
    this.sync();
  }

  protected override update(): void {
    this.sync();
  }
  protected override disconnected(): void {
    this.hide();
  }

  get trigger(): HTMLElement | null {
    return this.querySelector<HTMLElement>(':scope > :not([slot="content"])');
  }

  protected sync(): void {
    let content = this.querySelector<HTMLElement>(':scope > [slot="content"]');
    if (!content && this.text) {
      content = document.createElement('span');
      content.slot = 'content';
      this.append(content);
    }
    if (!content) return;
    if (this.text) content.textContent = this.text;
    content.id ||= uid('msi-tip');
    content.setAttribute('role', 'tooltip');
    this.#content = content;
    const trigger = this.trigger;
    if (trigger) {
      const ids = (trigger.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
      if (!ids.includes(content.id)) trigger.setAttribute('aria-describedby', [...ids, content.id].join(' '));
    }
  }

  get isOpen(): boolean {
    return this.ready && this.$('.bubble').matches(':popover-open');
  }

  #schedule(open: boolean): void {
    clearTimeout(this.#showTimer);
    clearTimeout(this.#hideTimer);
    if (open)
      this.#showTimer = window.setTimeout(() => this.show(), this.hasAttribute('delay') ? this.delay : 300);
    else this.#hideTimer = window.setTimeout(() => this.hide(), 120);
  }

  show(): void {
    if (!this.#content || this.isOpen) return;
    clearTimeout(this.#showTimer);
    const bubble = this.$('.bubble');
    showPopup(bubble);
    positionPopup(this, bubble, {
      placement: (this.placement as Placement) || 'top',
      gap: 8,
      align: 'center',
    });
    document.addEventListener('keydown', this.#onEsc);
  }

  hide(): void {
    clearTimeout(this.#showTimer);
    clearTimeout(this.#hideTimer);
    if (!this.ready) return;
    hidePopup(this.$('.bubble'));
    document.removeEventListener('keydown', this.#onEsc);
  }
}

defineProps(MsiTooltip, { text: 'string', placement: 'string', delay: 'number' });
define('msi-tooltip', MsiTooltip);
