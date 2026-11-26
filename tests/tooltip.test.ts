import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/button';
import '../src/components/tooltip';
import type { MsiTooltip } from '../src/components/tooltip';
import { axeRun, formatViolations, mount, until, wait } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('msi-tooltip', () => {
  it('wires the trigger to the tooltip with aria-describedby and role=tooltip', () => {
    const t = mount('<msi-tooltip text="Saves a draft"><button>Save</button></msi-tooltip>')
      .firstElementChild as MsiTooltip;
    const content = t.querySelector('[slot=content]')!;
    expect(content.getAttribute('role')).toBe('tooltip');
    expect(t.trigger!.getAttribute('aria-describedby')).toBe(content.id);
  });

  it('works with a custom-element trigger (description reaches the inner button)', () => {
    const t = mount('<msi-tooltip text="Saves a draft"><msi-button>Save</msi-button></msi-tooltip>')
      .firstElementChild as MsiTooltip;
    const inner = t.trigger!.shadowRoot!.querySelector('button') as HTMLButtonElement;
    expect(inner.ariaDescribedByElements?.[0]?.textContent).toBe('Saves a draft');
  });

  it('shows on keyboard focus and hides on blur', async () => {
    const t = mount(
      '<button id="x">before</button><msi-tooltip text="Tip"><button>Save</button></msi-tooltip>',
    ).querySelector('msi-tooltip') as MsiTooltip;
    await userEvent.tab();
    await userEvent.tab();
    expect(t.isOpen).toBe(true);
    await userEvent.tab();
    expect(t.isOpen).toBe(false);
  });

  it('shows after the hover delay and hides when the pointer leaves', async () => {
    const host = mount(
      '<msi-tooltip text="Tip" delay="50"><button>Save</button></msi-tooltip><button id="other">other</button>',
    );
    const t = host.firstElementChild as MsiTooltip;
    await userEvent.hover(t.trigger!);
    expect(t.isOpen).toBe(false);
    await until(() => t.isOpen);
    await userEvent.hover(host.querySelector('#other')!);
    await until(() => !t.isOpen);
  });

  it('is dismissible with Escape without moving focus (WCAG 1.4.13)', async () => {
    const t = mount('<msi-tooltip text="Tip"><button>Save</button></msi-tooltip>')
      .firstElementChild as MsiTooltip;
    await userEvent.tab();
    expect(t.isOpen).toBe(true);
    await userEvent.keyboard('{Escape}');
    expect(t.isOpen).toBe(false);
    expect(document.activeElement).toBe(t.trigger);
  });

  it('stays open while the pointer is over the tooltip itself (hoverable)', async () => {
    const t = mount('<msi-tooltip text="Tip" delay="0"><button>Save</button></msi-tooltip>')
      .firstElementChild as MsiTooltip;
    t.show();
    const bubble = t.shadowRoot!.querySelector('.bubble') as HTMLElement;
    t.dispatchEvent(new PointerEvent('pointerleave'));
    bubble.dispatchEvent(new PointerEvent('pointerenter'));
    await wait(250);
    expect(t.isOpen).toBe(true);
  });

  it('has no axe violations while shown', async () => {
    const host = mount('<msi-tooltip text="Saves a draft"><msi-button>Save</msi-button></msi-tooltip>');
    (host.firstElementChild as MsiTooltip).show();
    const v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
