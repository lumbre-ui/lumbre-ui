import { afterEach, describe, expect, it } from 'vitest';
import './accordion.js';
import '../details/details.js';
import type { LmAccordion } from './accordion.js';
import type { LmDetails } from '../details/details.js';

function createAccordion(multiple = false): {
  accordion: LmAccordion;
  items: LmDetails[];
} {
  const accordion = document.createElement('lm-accordion') as LmAccordion;
  accordion.multiple = multiple;
  accordion.innerHTML = `
    <lm-details label="First"><p>First body</p></lm-details>
    <lm-details label="Second"><p>Second body</p></lm-details>
    <lm-details label="Third" disabled><p>Third body</p></lm-details>
  `;
  document.body.append(accordion);
  return {
    accordion,
    items: [...accordion.querySelectorAll('lm-details')] as LmDetails[],
  };
}

function summary(item: LmDetails | undefined): HTMLElement | null {
  return item?.shadowRoot?.querySelector<HTMLElement>('summary') ?? null;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-details inside lm-accordion', () => {
  it('toggles with the native summary', async () => {
    const { items } = createAccordion();
    const item = items[0]!;
    await item.updateComplete;

    summary(item)?.click();
    await item.updateComplete;

    expect(item.open).toBe(true);
    expect(item.shadowRoot?.querySelector('details')?.open).toBe(true);
  });

  it('does not toggle when disabled', async () => {
    const { items } = createAccordion();
    const item = items[2]!;
    await item.updateComplete;

    summary(item)?.focus();
    summary(item)?.click();
    await item.updateComplete;

    expect(item.open).toBe(false);
  });
});

describe('lm-accordion', () => {
  it('keeps a single open item by default', async () => {
    const { items } = createAccordion();
    await Promise.all(items.map((item) => item.updateComplete));

    items[0]!.open = true;
    items[0]!.dispatchEvent(
      new CustomEvent('lm-toggle', { detail: { open: true }, bubbles: true, composed: true }),
    );
    await items[0]!.updateComplete;
    items[1]!.open = true;
    items[1]!.dispatchEvent(
      new CustomEvent('lm-toggle', { detail: { open: true }, bubbles: true, composed: true }),
    );
    await items[1]!.updateComplete;
    await items[0]!.updateComplete;

    expect(items[1]!.open).toBe(true);
    expect(items[0]!.open).toBe(false);
  });

  it('allows several open items in multiple mode', async () => {
    const { items } = createAccordion(true);
    await Promise.all(items.map((item) => item.updateComplete));

    items[0]!.open = true;
    items[1]!.open = true;
    await Promise.all([items[0]!.updateComplete, items[1]!.updateComplete]);

    expect(items[0]!.open).toBe(true);
    expect(items[1]!.open).toBe(true);
  });

  it('closes extra items when switching back to single mode', async () => {
    const { accordion, items } = createAccordion(true);
    await Promise.all(items.map((item) => item.updateComplete));
    items[0]!.open = true;
    items[1]!.open = true;
    await Promise.all(items.map((item) => item.updateComplete));

    accordion.multiple = false;
    await accordion.updateComplete;
    await Promise.all(items.map((item) => item.updateComplete));

    expect(items[0]!.open).toBe(true);
    expect(items[1]!.open).toBe(false);
  });

  it('moves focus with Arrow, Home and End and skips disabled items', async () => {
    const { accordion, items } = createAccordion();
    await Promise.all(items.map((item) => item.updateComplete));
    items[0]!.focusSummary();

    const press = (item: LmDetails, key: string) => {
      summary(item)?.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, composed: true }),
      );
    };

    press(items[0]!, 'ArrowDown');
    expect(items[1]!.shadowRoot?.activeElement).toBe(summary(items[1]));
    press(items[1]!, 'End');
    expect(items[1]!.shadowRoot?.activeElement).toBe(summary(items[1]));
    press(items[1]!, 'Home');
    expect(items[0]!.shadowRoot?.activeElement).toBe(summary(items[0]));
    expect(accordion.items).toHaveLength(3);
  });

  it('marks only the last detail as last', async () => {
    const { accordion, items } = createAccordion();
    await Promise.all(items.map((item) => item.updateComplete));
    await accordion.updateComplete;

    expect(items[0]!.hasAttribute('last')).toBe(false);
    expect(items[2]!.hasAttribute('last')).toBe(true);
  });

  it('marks the last child and removes listeners on disconnect', async () => {
    const { accordion, items } = createAccordion();
    await Promise.all(items.map((item) => item.updateComplete));
    await accordion.updateComplete;

    expect(items[0]?.hasAttribute('last')).toBe(false);
    expect(items[2]?.hasAttribute('last')).toBe(true);

    accordion.remove();
    items[0]?.dispatchEvent(
      new CustomEvent('lm-toggle', { bubbles: true, detail: { open: true } }),
    );
    await items[0]!.updateComplete;
    expect(items[0]?.open).toBe(false);
  });

  it('ignores toggle events without detail or from outside direct children', async () => {
    const { accordion } = createAccordion();
    await accordion.updateComplete;

    accordion.dispatchEvent(new CustomEvent('lm-toggle', { bubbles: true }));
    const wrapper = document.createElement('div');
    const foreign = document.createElement('lm-details');
    wrapper.append(foreign);
    accordion.append(wrapper);
    foreign.dispatchEvent(new CustomEvent('lm-toggle', { bubbles: true, detail: { open: true } }));
    await accordion.updateComplete;
    expect(foreign.hasAttribute('open')).toBe(false);
  });

  it('ignores non-details children when computing its items', async () => {
    const { accordion, items } = createAccordion();
    const note = document.createElement('p');
    note.textContent = 'Note';
    accordion.append(note);
    await accordion.updateComplete;

    expect(accordion.items).toEqual(items);
    expect(items[2]?.hasAttribute('last')).toBe(true);

    Object.defineProperty(accordion, 'children', { configurable: true, value: undefined });
    try {
      expect(accordion.items).toEqual([]);
    } finally {
      delete (accordion as { children?: HTMLCollection }).children;
    }
  });
});
