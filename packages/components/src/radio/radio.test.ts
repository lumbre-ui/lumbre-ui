import { afterEach, describe, expect, it, vi } from 'vitest';
import './radio.js';
import type { LmRadio } from './radio.js';

function createRadio(): LmRadio {
  const radio = document.createElement('lm-radio') as LmRadio;
  radio.label = 'Option';
  document.body.append(radio);
  return radio;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-radio', () => {
  it('renders a native radio with a label', async () => {
    const radio = createRadio();
    radio.value = 'a';
    await radio.updateComplete;

    const input = radio.shadowRoot?.querySelector('input');
    const label = radio.shadowRoot?.querySelector('.label');

    expect(input).toBeInstanceOf(HTMLInputElement);
    expect(input?.type).toBe('radio');
    expect(label?.textContent).toContain('Option');
  });

  it('reflects checked, size and disabled and applies group state', async () => {
    const radio = createRadio();
    radio.checked = true;
    radio.size = 'lg';
    radio.disabled = true;
    await radio.updateComplete;

    expect(radio.getAttribute('checked')).not.toBeNull();
    expect(radio.getAttribute('size')).toBe('lg');
    expect(radio.shadowRoot?.querySelector('input')?.checked).toBe(true);

    radio.setGroupDisabled(true);
    await radio.updateComplete;
    expect(radio.shadowRoot?.querySelector('input')?.disabled).toBe(true);
  });

  it('emits an internal select event when checked', async () => {
    const radio = createRadio();
    radio.value = 'a';
    await radio.updateComplete;

    const onSelect = vi.fn();
    radio.addEventListener('lm-radio-select', onSelect);

    radio.click();

    expect(radio.checked).toBe(true);
    expect((onSelect.mock.lastCall?.[0] as CustomEvent).detail).toEqual({ value: 'a' });
  });

  it('deselects when the checked option is clicked again', async () => {
    const radio = createRadio();
    radio.value = 'a';
    radio.checked = true;
    await radio.updateComplete;

    const onDeselect = vi.fn();
    radio.addEventListener('lm-radio-deselect', onDeselect);

    radio.click();
    await radio.updateComplete;

    expect(radio.checked).toBe(false);
    expect((onDeselect.mock.lastCall?.[0] as CustomEvent).detail).toEqual({ value: 'a' });
  });

  it('delegates focus and click', async () => {
    const radio = createRadio();
    await radio.updateComplete;

    radio.focus();
    expect(document.activeElement).toBe(radio);
    expect(radio.shadowRoot?.activeElement?.tagName).toBe('INPUT');

    radio.click();
    expect(radio.checked).toBe(true);
  });

  it('applies the roving tabindex', async () => {
    const radio = createRadio();
    await radio.updateComplete;

    radio.setTabIndex(-1);
    await radio.updateComplete;
    expect(radio.shadowRoot?.querySelector('input')?.tabIndex).toBe(-1);

    radio.setTabIndex(0);
    await radio.updateComplete;
    expect(radio.shadowRoot?.querySelector('input')?.tabIndex).toBe(0);
  });

  it('renders localized error text and delegates blur', async () => {
    const radio = createRadio();
    radio.invalid = true;
    radio.errorMessage = 'Choose one';
    await radio.updateComplete;

    const input = radio.shadowRoot?.querySelector('input');
    const help = radio.shadowRoot?.querySelector('[part="help-text"]');
    expect(input?.getAttribute('aria-invalid')).toBe('true');
    expect(input?.getAttribute('aria-describedby')).toBe(help?.id);
    expect(help?.textContent).toContain('Choose one');

    radio.focus();
    radio.blur();
    expect(radio.shadowRoot?.activeElement).toBeNull();
  });

  it('ignores change events for unchecked inputs and clears deselected inputs', async () => {
    const radio = createRadio();
    radio.value = 'a';
    radio.checked = true;
    await radio.updateComplete;
    const input = radio.shadowRoot?.querySelector('input');
    const onSelect = vi.fn();
    const onDeselect = vi.fn();
    radio.addEventListener('lm-radio-select', onSelect);
    radio.addEventListener('lm-radio-deselect', onDeselect);

    input!.checked = false;
    input?.dispatchEvent(new Event('change'));
    expect(onSelect).not.toHaveBeenCalled();

    radio.checked = true;
    await radio.updateComplete;
    radio.click();
    await Promise.resolve();
    expect(onDeselect).toHaveBeenCalledOnce();
  });
});
