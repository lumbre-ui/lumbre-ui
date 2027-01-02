import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean } from '@test-utils/axe';
import { resetViewport, setViewport } from '@test-utils/viewport';
import { configureLumbreLocalization } from '@lumbre-ui/core/i18n';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import './select.js';
import '../option/option.js';
import type { LmSelect } from './select.js';
import { selectStyles } from './select.styles.js';

function createSelect(options?: { placeholder?: string; value?: string }): LmSelect {
  const main = document.createElement('main');
  const select = document.createElement('lm-select') as LmSelect;
  select.label = 'Plan';
  if (options?.placeholder) select.placeholder = options.placeholder;
  if (options?.value !== undefined) select.setAttribute('value', options.value);
  select.innerHTML = `
    <option value="free">Free</option>
    <option value="pro">Pro</option>
    <option value="team" disabled>Team</option>
  `;
  main.append(select);
  document.body.append(main);
  return select;
}

afterEach(() => {
  document.body.replaceChildren();
  document.body.style.overflow = '';
  document.documentElement.removeAttribute('data-lm-theme');
  document.documentElement.removeAttribute('dir');
  resetViewport();
});

describe('lm-select in the browser', () => {
  it('has no axe violations in light, dark, open and invalid states', async () => {
    const select = createSelect();
    select.helpText = 'You can change this later.';
    await select.updateComplete;

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.lmTheme = theme;
      await select.updateComplete;

      await expectAxeClean();
    }

    document.documentElement.dataset.lmTheme = 'light';
    select.click();
    await select.updateComplete;

    await expectAxeClean();

    select.click();
    await select.updateComplete;
    select.presentation = 'sheet';
    select.click();
    await select.updateComplete;

    await expectAxeClean();

    select.click();
    select.presentation = 'popover';
    select.setCustomValidity('Select a plan to continue.');
    await select.updateComplete;

    await expectAxeClean();
  });

  it('uses a comfortable option row height', async () => {
    const select = createSelect();
    await select.updateComplete;

    select.click();
    await select.updateComplete;

    const option = select.shadowRoot?.querySelector<HTMLElement>('.option');
    expect(option?.getBoundingClientRect().height).toBeGreaterThanOrEqual(35);
  });

  it('names the sheet dialog when only aria-label is set', async () => {
    setViewport('mobile');
    const select = createSelect();
    select.label = '';
    select.ariaLabel = 'Plan';
    await select.updateComplete;

    select.click();
    await select.updateComplete;

    const sheet = select.shadowRoot?.querySelector('.sheet');
    expect(sheet?.getAttribute('aria-label')).toBe('Plan');

    await expectAxeClean();
  });

  it('keeps the selected check out of the accessible name', async () => {
    const select = createSelect({ value: 'free' });
    await select.updateComplete;

    select.click();
    await select.updateComplete;

    const selected = select.shadowRoot?.querySelector('.option.selected') as HTMLElement;
    const check = selected.querySelector('.check');

    expect(check?.getAttribute('aria-hidden')).toBe('true');
    expect(getComputedStyle(selected, '::after').content).not.toContain('✓');
  });

  it('restores focus when closing the sheet through the property', async () => {
    setViewport('mobile');
    const select = createSelect();
    await select.updateComplete;

    select.open = true;
    await select.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(select.shadowRoot?.activeElement?.classList.contains('listbox')).toBe(true);

    select.open = false;
    await select.updateComplete;

    expect(select.shadowRoot?.activeElement?.classList.contains('trigger')).toBe(true);
    expect(document.body.style.overflow).toBe('');
  });

  it('reconciles modal state when open or presentation changes directly', async () => {
    const select = createSelect();
    select.presentation = 'sheet';
    select.open = true;
    await select.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(document.body.style.overflow).toBe('hidden');
    expect(select.shadowRoot?.activeElement?.classList.contains('listbox')).toBe(true);

    select.presentation = 'popover';
    await select.updateComplete;

    expect(document.body.style.overflow).toBe('');

    select.open = false;
    await select.updateComplete;
    expect(document.body.style.overflow).toBe('');
  });

  it('cycles repeated typeahead characters', async () => {
    const select = document.createElement('lm-select') as LmSelect;
    select.label = 'Plan';
    select.innerHTML = `
      <option value="free">Free</option>
      <option value="figma">Figma</option>
      <option value="pro">Pro</option>
    `;
    document.body.append(select);
    await select.updateComplete;

    select.value = 'free';
    await select.updateComplete;

    select.focus();
    await userEvent.keyboard('ff{Enter}');
    await select.updateComplete;

    expect(select.value).toBe('free');
  });

  it('scrolls the active option into view', async () => {
    const select = document.createElement('lm-select') as LmSelect;
    select.label = 'Plan';
    select.innerHTML = Array.from(
      { length: 100 },
      (_, index) => `<option value="${index}">Option ${index}</option>`,
    ).join('');
    document.body.append(select);
    select.presentation = 'popover';
    await select.updateComplete;

    select.click();
    await select.updateComplete;

    await userEvent.keyboard('{End}');
    await select.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));

    const container = select.shadowRoot?.querySelector('.popover') as HTMLElement;
    const active = select.shadowRoot?.querySelector('.option.active') as HTMLElement;

    expect(active).not.toBeNull();
    expect(active.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      container.getBoundingClientRect().bottom + 1,
    );
  });

  it('renders rich option content in the listbox and label text in the trigger by default', async () => {
    const main = document.createElement('main');
    const select = document.createElement('lm-select') as LmSelect;
    select.label = 'Contact';
    select.innerHTML = `
      <lm-option value="ada" label="Ada Lovelace">
        <span slot="media">A</span>
        <span slot="label">Ada Lovelace</span>
        <span slot="description">ada@example.com</span>
      </lm-option>
      <lm-option value="alan" label="Alan Turing">
        <span slot="media">B</span>
        <span slot="label">Alan Turing</span>
        <span slot="description">alan@example.com</span>
      </lm-option>
    `;
    main.append(select);
    document.body.append(main);
    await select.updateComplete;

    const value = select.shadowRoot?.querySelector('.value') as HTMLElement;
    expect(select.shadowRoot?.querySelector('.value-content lm-option')).toBeNull();
    expect(value.classList.contains('has-rich')).toBe(false);
    expect(value.textContent).toContain('Ada Lovelace');
    expect(value.textContent).not.toContain('ada@example.com');

    select.click();
    await select.updateComplete;

    const listOptions = select.shadowRoot?.querySelectorAll('.option-content lm-option');
    expect(listOptions).toHaveLength(2);
    expect(listOptions?.[1]?.textContent).toContain('Alan Turing');

    (select.shadowRoot?.querySelectorAll('.option')[1] as HTMLElement).click();
    await select.updateComplete;

    expect(select.value).toBe('alan');
    expect(value.textContent).toContain('Alan Turing');
    expect(value.textContent).not.toContain('alan@example.com');
  });

  it('uses slot="selected" content in the trigger and keeps the full option in the listbox', async () => {
    const main = document.createElement('main');
    const select = document.createElement('lm-select') as LmSelect;
    select.label = 'Contact';
    select.innerHTML = `
      <lm-option value="ada" label="Ada Lovelace">
        <span slot="media">A</span>
        <span slot="label">Ada Lovelace</span>
        <span slot="description">ada@example.com</span>
        <span slot="selected"><strong>AL</strong> · ada@example.com</span>
      </lm-option>
      <lm-option value="alan" label="Alan Turing">
        <span slot="label">Alan Turing</span>
        <span slot="description">alan@example.com</span>
      </lm-option>
    `;
    main.append(select);
    document.body.append(main);
    await select.updateComplete;

    const value = select.shadowRoot?.querySelector('.value') as HTMLElement;
    const fallback = select.shadowRoot?.querySelector('.value-fallback') as HTMLElement;
    expect(value.classList.contains('has-rich')).toBe(true);
    expect(select.shadowRoot?.querySelector('.value-content strong')?.textContent).toBe('AL');
    expect(select.shadowRoot?.querySelector('.value-content')?.textContent).toContain(
      'ada@example.com',
    );
    expect(select.shadowRoot?.querySelector('.value-content')?.textContent).not.toContain(
      'Ada Lovelace',
    );
    expect(getComputedStyle(fallback).display).toBe('none');

    select.click();
    await select.updateComplete;

    const listOptions = select.shadowRoot?.querySelectorAll('.option-content lm-option');
    expect(listOptions?.[0]?.textContent).toContain('Ada Lovelace');
    expect(listOptions?.[0]?.textContent).toContain('ada@example.com');
    expect(listOptions?.[0]?.querySelector('[slot="selected"]')).toBeNull();

    (select.shadowRoot?.querySelectorAll('.option')[1] as HTMLElement).click();
    await select.updateComplete;

    expect(select.value).toBe('alan');
    expect(value.classList.contains('has-rich')).toBe(false);
    expect(select.shadowRoot?.querySelector('.value-content')?.childElementCount).toBe(0);
    expect(value.textContent).toContain('Alan Turing');
  });

  it('refreshes slot="selected" content when the option collection changes', async () => {
    const select = document.createElement('lm-select') as LmSelect;
    select.label = 'Contact';
    select.innerHTML = `
      <lm-option value="ada" label="Ada Lovelace">
        <span slot="selected">A1</span>
      </lm-option>
    `;
    document.body.append(select);
    await select.updateComplete;

    expect(select.shadowRoot?.querySelector('.value-content')?.textContent).toBe('A1');

    select.querySelector('lm-option [slot="selected"]')?.replaceChildren('A2');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await select.updateComplete;

    expect(select.shadowRoot?.querySelector('.value-content')?.textContent).toBe('A2');
  });

  it('has no axe violations with rich options', async () => {
    const main = document.createElement('main');
    const select = document.createElement('lm-select') as LmSelect;
    select.label = 'Contact';
    select.innerHTML = `
      <lm-option value="ada" label="Ada Lovelace">
        <img slot="media" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" alt="" />
        <span slot="label">Ada Lovelace</span>
        <span slot="description">ada@example.com</span>
        <span slot="selected">AL</span>
      </lm-option>
    `;
    main.append(select);
    document.body.append(main);
    await select.updateComplete;
    select.click();
    await select.updateComplete;

    await expectAxeClean();
  });

  it('opens with the keyboard and selects an option', async () => {
    const select = createSelect({ placeholder: 'Choose a plan' });
    await select.updateComplete;

    const onChange = vi.fn();
    select.addEventListener('lm-change', onChange);

    select.focus();
    await userEvent.keyboard('{ArrowDown}');
    await select.updateComplete;

    expect(select.open).toBe(true);

    await userEvent.keyboard('{ArrowDown}{Enter}');
    await select.updateComplete;

    expect(select.value).toBe('pro');
    expect(select.open).toBe(false);
    expect((onChange.mock.lastCall?.[0] as CustomEvent).detail).toEqual({ value: 'pro' });
  });

  it('closes when clicking outside', async () => {
    const select = createSelect();
    await select.updateComplete;

    select.click();
    await select.updateComplete;
    expect(select.open).toBe(true);

    document.body.click();
    await select.updateComplete;
    expect(select.open).toBe(false);
  });

  it('participates in form submission and reset', async () => {
    const form = document.createElement('form');
    const select = createSelect({ value: 'free' });
    select.name = 'plan';
    form.append(select);
    document.body.append(form);
    await select.updateComplete;

    expect(new FormData(form).get('plan')).toBe('free');

    select.value = 'pro';
    await select.updateComplete;
    expect(new FormData(form).get('plan')).toBe('pro');

    form.reset();
    await select.updateComplete;
    expect(select.value).toBe('free');
    expect(new FormData(form).get('plan')).toBe('free');
  });

  it('blocks submission when required and clears the error after selecting', async () => {
    const form = document.createElement('form');
    const select = createSelect({ placeholder: 'Choose a plan' });
    select.name = 'plan';
    select.required = true;
    form.append(select);
    document.body.append(form);
    await select.updateComplete;

    const onSubmit = vi.fn((event: Event) => event.preventDefault());
    form.addEventListener('submit', onSubmit);

    form.requestSubmit();
    await select.updateComplete;

    const trigger = select.shadowRoot?.querySelector('.trigger');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(trigger?.getAttribute('aria-invalid')).toBe('true');
    expect(select.shadowRoot?.querySelector('.help.error')).not.toBeNull();

    select.click();
    await select.updateComplete;
    (select.shadowRoot?.querySelectorAll('[role="option"]')[0] as HTMLElement).click();
    await select.updateComplete;

    expect(form.checkValidity()).toBe(true);
    expect(select.shadowRoot?.querySelector('.help.error')).toBeNull();

    form.requestSubmit();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('keeps the sheet surface above the backdrop', async () => {
    setViewport('mobile');
    const select = createSelect();
    await select.updateComplete;

    select.click();
    await select.updateComplete;

    const surface = select.shadowRoot?.querySelector('.surface') as HTMLElement;
    const backdrop = select.shadowRoot?.querySelector('.backdrop') as HTMLElement;
    const rect = surface.getBoundingClientRect();
    const hit = select.shadowRoot?.elementFromPoint(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
    );

    expect(hit).not.toBe(backdrop);
    expect(surface.contains(hit as Node)).toBe(true);
    expect(Number(getComputedStyle(surface).zIndex)).toBeGreaterThan(
      Number(getComputedStyle(backdrop).zIndex),
    );
  });

  it('syncs scroll lock and focus when auto presentation changes while open', async () => {
    setViewport('desktop');
    const select = createSelect();
    select.presentation = 'popover';
    await select.updateComplete;

    select.click();
    await select.updateComplete;
    expect(select.resolvedPresentation).toBe('popover');
    expect(document.body.style.overflow).toBe('');

    setViewport('mobile');
    select.presentation = 'auto';
    await new Promise((resolve) => setTimeout(resolve, 0));
    await select.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(select.resolvedPresentation).toBe('sheet');
    expect(document.body.style.overflow).toBe('hidden');
    expect(select.shadowRoot?.activeElement?.classList.contains('listbox')).toBe(true);
  });

  it('supports typeahead navigation', async () => {
    const select = createSelect({ value: 'free' });
    await select.updateComplete;

    select.focus();
    await userEvent.keyboard('p');
    await select.updateComplete;

    expect(select.open).toBe(true);

    await userEvent.keyboard('{Enter}');
    await select.updateComplete;

    expect(select.value).toBe('pro');
  });

  it('initializes when options are added after connection', async () => {
    const select = document.createElement('lm-select') as LmSelect;
    select.label = 'Plan';
    document.body.append(select);
    await select.updateComplete;

    select.innerHTML = '<option value="free">Free</option><option value="pro">Pro</option>';
    await new Promise((resolve) => setTimeout(resolve, 0));
    await select.updateComplete;

    expect(select.value).toBe('free');
  });

  it('keeps the initial default across reconnects', async () => {
    const select = createSelect();
    await select.updateComplete;

    select.value = 'pro';
    await select.updateComplete;

    select.remove();
    document.body.append(select);
    await select.updateComplete;

    select.formResetCallback();
    await select.updateComplete;

    expect(select.value).toBe('free');
  });

  it('ignores clicks on disabled options and keeps keyboard control', async () => {
    const select = createSelect();
    await select.updateComplete;

    select.click();
    await select.updateComplete;

    const disabled = select.shadowRoot?.querySelectorAll('[role="option"]')[2] as HTMLElement;
    disabled.click();
    await select.updateComplete;

    expect(select.open).toBe(true);
    expect(select.value).toBe('free');
    expect(select.matches(':focus-within')).toBe(true);

    await userEvent.keyboard('{Escape}');
    await select.updateComplete;

    expect(select.open).toBe(false);
  });

  it('locks scroll, traps focus and restores it in sheet mode', async () => {
    setViewport('mobile');
    const select = createSelect({ value: 'free' });
    await select.updateComplete;

    select.click();
    await select.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));

    const listbox = select.shadowRoot?.querySelector('.listbox');
    const backdrop = select.shadowRoot?.querySelector('.backdrop') as HTMLElement;

    expect(document.body.style.overflow).toBe('hidden');
    expect(select.shadowRoot?.activeElement).toBe(listbox);

    await userEvent.keyboard('{Tab}');
    expect(select.shadowRoot?.activeElement).toBe(listbox);

    backdrop.click();
    await select.updateComplete;

    expect(select.open).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(select.shadowRoot?.activeElement?.classList.contains('trigger')).toBe(true);
  });

  it('clears values that do not match an option', async () => {
    const select = createSelect();
    await select.updateComplete;

    select.value = 'missing';
    await select.updateComplete;

    expect(select.value).toBe('');
  });

  it('clears a stale value when the selected option value changes', async () => {
    const select = document.createElement('lm-select') as LmSelect;
    select.label = 'Plan';
    select.innerHTML = `
      <lm-option value="a" label="A"></lm-option>
      <lm-option value="b" label="B"></lm-option>
    `;
    document.body.append(select);
    await select.updateComplete;

    select.value = 'a';
    await select.updateComplete;

    select.querySelector('lm-option[value="a"]')?.setAttribute('value', 'z');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await select.updateComplete;

    expect(select.value).toBe('');
  });

  it('exposes the documented rich content parts', async () => {
    const select = document.createElement('lm-select') as LmSelect;
    select.label = 'Plan';
    select.innerHTML = `<lm-option value="a" label="A"><span slot="label">A</span></lm-option>`;
    document.body.append(select);
    await select.updateComplete;

    expect(select.shadowRoot?.querySelector('[part="value-content"]')).not.toBeNull();

    select.presentation = 'popover';
    select.open = true;
    await select.updateComplete;

    expect(select.shadowRoot?.querySelector('[part="option-content"]')).not.toBeNull();
    expect(select.shadowRoot?.querySelector('[part="popover"]')).not.toBeNull();
  });

  it('rebuilds rich option content after closing and reopening', async () => {
    const select = document.createElement('lm-select') as LmSelect;
    select.label = 'Plan';
    select.presentation = 'popover';
    select.innerHTML = `
      <lm-option value="a" label="A"><span slot="label">A</span></lm-option>
      <lm-option value="b" label="B"><span slot="label">B</span></lm-option>
    `;
    document.body.append(select);
    await select.updateComplete;

    for (let round = 0; round < 2; round += 1) {
      select.open = true;
      await select.updateComplete;

      const contents = select.shadowRoot?.querySelectorAll('.option-content');
      expect(contents).toHaveLength(2);
      expect(contents?.[0]?.querySelector('lm-option')).not.toBeNull();
      expect(contents?.[1]?.querySelector('lm-option')).not.toBeNull();

      select.open = false;
      await select.updateComplete;
    }
  });

  it('validates without revealing the error', async () => {
    const select = createSelect({ placeholder: 'Choose' });
    select.required = true;
    await select.updateComplete;

    expect(select.checkValidity()).toBe(false);
    await select.updateComplete;

    expect(select.shadowRoot?.querySelector('.help.error')).toBeNull();
    expect(select.shadowRoot?.querySelector('.trigger')?.getAttribute('aria-invalid')).toBeNull();
  });

  it('supports RTL, localized copy, responsive popover and accessibility CSS', async () => {
    await configureLumbreLocalization({ locale: 'es' });
    document.documentElement.dir = 'rtl';
    setViewport('mobile');
    const select = createSelect();
    select.required = true;
    await select.updateComplete;
    select.value = '';
    await select.updateComplete;

    const trigger = select.shadowRoot?.querySelector('.trigger') as HTMLElement;
    const value = select.shadowRoot?.querySelector('.value') as HTMLElement;
    const chevron = select.shadowRoot?.querySelector('.chevron') as HTMLElement;
    expect(select.matches(':dir(rtl)')).toBe(true);
    expect(value.textContent).toContain('Selecciona una opción');
    expect(value.getBoundingClientRect().left).toBeGreaterThan(
      chevron.getBoundingClientRect().left,
    );

    select.reportValidity();
    await select.updateComplete;
    expect(trigger.getAttribute('aria-invalid')).toBe('true');
    expect(select.shadowRoot?.querySelector('.help.error')?.textContent).toContain(
      'Selecciona una opción.',
    );

    select.presentation = 'popover';
    select.click();
    await select.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const popover = select.shadowRoot?.querySelector('.popover') as HTMLElement;
    expect(popover.getBoundingClientRect().left).toBeGreaterThanOrEqual(-1);
    expect(popover.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth + 1);
    select.click();
    await select.updateComplete;

    const styles = selectStyles.cssText;
    expect(styles).toContain('prefers-reduced-motion: reduce');
    expect(styles).toContain('transition: none');
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('HighlightText');
    expect(styles).toContain('Mark');
    await configureLumbreLocalization({ locale: 'en' });
  });
});
