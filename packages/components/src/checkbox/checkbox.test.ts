import { afterEach, describe, expect, it, vi } from 'vitest';
import './checkbox.js';
import type { LmCheckbox } from './checkbox.js';

function createCheckbox(): LmCheckbox {
  const checkbox = document.createElement('lm-checkbox') as LmCheckbox;
  document.body.append(checkbox);
  return checkbox;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-checkbox', () => {
  it('renders a native checkbox with a label and required marker', async () => {
    const element = createCheckbox();
    element.label = 'Accept terms';
    element.required = true;
    await element.updateComplete;

    const label = element.shadowRoot?.querySelector('label');
    const input = element.shadowRoot?.querySelector('input');
    const required = element.shadowRoot?.querySelector('.required');

    expect(label?.textContent?.trim()).toContain('Accept terms');
    expect(input).toBeInstanceOf(HTMLInputElement);
    expect(input?.type).toBe('checkbox');
    expect(input?.required).toBe(true);
    expect(required?.getAttribute('aria-hidden')).toBe('true');
  });

  it('propagates checked, size, value and disabled', async () => {
    const element = createCheckbox();
    element.label = 'Subscribe';
    element.checked = true;
    element.size = 'lg';
    element.value = 'news';
    element.disabled = true;
    await element.updateComplete;

    const input = element.shadowRoot?.querySelector('input');

    expect(element.getAttribute('checked')).not.toBeNull();
    expect(element.getAttribute('size')).toBe('lg');
    expect(input?.checked).toBe(true);
    expect(input?.value).toBe('news');
    expect(input?.disabled).toBe(true);
  });

  it('emits lm-change when the checked state changes', async () => {
    const element = createCheckbox();
    element.label = 'Subscribe';
    element.value = 'news';
    await element.updateComplete;

    const input = element.shadowRoot?.querySelector('input') as HTMLInputElement;
    const onChange = vi.fn();
    element.addEventListener('lm-change', onChange);

    input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true, composed: true }));

    expect(element.checked).toBe(true);
    expect((onChange.mock.lastCall?.[0] as CustomEvent).detail).toEqual({
      checked: true,
      value: 'news',
    });
  });

  it('wires help text with aria-describedby', async () => {
    const element = createCheckbox();
    element.label = 'Subscribe';
    element.helpText = 'One email per week.';
    await element.updateComplete;

    const input = element.shadowRoot?.querySelector('input');
    const help = element.shadowRoot?.querySelector('.help');

    expect(help?.textContent).toContain('One email per week.');
    expect(input?.getAttribute('aria-describedby')).toBe(help?.id);
  });

  it('shows a default error for declarative invalid', async () => {
    const element = createCheckbox();
    element.label = 'Subscribe';
    element.invalid = true;
    await element.updateComplete;

    const error = element.shadowRoot?.querySelector('.help.error');
    const live = element.shadowRoot?.querySelector('.live');

    expect(error?.textContent).toContain('Invalid value');
    expect(live?.textContent).toContain('Invalid value');
    expect(element.shadowRoot?.querySelector('input')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('restores form state and clears it', async () => {
    const element = createCheckbox();
    element.label = 'Subscribe';
    await element.updateComplete;

    element.formStateRestoreCallback('on');
    await element.updateComplete;
    expect(element.checked).toBe(true);

    element.formStateRestoreCallback(null);
    await element.updateComplete;
    expect(element.checked).toBe(false);
  });

  it('delegates focus to the native checkbox', async () => {
    const element = createCheckbox();
    element.label = 'Subscribe';
    await element.updateComplete;

    element.focus();

    expect(document.activeElement).toBe(element);
    expect(element.shadowRoot?.activeElement?.tagName).toBe('INPUT');
  });

  it('delegates form-control accessors and focus methods', async () => {
    const form = document.createElement('form');
    const element = document.createElement('lm-checkbox') as LmCheckbox;
    element.label = 'Accept';
    form.append(element);
    document.body.append(form);
    await element.updateComplete;

    expect(element.form).toBe(form);
    element.setCustomValidity('Required');
    await element.updateComplete;
    expect(element.invalid).toBe(true);
    expect(element.errorMessage).toBe('Required');
    expect(element.validationMessage).toBeTypeOf('string');

    element.focus();
    expect(element.shadowRoot?.activeElement?.tagName).toBe('INPUT');
    element.blur();
    element.click();
    await element.updateComplete;
    expect(element.checked).toBe(true);

    element.setCustomValidity('');
    await element.updateComplete;
    expect(element.invalid).toBe(false);
  });

  it('restores default and state-restored checkedness', async () => {
    const element = document.createElement('lm-checkbox') as LmCheckbox;
    element.setAttribute('checked', '');
    document.body.append(element);
    await element.updateComplete;

    expect(element.checked).toBe(true);
    element.checked = false;
    await element.updateComplete;

    element.formResetCallback();
    await element.updateComplete;
    expect(element.checked).toBe(true);

    element.formStateRestoreCallback(null);
    await element.updateComplete;
    expect(element.checked).toBe(false);

    element.formStateRestoreCallback('on');
    await element.updateComplete;
    expect(element.checked).toBe(true);
  });

  it('validates touched updates and without a native input', async () => {
    const element = createCheckbox();
    element.label = 'Confirm';
    element.required = true;
    element.invalid = true;
    element.errorMessage = 'Bad value';
    await element.updateComplete;
    expect(element.invalid).toBe(true);

    element.remove();
    document.body.append(element);
    await element.updateComplete;

    (element as unknown as { field: { markTouched(): void } }).field.markTouched();
    element.value = 'yes';
    element.name = 'confirm';
    await element.updateComplete;

    element.setCustomValidity('');
    await element.updateComplete;
    element.requestUpdate();
    await element.updateComplete;
    element.requestUpdate();
    await element.updateComplete;

    const field = (element as unknown as { field: { reset(): void } }).field;
    field.reset();
    element.invalid = true;
    element.errorMessage = 'Again';
    await element.updateComplete;
    element.invalid = false;
    element.errorMessage = '';
    await element.updateComplete;
    element.requestUpdate();
    await element.updateComplete;

    element.shadowRoot?.querySelector('input')?.remove();
    (element as unknown as { validate(): void }).validate();
    await element.updateComplete;
    expect(element.invalid).toBe(false);
  });
});
