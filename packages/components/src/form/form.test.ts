import { afterEach, describe, expect, it, vi } from 'vitest';
import './form.js';
import type { LmForm } from './form.js';

function createForm(): LmForm {
  const form = document.createElement('lm-form') as LmForm;
  form.innerHTML = '<input name="email" value="ada@example.com" />';
  document.body.append(form);
  return form;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-form', () => {
  it('wraps its children in a native form', async () => {
    const form = createForm();
    await new Promise((resolve) => setTimeout(resolve, 0));

    const nativeForm = form.querySelector('form');
    expect(nativeForm).not.toBeNull();
    expect(nativeForm?.querySelector('input[name="email"]')).not.toBeNull();
    expect(form.form).toBe(nativeForm);
    expect(form.querySelector('input')?.form).toBe(nativeForm);
  });

  it('adopts children added after connection', async () => {
    const form = createForm();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const input = document.createElement('input');
    input.name = 'name';
    form.append(input);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(form.form?.contains(input)).toBe(true);
  });

  it('forwards form attributes and methods', async () => {
    const form = createForm();
    form.action = '/save';
    form.method = 'post';
    form.noValidate = true;
    await form.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(form.form?.getAttribute('action')).toBe('/save');
    expect(form.form?.getAttribute('method')).toBe('post');
    expect(form.form?.noValidate).toBe(true);
    expect(form.checkValidity()).toBe(true);
  });

  it('submits, resets and reports validity through the native form', async () => {
    const form = createForm();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const native = form.form!;
    const submit = vi.spyOn(native, 'requestSubmit').mockImplementation(() => {});
    const reset = vi.spyOn(native, 'reset').mockImplementation(() => {});
    const report = vi.spyOn(native, 'reportValidity').mockReturnValue(true);

    form.submit();
    form.reset();
    expect(form.reportValidity()).toBe(true);
    expect(submit).toHaveBeenCalledOnce();
    expect(reset).toHaveBeenCalledOnce();
    expect(report).toHaveBeenCalledOnce();
  });

  it('adopts an existing native form without creating a second one', async () => {
    const form = document.createElement('lm-form') as LmForm;
    form.innerHTML = '<form><input name="existing" /></form>';
    document.body.append(form);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(form.querySelectorAll('form')).toHaveLength(1);
    expect(form.form?.querySelector('input[name="existing"]')).not.toBeNull();
  });

  it('falls back safely when the form or document is unavailable', async () => {
    const form = createForm();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const internal = form as unknown as {
      formElement: HTMLFormElement | null;
      moving: boolean;
      ensureForm(): void;
      adoptChildren(): void;
    };
    internal.formElement = null;
    expect(form.checkValidity()).toBe(true);
    expect(form.reportValidity()).toBe(true);
    form.submit();
    form.reset();

    internal.moving = true;
    internal.adoptChildren();
    expect(form.form).toBeNull();

    internal.moving = false;
    internal.adoptChildren();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(form.form?.localName).toBe('form');

    const doc = globalThis.document;
    Object.defineProperty(globalThis, 'document', { configurable: true, value: undefined });
    try {
      internal.ensureForm();
    } finally {
      Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
    }
    expect(form.form?.localName).toBe('form');
  });

  it('connects safely without MutationObserver or document', async () => {
    const originalObserver = globalThis.MutationObserver;
    Object.defineProperty(globalThis, 'MutationObserver', {
      configurable: true,
      value: undefined,
    });
    try {
      const form = createForm();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(form.form?.localName).toBe('form');
    } finally {
      Object.defineProperty(globalThis, 'MutationObserver', {
        configurable: true,
        value: originalObserver,
      });
    }

    const detached = document.createElement('lm-form') as LmForm;
    const doc = globalThis.document;
    Object.defineProperty(globalThis, 'document', { configurable: true, value: undefined });
    try {
      detached.connectedCallback();
    } finally {
      Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
    }
  });
});
