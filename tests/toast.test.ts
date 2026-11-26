import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../src/components/toast';
import { type MsiToast, toast } from '../src/components/toast';
import { axeRun, deepActive, formatViolations, mount, until, wait } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

const region = () => mount('<msi-toast></msi-toast>').firstElementChild as MsiToast;
const polite = (r: MsiToast) => r.shadowRoot!.querySelector('[role=status]')!;
const assertive = (r: MsiToast) => r.shadowRoot!.querySelector('[role=alert]')!;

describe('msi-toast', () => {
  it('has persistent polite and assertive live regions inside a labelled region', () => {
    const r = region();
    expect(r.shadowRoot!.querySelector('[role=region]')!.getAttribute('aria-label')).toBe('Notifications');
    expect(polite(r).isConnected && assertive(r).isConnected).toBe(true);
  });

  it('routes info/success to the polite region and errors to the assertive one', () => {
    const r = region();
    r.show({ message: 'Saved', variant: 'success' });
    r.show({ message: 'Payment failed', variant: 'error' });
    expect(polite(r).textContent).toContain('Saved');
    expect(polite(r).textContent).not.toContain('Payment failed');
    expect(assertive(r).textContent).toContain('Payment failed');
  });

  it('auto-dismisses after the duration and emits msi-toast-dismiss', async () => {
    const r = region();
    const reasons: string[] = [];
    r.addEventListener('msi-toast-dismiss', (e) => reasons.push((e as CustomEvent).detail.reason));
    r.show({ message: 'Hi', duration: 80 });
    expect(r.count).toBe(1);
    await until(() => r.count === 0);
    expect(reasons).toEqual(['timeout']);
  });

  it('pauses the timer while hovered and resumes with the remaining time', async () => {
    const r = region();
    r.show({ message: 'Hover me', duration: 300 });
    const t = polite(r).querySelector('.toast') as HTMLElement;
    const live = r.shadowRoot!.querySelector('[role=region]')!;
    await wait(100);
    live.dispatchEvent(new PointerEvent('pointerenter'));
    expect(r.paused).toBe(true);
    await wait(500); // well past the original duration
    expect(r.count).toBe(1);
    expect(t.isConnected).toBe(true);
    live.dispatchEvent(new PointerEvent('pointerleave'));
    await until(() => r.count === 0, 1500);
  });

  it('pauses while focus is inside the region', async () => {
    const r = region();
    r.show({ message: 'Focus me', duration: 200 });
    const dismiss = r.shadowRoot!.querySelector(
      'button[aria-label="Dismiss notification"]',
    ) as HTMLButtonElement;
    dismiss.focus();
    await wait(450);
    expect(r.count).toBe(1);
    dismiss.blur();
    await until(() => r.count === 0, 1500);
  });

  it('errors and toasts with actions stay until dismissed by default', async () => {
    const r = region();
    r.show({ message: 'Boom', variant: 'error' });
    r.show({ message: 'Deleted', action: { label: 'Undo', onClick: () => {} } });
    await wait(250);
    expect(r.count).toBe(2);
  });

  it('runs the action callback and dismisses', async () => {
    const r = region();
    let undone = 0;
    r.show({ message: 'Deleted', action: { label: 'Undo', onClick: () => undone++ } });
    await userEvent.click(r.shadowRoot!.querySelector('button.action')!);
    expect(undone).toBe(1);
    expect(r.count).toBe(0);
  });

  it('dismisses with the close button', async () => {
    const r = region();
    r.show({ message: 'x', duration: 0 });
    await userEvent.click(r.shadowRoot!.querySelector('button[aria-label="Dismiss notification"]')!);
    expect(r.count).toBe(0);
  });

  it('F8 moves focus into the toast region', async () => {
    const r = region();
    r.show({ message: 'x', duration: 0 });
    await userEvent.keyboard('{F8}');
    expect(deepActive()).toBe(r.shadowRoot!.querySelector('[role=region]'));
  });

  it('caps the number of visible toasts', () => {
    const r = mount('<msi-toast max="2"></msi-toast>').firstElementChild as MsiToast;
    for (const n of ['a', 'b', 'c']) r.show({ message: n, duration: 0 });
    expect(r.count).toBe(2);
    expect(polite(r).textContent).not.toContain('a');
  });

  it('toast() creates a region on demand and escapes text', () => {
    toast('<img src=x onerror=alert(1)>', { duration: 0 });
    const r = document.querySelector('msi-toast') as MsiToast;
    expect(polite(r).querySelector('img')).toBeNull();
    expect(polite(r).textContent).toContain('<img');
  });

  it('has no axe violations with every variant visible', async () => {
    const r = region();
    for (const v of ['info', 'success', 'warning', 'error'] as const)
      r.show({ title: v, message: `A ${v} message`, variant: v, duration: 0 });
    r.show({ message: 'With action', action: { label: 'Undo', onClick: () => {} } });
    const v = await axeRun(r);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
