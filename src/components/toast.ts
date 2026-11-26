import { define, defineProps, MsiElement, uid } from '../core/element';
import css from '../styles/toast.css?inline';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export interface ToastOptions {
  title?: string;
  message: string;
  variant?: ToastVariant;
  /** Milliseconds before auto-dismiss. `0` keeps it until dismissed. Default: derived from length; errors and toasts with an action stay. */
  duration?: number;
  action?: { label: string; onClick: () => void };
  dismissLabel?: string;
}

export interface ToastHandle {
  id: string;
  dismiss(): void;
}

interface Entry {
  id: string;
  el: HTMLElement;
  total: number;
  remaining: number;
  started: number;
  timer: number;
}

const ICONS: Record<ToastVariant, string> = {
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  success: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
  warning: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
  error: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
};

const svg = (inner: string, cls = ''): string =>
  `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;

/**
 * `<msi-toast>`: a toast *region* that manages announcements. It holds two persistent live regions
 * (polite `role=status` and assertive `role=alert`) and inserts each toast into the matching one, so
 * screen readers announce it reliably. Timers pause while the pointer is over the region or focus is
 * inside it, and while the tab is hidden. F8 moves focus into the region.
 */
export class MsiToast extends MsiElement {
  static override styles = css;

  declare placement: string;
  declare label: string;
  declare max: number;

  #entries = new Map<string, Entry>();
  #paused = false;
  readonly #onKey = (e: KeyboardEvent): void => {
    if (e.key === 'F8' && this.#entries.size) {
      e.preventDefault();
      this.$('.region').focus();
    }
  };
  readonly #onVisibility = (): void =>
    this.#setPaused(document.hidden || this.#hovering || this.#focusWithin);
  #hovering = false;
  #focusWithin = false;

  /** Show a toast in the first `<msi-toast>` on the page, creating one if needed. */
  static show(options: ToastOptions): ToastHandle {
    let region = document.querySelector<MsiToast>('msi-toast');
    if (!region) {
      region = document.createElement('msi-toast') as MsiToast;
      document.body.append(region);
    }
    return region.show(options);
  }

  protected render(): void {
    this.root.innerHTML = `<section class="region" part="region" role="region" tabindex="-1"><div class="live" part="live-polite" role="status"></div><div class="live" part="live-assertive" role="alert"></div></section>`;
    const region = this.$('.region');
    region.addEventListener('pointerenter', () => ((this.#hovering = true), this.#setPaused(true)));
    region.addEventListener(
      'pointerleave',
      () => ((this.#hovering = false), this.#setPaused(this.#focusWithin || document.hidden)),
    );
    region.addEventListener('focusin', () => ((this.#focusWithin = true), this.#setPaused(true)));
    region.addEventListener('focusout', (e) => {
      if (region.contains((e as FocusEvent).relatedTarget as Node | null)) return;
      this.#focusWithin = false;
      this.#setPaused(this.#hovering || document.hidden);
    });
    this.sync();
  }

  protected override connected(): void {
    document.addEventListener('keydown', this.#onKey);
    document.addEventListener('visibilitychange', this.#onVisibility);
  }
  protected override disconnected(): void {
    document.removeEventListener('keydown', this.#onKey);
    document.removeEventListener('visibilitychange', this.#onVisibility);
  }
  protected override update(): void {
    this.sync();
  }

  protected sync(): void {
    this.$('.region').setAttribute('aria-label', this.label || 'Notifications');
  }

  show(options: ToastOptions): ToastHandle {
    const variant = options.variant ?? 'info';
    const id = uid('msi-toast');
    const el = document.createElement('div');
    el.className = 'toast';
    el.part.add('toast');
    el.dataset.variant = variant;
    el.dataset.id = id;
    el.innerHTML = `${svg(ICONS[variant], 'icon')}<div class="body"><span class="title"></span><span class="text"></span></div><div class="actions"></div>`;
    el.querySelector<HTMLElement>('.title')!.textContent = options.title ?? '';
    el.querySelector<HTMLElement>('.title')!.hidden = !options.title;
    el.querySelector<HTMLElement>('.text')!.textContent = options.message;
    const actions = el.querySelector<HTMLElement>('.actions')!;
    if (options.action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'action';
      b.textContent = options.action.label;
      b.addEventListener('click', () => {
        options.action!.onClick();
        this.dismiss(id, 'action');
      });
      actions.append(b);
    }
    const x = document.createElement('button');
    x.type = 'button';
    x.setAttribute('aria-label', options.dismissLabel ?? 'Dismiss notification');
    x.innerHTML = svg('<path d="M6 6l12 12M18 6L6 18"/>');
    x.addEventListener('click', () => this.dismiss(id, 'user'));
    actions.append(x);

    // Errors interrupt (assertive); everything else waits its turn (polite)
    const live = this.$(variant === 'error' ? '[role="alert"]' : '[role="status"]');
    live.append(el);

    const total =
      options.duration ??
      (variant === 'error' || options.action
        ? 0
        : Math.min(15000, 4000 + (options.message.length + (options.title?.length ?? 0)) * 60));
    const entry: Entry = { id, el, total, remaining: total, started: 0, timer: 0 };
    this.#entries.set(id, entry);
    if (!this.#paused) this.#start(entry);

    const max = this.max || 5;
    for (const old of [...this.#entries.keys()].slice(0, Math.max(0, this.#entries.size - max)))
      this.dismiss(old, 'overflow');
    return { id, dismiss: () => this.dismiss(id, 'api') };
  }

  dismiss(id: string, reason = 'api'): void {
    const entry = this.#entries.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.#entries.delete(id);
    // Keep focus in the region if the user was inside it when the toast went away
    const hadFocus = entry.el.contains(this.root.activeElement);
    entry.el.remove();
    if (hadFocus) this.$('.region').focus();
    this.emit('msi-toast-dismiss', { id, reason });
  }

  clear(): void {
    for (const id of [...this.#entries.keys()]) this.dismiss(id, 'clear');
  }

  get count(): number {
    return this.#entries.size;
  }
  get paused(): boolean {
    return this.#paused;
  }

  #start(e: Entry): void {
    if (e.total <= 0) return;
    e.started = performance.now();
    e.timer = window.setTimeout(() => this.dismiss(e.id, 'timeout'), e.remaining);
  }

  #setPaused(paused: boolean): void {
    if (paused === this.#paused) return;
    this.#paused = paused;
    for (const e of this.#entries.values()) {
      if (paused) {
        clearTimeout(e.timer);
        if (e.total > 0) e.remaining = Math.max(0, e.remaining - (performance.now() - e.started));
      } else this.#start(e);
    }
  }
}

/** Convenience: `toast('Saved')`, `toast.error('Could not save')`. */
export function toast(message: string, options: Omit<ToastOptions, 'message'> = {}): ToastHandle {
  return MsiToast.show({ ...options, message });
}
toast.success = (message: string, o: Omit<ToastOptions, 'message' | 'variant'> = {}) =>
  toast(message, { ...o, variant: 'success' });
toast.error = (message: string, o: Omit<ToastOptions, 'message' | 'variant'> = {}) =>
  toast(message, { ...o, variant: 'error' });
toast.warning = (message: string, o: Omit<ToastOptions, 'message' | 'variant'> = {}) =>
  toast(message, { ...o, variant: 'warning' });

defineProps(MsiToast, { placement: 'string', label: 'string', max: 'number' });
define('msi-toast', MsiToast);
