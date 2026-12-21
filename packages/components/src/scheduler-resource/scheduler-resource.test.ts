import { afterEach, describe, expect, it } from 'vitest';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import { LmSchedulerResource } from './scheduler-resource.js';
import type { SchedulerResource } from '../scheduler/scheduler-types.js';

function createResource(overrides: Partial<LmSchedulerResource> = {}): LmSchedulerResource {
  const element = document.createElement('lm-scheduler-resource') as LmSchedulerResource;
  Object.assign(element, overrides);
  document.body.append(element);
  return element;
}

afterEach(async () => {
  document.body.replaceChildren();
  await configureLumbreLocalization({ locale: 'en' });
});

describe('lm-scheduler-resource', () => {
  it('registers the element and renders a controlled resource heading and body slot', async () => {
    expect(customElements.get('lm-scheduler-resource')).toBe(LmSchedulerResource);
    const resource: SchedulerResource = {
      id: 'room-a',
      title: 'Room A',
      subtitle: 'Second floor',
      tone: 'success',
      metadata: { capacity: 4 },
    };
    const element = createResource({ resource });
    const body = document.createElement('p');
    body.textContent = 'Lane content';
    element.append(body);
    await element.updateComplete;

    const base = element.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    expect(base?.getAttribute('role')).toBe('group');
    expect(base?.getAttribute('aria-label')).toBe('Room A');
    expect(base?.dataset.tone).toBe('success');
    expect(element.shadowRoot?.querySelector('[part="header"]')).not.toBeNull();
    expect(element.shadowRoot?.querySelector('[part="title"]')?.textContent).toBe('Room A');
    expect(element.shadowRoot?.querySelector('[part="subtitle"]')?.textContent).toBe(
      'Second floor',
    );
    expect(
      element.shadowRoot
        ?.querySelector<HTMLSlotElement>('[part="body"] slot')
        ?.assignedElements()[0],
    ).toBe(body);
    expect(resource).toEqual({
      id: 'room-a',
      title: 'Room A',
      subtitle: 'Second floor',
      tone: 'success',
      metadata: { capacity: 4 },
    });
  });

  it('uses a localized fallback when no resource is provided and follows locale changes', async () => {
    const element = createResource();
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="title"]')?.textContent).toBe('Resource');
    expect(element.shadowRoot?.querySelector('[part="subtitle"]')).toBeNull();

    await configureLumbreLocalization({ locale: 'es' });
    await element.updateComplete;
    expect(element.shadowRoot?.querySelector('[part="title"]')?.textContent).toBe('Recurso');
  });

  it('lets a header slot replace the resource heading and subtitle', async () => {
    const element = createResource({
      resource: { id: 'team', title: 'Team', subtitle: 'Ignored' },
    });
    const heading = document.createElement('h3');
    heading.slot = 'header';
    heading.textContent = 'Support team';
    element.append(heading);
    await element.updateComplete;

    const slot = element.shadowRoot?.querySelector<HTMLSlotElement>('slot[name="header"]');
    expect(slot?.assignedElements()[0]).toBe(heading);
    expect(slot?.assignedElements()).toHaveLength(1);
    expect(element.textContent).toContain('Support team');
    expect(
      element.shadowRoot?.querySelector<HTMLElement>('[part="base"]')?.getAttribute('aria-label'),
    ).toBe('Support team');
  });

  it('applies an explicit color, tone cues and rejects unsafe colors', async () => {
    const element = createResource({
      resource: {
        id: 'room-b',
        title: 'Room B',
        tone: 'warning',
        color: 'var(--lm-color-warning)',
      },
      cues: true,
    });
    await element.updateComplete;
    const base = element.shadowRoot?.querySelector<HTMLElement>('[part="base"]');
    expect(base?.hasAttribute('data-cues')).toBe(true);
    expect(base?.getAttribute('style')).toContain(
      '--lm-scheduler-resource-custom: var(--lm-color-warning)',
    );
    expect(element.hasAttribute('cues')).toBe(true);

    element.resource = { id: 'bad', title: 'Bad', color: 'red; background: black' };
    await element.updateComplete;
    expect(
      element.shadowRoot?.querySelector<HTMLElement>('[part="base"]')?.getAttribute('style'),
    ).toBeNull();
  });
});
