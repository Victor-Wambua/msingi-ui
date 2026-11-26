import { afterEach, describe, expect, it } from 'vitest';
import '../src/components/button';
import type { MsiButton } from '../src/components/button';
import { axeRun, formatViolations, mount } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('msi-button', () => {
  it('renders a native button in the shadow root', () => {
    const el = mount('<msi-button>Save</msi-button>').firstElementChild as MsiButton;
    expect(el.control.tagName).toBe('BUTTON');
    expect(el.control.type).toBe('button');
  });

  it('forwards aria-label to the inner button', () => {
    const el = mount('<msi-button aria-label="Close dialog">x</msi-button>').firstElementChild as MsiButton;
    expect(el.control.getAttribute('aria-label')).toBe('Close dialog');
  });
});

describe('msi-button axe', () => {
  it('has no violations across states', async () => {
    const host = mount(`
      <msi-button>Save</msi-button>
      <msi-button variant="accent">Accent</msi-button>
      <msi-button variant="outline" disabled>Disabled</msi-button>
      <msi-button loading>Loading</msi-button>
      <msi-button aria-label="Close" icon-only>x</msi-button>
      <msi-button href="#a">Link</msi-button>`);
    const v = await axeRun(host);
    expect(v, formatViolations(v)).toEqual([]);
  });
});
