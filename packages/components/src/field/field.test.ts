import { afterEach, describe, expect, it } from 'vitest';
import './field.js';
import type { LmField } from './field.js';

function createField(): LmField {
  const field = document.createElement('lm-field') as LmField;
  field.innerHTML = '<input type="text" />';
  document.body.append(field);
  return field;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-field', () => {
  it('wires a slotted native control to the label', async () => {
    const field = createField();
    field.label = 'Email';
    field.helpText = 'We never share it.';
    await field.updateComplete;

    const input = field.querySelector('input')!;
    const label = field.shadowRoot?.querySelector<HTMLLabelElement>('[part~="label"]');
    expect(input.id).not.toBe('');
    expect(label?.htmlFor).toBe(input.id);
    expect(input.getAttribute('aria-label')).toBe('Email');
    expect(input.getAttribute('aria-describedby')).toContain('lm-field-');
  });

  it('reflects invalid and required state on the control', async () => {
    const field = createField();
    field.label = 'Name';
    field.required = true;
    field.invalid = true;
    field.errorMessage = 'Name is required';
    await field.updateComplete;

    const input = field.querySelector('input')!;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-required')).toBe('true');
    expect(field.shadowRoot?.querySelector('[part~="help-text"]')?.textContent).toContain(
      'Name is required',
    );
  });

  it('keeps label activation working after disconnecting and reconnecting', async () => {
    const field = document.createElement('lm-field') as LmField;
    field.label = 'Subscribe';
    field.innerHTML = '<input type="checkbox" />';
    document.body.append(field);
    await field.updateComplete;

    field.remove();
    document.body.append(field);
    await field.updateComplete;

    const input = field.querySelector('input')!;
    const label = field.shadowRoot?.querySelector<HTMLLabelElement>('[part~="label"]');
    label?.click();
    expect(input.checked).toBe(true);
  });

  it('labels a custom element through aria-label', async () => {
    const field = document.createElement('lm-field') as LmField;
    field.label = 'Rating';
    field.innerHTML = '<div role="slider"></div>';
    document.body.append(field);
    await field.updateComplete;

    const control = field.querySelector<HTMLElement>('[role="slider"]')!;
    expect(control.id).not.toBe('');
    expect(control.getAttribute('aria-label')).toBe('Rating');
  });

  it('reacts to label slot changes and focuses a text control on label click', async () => {
    const field = createField();
    field.label = 'Email';
    await field.updateComplete;
    const input = field.querySelector('input')!;
    const label = field.shadowRoot?.querySelector<HTMLLabelElement>('[part~="label"]');
    if (!label) throw new Error('Missing label');
    const labelSlot = label.querySelector('slot')!;
    labelSlot.dispatchEvent(new Event('slotchange'));
    await field.updateComplete;

    const internal = field as unknown as {
      handleLabelClick(event: { currentTarget: EventTarget | null; preventDefault(): void }): void;
      control: HTMLElement | null;
    };
    Object.defineProperty(label, 'control', { configurable: true, value: input });
    internal.handleLabelClick({ currentTarget: label, preventDefault() {} });
    delete (label as { control?: HTMLElement }).control;

    input.removeAttribute('id');
    label.removeAttribute('for');
    label.click();
    expect(document.activeElement).toBe(input);

    internal.handleLabelClick({ currentTarget: null, preventDefault() {} });
    const previous = internal.control;
    internal.control = null;
    const preventDefault = () => {};
    internal.handleLabelClick({ currentTarget: label, preventDefault });
    internal.control = previous;
  });

  it('removes stale aria-label and handles null label text', async () => {
    const field = document.createElement('lm-field') as LmField;
    field.innerHTML = '<input aria-label="Old" />';
    document.body.append(field);
    await field.updateComplete;

    expect(field.querySelector('input')?.hasAttribute('aria-label')).toBe(false);

    const text = document.createTextNode('Title');
    Object.defineProperty(text, 'textContent', { configurable: true, value: null });
    const slot = field.shadowRoot?.querySelector<HTMLSlotElement>('slot:not([name])');
    slot?.dispatchEvent(new Event('slotchange'));
    await field.updateComplete;
    const labelSlot = field.shadowRoot?.querySelector<HTMLSlotElement>('[part~="label"] slot');
    if (labelSlot) {
      labelSlot.assignedNodes = () => [text];
      expect((field as unknown as { labelText(): string }).labelText()).toBe('');
      labelSlot.remove();
    }
    expect((field as unknown as { labelText(): string }).labelText()).toBe('');
  });

  it('preserves explicit ids and removes redundant describedby entries', async () => {
    const field = createField();
    field.label = 'Name';
    field.htmlFor = 'custom-id';
    field.innerHTML = '<input id="custom-id" aria-describedby="keep remove" />';
    document.body.append(field);
    await field.updateComplete;
    const input = field.querySelector('input')!;

    expect(input.id).toBe('custom-id');
    input.setAttribute(
      'aria-labelledby',
      (field as unknown as { field: { labelId: string } }).field.labelId,
    );
    (field as unknown as { wireControl(): void }).wireControl();
    expect(input.hasAttribute('aria-labelledby')).toBe(false);

    const internal = field as unknown as {
      removeDescribedBy(control: HTMLElement, id: string): void;
    };
    internal.removeDescribedBy(input, 'remove');
    expect(input.getAttribute('aria-describedby')).toBe('keep');
    internal.removeDescribedBy(input, 'keep');
    expect(input.hasAttribute('aria-describedby')).toBe(false);
    internal.removeDescribedBy(input, 'missing');

    input.dispatchEvent(new Event('blur'));
    input.dispatchEvent(new Event('invalid'));
    await field.updateComplete;
  });

  it('reuses control listeners and falls back to the field id', async () => {
    const field = document.createElement('lm-field') as LmField;
    document.body.append(field);
    await field.updateComplete;

    const input = document.createElement('input');
    const internal = field as unknown as {
      field: { id: string };
      controlListeners: Set<HTMLElement>;
      attachControl(control: HTMLElement | null): void;
    };
    internal.field.id = '';
    internal.controlListeners.add(input);
    internal.attachControl(input);
    await field.updateComplete;

    expect(input.id).toBe('');
    expect(input.getAttribute('aria-label')).toBeNull();
    internal.attachControl(null);
    await field.updateComplete;
  });
});
