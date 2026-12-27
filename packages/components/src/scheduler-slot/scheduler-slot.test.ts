import { afterEach, describe, expect, it } from 'vitest';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { LmSchedulerSlot } from './scheduler-slot.js';
import type { SchedulerSlot } from '../scheduler/scheduler-types.js';

function createSlot(overrides: Partial<LmSchedulerSlot> = {}): LmSchedulerSlot {
  const element = document.createElement('lm-scheduler-slot') as LmSchedulerSlot;
  element.locale = 'en-US';
  element.timeZone = 'UTC';
  Object.assign(element, overrides);
  document.body.append(element);
  return element;
}

const slot: SchedulerSlot = {
  id: 'booking-1',
  start: '2026-12-20T09:00:00Z',
  end: '2026-12-20T09:30:00Z',
  resourceId: 'room-a',
  status: 'available',
  title: 'Open booking',
  metadata: { price: 40 },
};

afterEach(async () => {
  document.body.replaceChildren();
  await configureLumbreLocalization({ locale: 'en' });
});

describe('lm-scheduler-slot', () => {
  it('registers the element and renders status, localized time and accessible name', async () => {
    expect(customElements.get('lm-scheduler-slot')).toBe(LmSchedulerSlot);
    const element = createSlot({ slot });
    await element.updateComplete;

    const base = element.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    expect(base?.getAttribute('role')).toBe('group');
    expect(base?.dataset.status).toBe('available');
    expect(base?.dataset.tone).toBe('success');
    expect(base?.hasAttribute('data-tone-explicit')).toBe(false);
    expect(element.shadowRoot?.querySelector('[part="label"]')?.textContent).toBe('Open booking');
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Available',
    );
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain('✓');
    expect(base?.getAttribute('aria-label')).toBe(
      'Open booking · Available · 9:00 AM – 9:30 AM · room-a',
    );
    expect(slot.status).toBe('available');
  });

  it('renders unavailable and pending states with derived tones and fallback labels', async () => {
    const unavailable = createSlot({
      slot: {
        id: 'blocked',
        start: '2026-12-20T10:00:00Z',
        end: '2026-12-20T10:30:00Z',
        status: 'unavailable',
      },
    });
    const pending = createSlot({
      slot: {
        id: 'pending',
        start: '2026-12-20T11:00:00Z',
        end: '2026-12-20T11:30:00Z',
        status: 'pending',
        tone: 'neutral',
      },
    });
    await Promise.all([unavailable.updateComplete, pending.updateComplete]);

    expect(
      unavailable.shadowRoot?.querySelector<HTMLElement>('[part="base"]')?.dataset.status,
    ).toBe('unavailable');
    expect(unavailable.shadowRoot?.querySelector<HTMLElement>('[part="base"]')?.dataset.tone).toBe(
      'danger',
    );
    expect(unavailable.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Unavailable',
    );
    expect(unavailable.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain('×');
    expect(unavailable.shadowRoot?.querySelector('[part="label"]')?.textContent?.trim()).toBe('');

    expect(pending.shadowRoot?.querySelector<HTMLElement>('[part="base"]')?.dataset.tone).toBe(
      'neutral',
    );
    expect(
      pending.shadowRoot
        ?.querySelector<HTMLElement>('[part="base"]')
        ?.hasAttribute('data-tone-explicit'),
    ).toBe(true);
    expect(pending.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain('Pending');
    expect(pending.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain('…');
    expect(
      pending.shadowRoot?.querySelector<HTMLElement>('[part="base"]')?.getAttribute('aria-label'),
    ).toContain('Pending');
  });

  it('localizes status labels and composes custom label content', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    const element = createSlot({
      locale: '',
      slot: {
        id: 'booking-2',
        start: '2026-12-20T09:00:00Z',
        end: '2026-12-20T09:30:00Z',
        status: 'available',
      },
    });
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Disponible',
    );

    element.slot = { ...element.slot, status: 'unavailable' };
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'No disponible',
    );

    element.slot = { ...element.slot, status: 'pending' };
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="status"]')?.textContent).toContain(
      'Pendiente',
    );

    const custom = document.createElement('span');
    custom.textContent = 'Maintenance window';
    element.append(custom);
    await element.updateComplete;
    const labelSlot = element.shadowRoot?.querySelector<HTMLSlotElement>('[part="label"] slot');
    expect(labelSlot?.assignedElements()[0]).toBe(custom);
  });

  it('reflects selected state through markup and current semantics', async () => {
    const element = createSlot({ slot });
    await element.updateComplete;
    const base = element.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    expect(element.hasAttribute('selected')).toBe(false);
    expect(base?.hasAttribute('data-selected')).toBe(false);
    expect(base?.getAttribute('aria-current')).toBeNull();

    element.selected = true;
    await element.updateComplete;
    expect(element.hasAttribute('selected')).toBe(true);
    expect(base?.hasAttribute('data-selected')).toBe(true);
    expect(base?.getAttribute('aria-current')).toBe('true');
  });

  it('applies color cues, validates colors and handles missing data', async () => {
    const element = createSlot({
      slot: { ...slot, color: '#112233' },
      cues: true,
    });
    await element.updateComplete;
    const base = element.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    expect(base?.hasAttribute('data-cues')).toBe(true);
    expect(base?.getAttribute('style')).toContain('--lm-scheduler-slot-accent: #112233');
    expect(element.hasAttribute('cues')).toBe(true);

    element.slot = { ...slot, color: 'red; color: blue' };
    await element.updateComplete;
    expect(
      element.shadowRoot?.querySelector<HTMLElement>('[part="base"]')?.getAttribute('style'),
    ).toBeNull();

    element.slot = null;
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="base"][data-empty]')).not.toBeNull();
  });
});
