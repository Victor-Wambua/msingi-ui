const FOCUSABLE =
  'a[href],area[href],button,input:not([type="hidden"]),select,textarea,summary,[contenteditable=""],[contenteditable="true"],[tabindex]';

const isTabbable = (el: Element): el is HTMLElement => {
  if (!(el instanceof HTMLElement) || !el.matches(FOCUSABLE)) return false;
  if ((el as HTMLButtonElement).disabled || el.inert) return false;
  if (el.tabIndex < 0) return false;
  return el.checkVisibility?.({ visibilityProperty: true }) ?? true;
};

/**
 * Ordered list of tabbable elements under `root`, walking the *flat* tree:
 * through open shadow roots and into slotted light-DOM content. This is what a focus trap needs
 * and what querySelectorAll cannot give you.
 */
export function tabbables(root: Element | ShadowRoot): HTMLElement[] {
  const out: HTMLElement[] = [];
  const walk = (node: Element | ShadowRoot): void => {
    const children: Element[] =
      node instanceof HTMLSlotElement
        ? node.assignedElements({ flatten: true })
        : node instanceof Element && node.shadowRoot
          ? [...node.shadowRoot.children]
          : [...node.children];
    for (const child of children) {
      if (isTabbable(child)) out.push(child);
      walk(child);
    }
  };
  if (root instanceof Element && isTabbable(root)) out.push(root);
  walk(root);
  return out;
}

/** Focus the first tabbable element (or the fallback). */
export function focusFirst(root: Element | ShadowRoot, fallback?: HTMLElement): boolean {
  const target = tabbables(root)[0] ?? fallback;
  target?.focus();
  return Boolean(target);
}
