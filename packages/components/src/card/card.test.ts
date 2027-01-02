import { afterEach, describe, expect, it } from 'vitest';
import './card.js';
import type { LmCard } from './card.js';

function createCard(): LmCard {
  const card = document.createElement('lm-card') as LmCard;
  document.body.append(card);
  return card;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-card', () => {
  it('renders the base and every slot', async () => {
    const card = createCard();
    card.innerHTML = `
      <img slot="media" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
      <h2 slot="header">Account</h2>
      <p>Body</p>
      <button slot="footer">Open</button>
    `;
    await card.updateComplete;

    const root = card.shadowRoot;
    expect(root?.querySelector('[part="base"]')).not.toBeNull();
    for (const name of ['media', 'header', 'footer']) {
      expect(root?.querySelector(`slot[name="${name}"]`)).not.toBeNull();
    }
    expect(root?.querySelector('slot:not([name])')).not.toBeNull();
  });

  it('defaults to the default variant and reflects changes', async () => {
    const card = createCard();
    await card.updateComplete;
    expect(card.variant).toBe('default');

    card.variant = 'elevated';
    await card.updateComplete;
    expect(card.getAttribute('variant')).toBe('elevated');
  });
  it('exposes kanban item state, label and built-in drag handle', async () => {
    const card = createCard();
    card.value = 'task-1';
    card.label = 'Write release notes';
    card.disabled = true;
    card.selected = true;
    card.dragHandle = true;
    card.innerHTML = `
      <h3 slot="header">Write release notes</h3>
      <button slot="actions" type="button">Edit</button>
      <p>Body</p>
    `;
    await card.updateComplete;
    await card.updateComplete;

    expect(card.value).toBe('task-1');
    expect(card.getAttribute('value')).toBe('task-1');
    expect(card.getAttribute('aria-label')).toBe('Write release notes');
    expect(card.getAttribute('aria-disabled')).toBe('true');
    expect(card.getAttribute('aria-current')).toBe('true');
    expect(card.text).toContain('Write release notes');
    const root = card.shadowRoot;
    expect(root?.querySelector('slot[name="actions"]')).not.toBeNull();
    expect(root?.querySelector('[part="drag-handle"]')?.hasAttribute('hidden')).toBe(false);
    expect(root?.querySelector('[part="header"]')).not.toBeNull();

    card.dragging = true;
    card.disabled = false;
    card.selected = false;
    card.label = '';
    await card.updateComplete;
    expect(card.hasAttribute('dragging')).toBe(true);
    expect(card.getAttribute('aria-disabled')).toBeNull();
    expect(card.getAttribute('aria-current')).toBeNull();
    expect(card.hasAttribute('aria-label')).toBe(false);
  });

  it('tracks slotted regions through slotchange', async () => {
    const card = createCard();
    card.innerHTML = `
      <img slot="media" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
      <span slot="header">Header</span>
      <button slot="actions" type="button">Edit</button>
      <span slot="footer">Footer</span>
      <p>Body</p>
    `;
    await card.updateComplete;
    const root = card.shadowRoot;
    const slots = [...(root?.querySelectorAll<HTMLSlotElement>('slot') ?? [])];
    for (const slot of slots) slot.dispatchEvent(new Event('slotchange'));
    await card.updateComplete;
    const base = root?.querySelector('[part="base"]');
    expect(base?.classList.contains('has-media')).toBe(true);
    expect(base?.classList.contains('has-header')).toBe(true);
    expect(base?.classList.contains('has-footer')).toBe(true);

    card.replaceChildren();
    for (const slot of slots) slot.dispatchEvent(new Event('slotchange'));
    await card.updateComplete;
    expect(base?.classList.contains('has-media')).toBe(false);
    expect(base?.classList.contains('has-header')).toBe(false);
    expect(base?.classList.contains('has-footer')).toBe(false);

    (card as unknown as { handleSlotChange(event: Event): void }).handleSlotChange({
      target: { name: 'other', assignedNodes: () => [] },
    } as unknown as Event);
  });

  it('falls back from label to text content and value', async () => {
    const card = createCard();
    card.value = 'card-1';
    card.textContent = '  Body  ';
    expect(card.text).toBe('Body');

    Object.defineProperty(card, 'textContent', { configurable: true, value: null });
    expect(card.text).toBe('card-1');
  });
});
