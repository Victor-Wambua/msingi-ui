export type Placement = 'top' | 'bottom' | 'start' | 'end';

export interface PopupOptions {
  placement?: Placement;
  gap?: number;
  /** Match the popup's minimum width to the anchor. */
  matchWidth?: boolean;
  /** Align to the start edge of the anchor (default) or centre on it. */
  align?: 'start' | 'center';
}

/**
 * Position a `popover` element next to an anchor using fixed coordinates, flipping when it would
 * overflow the viewport. Content lives in the top layer, so it is never clipped by an
 * `overflow: hidden` ancestor. Returns the placement actually used.
 */
export function positionPopup(anchor: Element, popup: HTMLElement, opts: PopupOptions = {}): Placement {
  const { gap = 6, matchWidth = false, align = 'start' } = opts;
  const rect = anchor.getBoundingClientRect();
  const rtl = getComputedStyle(anchor).direction === 'rtl';
  popup.style.minWidth = matchWidth ? `${rect.width}px` : '';
  popup.style.maxWidth = `min(32rem, calc(100vw - 16px))`;
  const { width: pw, height: ph } = popup.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  let placement = opts.placement ?? 'bottom';

  const space = {
    top: rect.top - gap,
    bottom: vh - rect.bottom - gap,
    start: (rtl ? vw - rect.right : rect.left) - gap,
    end: (rtl ? rect.left : vw - rect.right) - gap,
  };
  const need = placement === 'top' || placement === 'bottom' ? ph : pw;
  const opposite = { top: 'bottom', bottom: 'top', start: 'end', end: 'start' } as const;
  if (space[placement] < need && space[opposite[placement]] > space[placement])
    placement = opposite[placement];

  let top: number;
  let left: number;
  if (placement === 'top' || placement === 'bottom') {
    top = placement === 'bottom' ? rect.bottom + gap : rect.top - gap - ph;
    left = align === 'center' ? rect.left + rect.width / 2 - pw / 2 : rtl ? rect.right - pw : rect.left;
  } else {
    top = align === 'center' ? rect.top + rect.height / 2 - ph / 2 : rect.top;
    const physicalRight = (placement === 'end') !== rtl;
    left = physicalRight ? rect.right + gap : rect.left - gap - pw;
  }
  left = Math.max(8, Math.min(left, vw - pw - 8));
  top = Math.max(8, Math.min(top, vh - ph - 8));
  popup.style.position = 'fixed';
  popup.style.inset = 'auto';
  popup.style.margin = '0';
  popup.style.top = `${Math.round(top)}px`;
  popup.style.left = `${Math.round(left)}px`;
  popup.dataset.placement = placement;
  return placement;
}

export function showPopup(popup: HTMLElement): void {
  if (!popup.matches(':popover-open')) popup.showPopover();
}
export function hidePopup(popup: HTMLElement): void {
  if (popup.matches(':popover-open')) popup.hidePopover();
}
