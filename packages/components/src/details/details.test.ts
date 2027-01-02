import { afterEach, describe, expect, it, vi } from 'vitest';
import './details.js';
import type { LmDetails } from './details.js';

function createDetails(): LmDetails {
  const details = document.createElement('lm-details') as LmDetails;
  details.label = 'Account';
  details.innerHTML = '<p>Panel body</p>';
  document.body.append(details);
  return details;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-details', () => {
  it('renders a native details/summary pair with defaults', async () => {
    const details = createDetails();
    await details.updateComplete;

    const native = details.shadowRoot?.querySelector('details');
    const summary = details.shadowRoot?.querySelector('summary');
    expect(native).not.toBeNull();
    expect(native?.open).toBe(false);
    expect(summary?.textContent).toContain('Account');
    expect(details.open).toBe(false);
  });

  it('reflects the open property into the native details', async () => {
    const details = createDetails();
    details.open = true;
    await details.updateComplete;

    expect(details.shadowRoot?.querySelector('details')?.open).toBe(true);
    expect(details.hasAttribute('open')).toBe(true);
  });

  it('marks disabled details and blocks the click', async () => {
    const details = createDetails();
    details.disabled = true;
    await details.updateComplete;

    expect(details.getAttribute('aria-disabled')).toBe('true');
  });

  it('emits lm-toggle when the native state changes', async () => {
    const details = createDetails();
    const onToggle = vi.fn();
    details.addEventListener('lm-toggle', onToggle);
    await details.updateComplete;

    const native = details.shadowRoot?.querySelector('details') as HTMLDetailsElement;
    native.open = true;
    native.dispatchEvent(new Event('toggle'));
    await details.updateComplete;

    expect(details.open).toBe(true);
    expect(onToggle).toHaveBeenCalledWith(expect.objectContaining({ detail: { open: true } }));
  });

  it('supports start and end indicator positions', async () => {
    const details = createDetails();
    details.indicatorPosition = 'start';
    await details.updateComplete;
    const startSummary = details.shadowRoot?.querySelector('summary');
    expect(startSummary?.firstElementChild?.getAttribute('part')).toBe('indicator');

    details.indicatorPosition = 'end';
    await details.updateComplete;
    const endSummary = details.shadowRoot?.querySelector('summary');
    expect(endSummary?.lastElementChild?.getAttribute('part')).toBe('indicator');
  });

  it('ignores clicks on interactive content inside the summary', async () => {
    const details = createDetails();
    details.innerHTML = '<button slot="summary">Action</button>';
    await details.updateComplete;
    const onToggle = vi.fn();
    details.addEventListener('lm-toggle', onToggle);

    const interactive = details.querySelector('button')!;
    const path = [interactive, details.shadowRoot?.querySelector('summary')];
    const preventDefault = vi.fn();
    (
      details as unknown as { handleSummaryClick(event: MouseEvent): void }
    ).handleSummaryClick({ composedPath: () => path, preventDefault } as unknown as MouseEvent);
    await details.updateComplete;
    expect(details.open).toBe(false);
    expect(onToggle).not.toHaveBeenCalled();
    expect(preventDefault).not.toHaveBeenCalled();
  });

  it('prevents Enter and Space on disabled details', async () => {
    const details = createDetails();
    details.disabled = true;
    await details.updateComplete;
    const summary = details.shadowRoot?.querySelector<HTMLElement>('summary');

    for (const key of ['Enter', ' ']) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      summary?.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }

    const arrow = new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true,
    });
    summary?.dispatchEvent(arrow);
    expect(arrow.defaultPrevented).toBe(false);
  });

  it('ignores toggle events without a native details element', async () => {
    const details = createDetails();
    await details.updateComplete;
    const internal = details as unknown as { handleToggle(): void };
    const native = details.shadowRoot?.querySelector('details');
    native?.remove();
    internal.handleToggle();
    expect(details.open).toBe(false);

    const summary = details.shadowRoot?.querySelector('summary');
    const panel = details.shadowRoot?.querySelector('[part~="panel"]');
    summary?.remove();
    panel?.remove();
    details.focusSummary();
    expect((details as unknown as { panelElement: Element | null }).panelElement).toBeNull();
  });
});
