import { afterEach, describe, expect, it, vi } from 'vitest';
import './option.js';
import type { LmOption } from './option.js';

function createOption(): LmOption {
  const option = document.createElement('lm-option') as LmOption;
  document.body.append(option);
  return option;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-option', () => {
  it('exposes the shared value, label and disabled contract', async () => {
    const option = createOption();
    option.value = 'ada';
    option.label = 'Ada Lovelace';
    option.disabled = true;
    await option.updateComplete;

    expect(option.value).toBe('ada');
    expect(option.label).toBe('Ada Lovelace');
    expect(option.disabled).toBe(true);
    expect(option.text).toBe('Ada Lovelace');
  });

  it('falls back to text content and value', async () => {
    const option = createOption();
    option.value = 'value';
    option.textContent = 'Visible content';
    await option.updateComplete;

    expect(option.text).toBe('Visible content');

    option.textContent = '';
    expect(option.text).toBe('value');
  });

  it('renders the media, label, description and actions slots', async () => {
    const option = createOption();
    option.innerHTML = `
      <span slot="media">M</span>
      <span slot="label">Ada</span>
      <span slot="description">ada@example.com</span>
      <button slot="actions" type="button">Rename</button>
    `;
    await option.updateComplete;

    expect(option.shadowRoot?.querySelector('slot[name="media"]')).not.toBeNull();
    expect(option.shadowRoot?.querySelector('slot[name="label"]')).not.toBeNull();
    expect(option.shadowRoot?.querySelector('slot[name="description"]')).not.toBeNull();
    expect(option.shadowRoot?.querySelector('slot[name="actions"]')).not.toBeNull();
    expect(option.hasAttribute('has-actions')).toBe(true);
    expect(option.text).toBe('M Ada ada@example.com');
  });

  it('edits inline with localized input and keeps action text out of the label', async () => {
    const option = createOption();
    option.label = 'Alpha';
    option.innerHTML = '<button slot="actions" type="button">Delete</button>';
    await option.updateComplete;
    const starts: unknown[] = [];
    const commits: unknown[] = [];
    option.addEventListener('lm-edit-start', (event) => {
      starts.push((event as CustomEvent).detail);
    });
    option.addEventListener('lm-edit-commit', (event) => {
      commits.push((event as CustomEvent).detail);
    });

    expect(option.startEdit()).toBe(true);
    await option.updateComplete;
    const input = option.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    expect(input?.value).toBe('Alpha');
    expect(input?.getAttribute('aria-label')).toBe('Edit label');
    expect(starts).toEqual([expect.objectContaining({ item: option, value: '', label: 'Alpha' })]);

    if (input) input.value = 'Renamed';
    input?.dispatchEvent(new Event('input', { bubbles: true }));
    input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await option.updateComplete;

    expect(commits).toEqual([expect.objectContaining({ label: 'Renamed' })]);
    expect(option.editing).toBe(false);
  });

  it('reflects its selected state', async () => {
    const option = createOption();
    option.selected = true;
    await option.updateComplete;

    expect(option.hasAttribute('selected')).toBe(true);
    option.selected = false;
    await option.updateComplete;
    expect(option.hasAttribute('selected')).toBe(false);
  });

  it('cancels inline editing without changing the label', async () => {
    const option = createOption();
    option.value = 'ada';
    option.label = 'Ada';
    await option.updateComplete;

    const onCancel = vi.fn();
    option.addEventListener('lm-edit-cancel', onCancel);
    expect(option.startEdit('Ada')).toBe(true);
    await option.updateComplete;
    expect(option.cancelEdit()).toBe(true);
    await option.updateComplete;

    expect(option.editing).toBe(false);
    expect(option.label).toBe('Ada');
    expect(onCancel).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { item: option, value: 'ada', label: 'Ada' } }),
    );
  });
});
