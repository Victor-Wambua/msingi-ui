// Negative controls: prove the axe harness can fail, including inside shadow roots, so that
// "0 violations" elsewhere in the suite means something.
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../src/index';
import { axeRun, mount } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('axe harness negative controls', () => {
  it('flags a nameless native button', async () => {
    const v = await axeRun(mount('<button></button>'));
    expect(v.map((x) => x.id)).toContain('button-name');
  });

  it('pierces shadow roots: a label-less msi-field is reported', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const v = await axeRun(mount('<msi-field></msi-field>'));
    expect(v.map((x) => x.id)).toContain('label');
  });

  it('warns in the console when a form control has no label', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mount('<msi-select></msi-select>');
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]?.[0])).toContain('no label');
  });

  it('flags insufficient contrast inside shadow DOM', async () => {
    const host = mount('<div id="h"></div>');
    host.querySelector('#h')!.attachShadow({ mode: 'open' }).innerHTML =
      '<p style="color:#bbb;background:#fff">Pale text</p>';
    const v = await axeRun(host);
    expect(v.map((x) => x.id)).toContain('color-contrast');
  });
});
