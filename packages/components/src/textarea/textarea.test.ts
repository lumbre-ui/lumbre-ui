import { afterEach, describe, expect, it, vi } from 'vitest';
import './textarea.js';
import type { LmTextarea } from './textarea.js';

function createTextarea(): LmTextarea {
  const textarea = document.createElement('lm-textarea') as LmTextarea;
  document.body.append(textarea);
  return textarea;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-textarea', () => {
  it('renders a native textarea with a label and required marker', async () => {
    const element = createTextarea();
    element.label = 'Notes';
    element.required = true;
    await element.updateComplete;

    const label = element.shadowRoot?.querySelector('label');
    const textarea = element.shadowRoot?.querySelector('textarea');
    const required = element.shadowRoot?.querySelector('.required');

    expect(label?.textContent?.trim()).toContain('Notes');
    expect(textarea).toBeInstanceOf(HTMLTextAreaElement);
    expect(textarea?.required).toBe(true);
    expect(required?.getAttribute('aria-hidden')).toBe('true');
  });

  it('propagates size, resize, rows, lengths and states', async () => {
    const element = createTextarea();
    element.size = 'lg';
    element.resize = 'both';
    element.rows = 6;
    element.placeholder = 'Write a note';
    element.minlength = 2;
    element.maxlength = 80;
    element.disabled = true;
    element.readonly = true;
    await element.updateComplete;

    const textarea = element.shadowRoot?.querySelector('textarea');

    expect(element.getAttribute('size')).toBe('lg');
    expect(element.getAttribute('resize')).toBe('both');
    expect(Number(textarea?.rows)).toBe(6);
    expect(textarea?.placeholder).toBe('Write a note');
    expect(textarea?.minLength).toBe(2);
    expect(textarea?.maxLength).toBe(80);
    expect(textarea?.disabled).toBe(true);
    expect(textarea?.readOnly).toBe(true);

    element.value = 'Updated';
    element.required = true;
    element.autocomplete = 'off';
    element.minlength = undefined;
    element.maxlength = undefined;
    element.disabled = false;
    element.readonly = false;
    element.placeholder = '';
    await element.updateComplete;
    expect(textarea?.value).toBe('Updated');
    expect(textarea?.required).toBe(true);
    expect(textarea?.getAttribute('autocomplete')).toBe('off');
    expect(textarea?.minLength).toBe(-1);
    expect(textarea?.maxLength).toBe(-1);
    expect(textarea?.disabled).toBe(false);
    expect(textarea?.readOnly).toBe(false);

    element.autocomplete = '';
    await element.updateComplete;
    expect(textarea?.hasAttribute('autocomplete')).toBe(false);

    const native = textarea!;
    const internal = element as unknown as { syncNativeTextarea(el: HTMLTextAreaElement): void };
    Object.defineProperty(native, 'rows', { configurable: true, value: element.rows });
    internal.syncNativeTextarea(native);
    Object.defineProperty(native, 'rows', {
      configurable: true,
      writable: true,
      value: 1,
    });
    element.autocomplete = 'on';
    native.value = 'stale';
    native.required = false;
    native.readOnly = true;
    native.disabled = true;
    native.placeholder = 'stale';
    native.rows = 6;
    native.setAttribute('autocomplete', 'stale');
    native.minLength = 3;
    native.maxLength = 3;
    internal.syncNativeTextarea(native);
    expect(native.value).toBe('Updated');
    expect(native.required).toBe(true);
    expect(native.readOnly).toBe(false);
    expect(native.disabled).toBe(false);
    expect(native.placeholder).toBe('');
    expect(Number(native.rows)).toBe(6);
    expect(native.getAttribute('autocomplete')).toBe('on');
    expect(native.minLength).toBe(-1);
    expect(native.maxLength).toBe(-1);

    element.autocomplete = '';
    element.minlength = 4;
    element.maxlength = 40;
    native.setAttribute('autocomplete', 'stale');
    internal.syncNativeTextarea(native);
    expect(native.hasAttribute('autocomplete')).toBe(false);
    expect(native.minLength).toBe(4);
    expect(native.maxLength).toBe(40);
  });

  it('emits lm-input and lm-change with the current value', async () => {
    const element = createTextarea();
    element.label = 'Notes';
    await element.updateComplete;

    const textarea = element.shadowRoot?.querySelector('textarea') as HTMLTextAreaElement;
    const onInput = vi.fn();
    const onChange = vi.fn();
    element.addEventListener('lm-input', onInput);
    element.addEventListener('lm-change', onChange);

    textarea.value = 'First line';
    textarea.dispatchEvent(new Event('input', { bubbles: true, composed: true }));

    expect(element.value).toBe('First line');
    expect((onInput.mock.lastCall?.[0] as CustomEvent).detail).toEqual({
      value: 'First line',
    });

    textarea.dispatchEvent(new Event('change', { bubbles: true, composed: true }));

    expect((onChange.mock.lastCall?.[0] as CustomEvent).detail).toEqual({
      value: 'First line',
    });
  });

  it('wires help text with aria-describedby', async () => {
    const element = createTextarea();
    element.label = 'Notes';
    element.helpText = 'Markdown is supported.';
    await element.updateComplete;

    const textarea = element.shadowRoot?.querySelector('textarea');
    const help = element.shadowRoot?.querySelector('.help');

    expect(help?.textContent).toContain('Markdown is supported.');
    expect(textarea?.getAttribute('aria-describedby')).toBe(help?.id);
  });

  it('shows an error and a persistent live region', async () => {
    const element = createTextarea();
    element.label = 'Notes';
    await element.updateComplete;

    element.setCustomValidity('Add at least one line.');
    await element.updateComplete;

    const textarea = element.shadowRoot?.querySelector('textarea');
    const error = element.shadowRoot?.querySelector('.help.error');
    const live = element.shadowRoot?.querySelector('.live');

    expect(element.invalid).toBe(true);
    expect(textarea?.getAttribute('aria-invalid')).toBe('true');
    expect(error?.textContent).toContain('Add at least one line.');
    expect(live?.getAttribute('role')).toBe('status');
    expect(live?.textContent).toContain('Add at least one line.');
  });

  it('does not use slotted label or help text as the value', async () => {
    const element = document.createElement('lm-textarea') as LmTextarea;
    element.innerHTML =
      '<span slot="label">Notes</span><span slot="help-text">Markdown supported.</span>';
    document.body.append(element);
    await element.updateComplete;

    expect(element.value).toBe('');
    expect(element.shadowRoot?.querySelector('textarea')?.value).toBe('');
  });

  it('shows a default error for declarative invalid without a message', async () => {
    const element = createTextarea();
    element.label = 'Notes';
    element.invalid = true;
    await element.updateComplete;

    const error = element.shadowRoot?.querySelector('.help.error');
    const live = element.shadowRoot?.querySelector('.live');

    expect(error?.textContent).toContain('Invalid value');
    expect(live?.textContent).toContain('Invalid value');
    expect(element.shadowRoot?.querySelector('textarea')?.getAttribute('aria-invalid')).toBe(
      'true',
    );
  });

  it('initialises from text content and delegates focus', async () => {
    const element = document.createElement('lm-textarea') as LmTextarea;
    element.textContent = 'Initial note';
    document.body.append(element);
    await element.updateComplete;

    const textarea = element.shadowRoot?.querySelector('textarea');
    expect(element.value).toBe('Initial note');
    expect(textarea?.value).toBe('Initial note');

    element.focus();
    expect(document.activeElement).toBe(element);
    expect(element.shadowRoot?.activeElement?.tagName).toBe('TEXTAREA');
  });

  it('delegates form accessors, selection, blur and custom validity', async () => {
    const form = document.createElement('form');
    const element = document.createElement('lm-textarea') as LmTextarea;
    element.label = 'Notes';
    form.append(element);
    document.body.append(form);
    await element.updateComplete;

    expect(element.form).toBe(form);
    element.setCustomValidity('Invalid note');
    await element.updateComplete;
    expect(element.invalid).toBe(true);
    expect(element.errorMessage).toBe('Invalid note');
    expect(element.validationMessage).toBeTypeOf('string');

    element.focus();
    expect(element.shadowRoot?.activeElement?.tagName).toBe('TEXTAREA');
    element.select();
    element.blur();

    const textarea = element.shadowRoot?.querySelector('textarea');
    if (!textarea) throw new Error('Missing native textarea');
    const onInput = vi.fn();
    const onChange = vi.fn();
    element.addEventListener('lm-input', onInput);
    element.addEventListener('lm-change', onChange);
    textarea.value = 'Typed note';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));
    textarea.dispatchEvent(new Event('blur'));
    await element.updateComplete;
    expect(onInput).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledOnce();
    expect(element.value).toBe('Typed note');

    element.setCustomValidity('');
    await element.updateComplete;
    expect(element.invalid).toBe(false);
  });

  it('handles declarative values, reconnection and native validity fallbacks', async () => {
    const element = document.createElement('lm-textarea') as LmTextarea;
    element.setAttribute('value', 'From attribute');
    document.body.append(element);
    await element.updateComplete;
    expect(element.value).toBe('From attribute');
    const textNode = document.createTextNode('ignored');
    Object.defineProperty(textNode, 'textContent', { configurable: true, value: null });
    element.append(textNode);
    expect((element as unknown as { getInitialValue(): string }).getInitialValue()).toBe(
      'From attribute',
    );
    textNode.remove();

    const nullElement = document.createElement('lm-textarea') as LmTextarea;
    const nullText = document.createTextNode('ignored');
    Object.defineProperty(nullText, 'textContent', { configurable: true, value: null });
    nullElement.append(nullText);
    expect((nullElement as unknown as { getInitialValue(): string }).getInitialValue()).toBe('');

    element.remove();
    document.body.append(element);
    await element.updateComplete;
    expect(element.value).toBe('From attribute');

    element.minlength = 10;
    element.maxlength = 5;
    await element.updateComplete;
    element.requestUpdate();
    await element.updateComplete;

    const internal = element as unknown as {
      field: { markTouched(): void; reset(): void };
      validate(): void;
    };
    internal.field.markTouched();
    element.setCustomValidity('Too long');
    await element.updateComplete;
    internal.field.reset();
    element.setCustomValidity('');
    await element.updateComplete;
    element.requestUpdate();
    await element.updateComplete;

    internal.field.markTouched();
    element.errorMessage = 'Changed';
    await element.updateComplete;
    expect(element.errorMessage).toBe('Changed');

    const native = element.shadowRoot?.querySelector('textarea');
    if (native) {
      Object.defineProperty(native, 'validity', {
        configurable: true,
        value: { valueMissing: false, tooShort: true, tooLong: true },
      });
      Object.defineProperty(native, 'validationMessage', {
        configurable: true,
        value: 'Too short',
      });
      internal.validate();
    }

    element.shadowRoot?.querySelector('textarea')?.remove();
    (element as unknown as { updated(changed: Map<string, unknown>): void }).updated(new Map());
    internal.validate();
    await element.updateComplete;
    expect(element.invalid).toBe(false);
  });
});
