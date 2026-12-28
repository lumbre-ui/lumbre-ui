import { afterEach, describe, expect, it } from 'vitest';
import { expectAxeClean } from '@test-utils/axe';
import '@lumbre-ui/tokens/tokens.css';
import './option.js';
import type { LmOption } from './option.js';
import { optionStyles } from './option.styles.js';

function createOption(): LmOption {
  const main = document.createElement('main');
  const option = document.createElement('lm-option') as LmOption;
  option.innerHTML = `
    <img slot="media" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" alt="" />
    <span slot="label">Ada Lovelace</span>
    <span slot="description">ada@example.com</span>
  `;
  main.append(option);
  document.body.append(main);
  return option;
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('dir');
});

describe('lm-option in the browser', () => {
  it('uses a comfortable default row height', async () => {
    const option = createOption();
    await option.updateComplete;
    const base = option.shadowRoot?.querySelector('.base') as HTMLElement;

    expect(option.getBoundingClientRect().height).toBeGreaterThanOrEqual(35);
    expect(getComputedStyle(base).minBlockSize).toBe('36px');

    option.style.setProperty('--lm-option-min-block', '3rem');
    expect(getComputedStyle(base).minBlockSize).toBe('48px');
    expect(option.getBoundingClientRect().height).toBeGreaterThanOrEqual(47);
  });

  it('lays out media and two lines of content', async () => {
    const option = createOption();
    await option.updateComplete;

    const base = option.shadowRoot?.querySelector('.base') as HTMLElement;
    const content = option.shadowRoot?.querySelector('.content') as HTMLElement;
    const media = option.shadowRoot?.querySelector('.media') as HTMLElement;
    expect(getComputedStyle(base).display).toBe('flex');
    expect(getComputedStyle(content).flexDirection).toBe('column');
    expect(getComputedStyle(media).display).toBe('flex');
    expect(option.text).toBe('Ada Lovelace ada@example.com');
  });

  it('has no axe violations', async () => {
    const option = createOption();
    await option.updateComplete;

    await expectAxeClean();
  });

  it('exposes the documented parts', async () => {
    const option = createOption();
    await option.updateComplete;

    expect(option.shadowRoot?.querySelector('[part="base"]')).not.toBeNull();
    expect(option.shadowRoot?.querySelector('[part="media"]')).not.toBeNull();
    expect(option.shadowRoot?.querySelector('[part="content"]')).not.toBeNull();
  });

  it('collapses the media wrapper when there is no media and falls back to label', async () => {
    const option = document.createElement('lm-option') as LmOption;
    option.value = 'free';
    option.label = 'Free';
    document.body.append(option);
    await option.updateComplete;

    const media = option.shadowRoot?.querySelector('.media') as HTMLElement;
    const labelSlot = option.shadowRoot?.querySelector('slot[name="label"]');
    expect(getComputedStyle(media).display).toBe('none');
    expect(labelSlot?.textContent).toBe('Free');
  });

  it('restores media when content is added after the first render', async () => {
    const option = document.createElement('lm-option') as LmOption;
    option.value = 'ada';
    option.label = 'Ada Lovelace';
    document.body.append(option);
    await option.updateComplete;

    const media = option.shadowRoot?.querySelector('.media') as HTMLElement;
    expect(getComputedStyle(media).display).toBe('none');

    const image = document.createElement('span');
    image.slot = 'media';
    image.textContent = 'A';
    option.append(image);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await option.updateComplete;

    expect(getComputedStyle(media).display).toBe('flex');
  });

  it('supports RTL, forced colors and selected/active/disabled states', async () => {
    document.documentElement.dir = 'rtl';
    const option = document.createElement('lm-option') as LmOption;
    option.value = 'ada';
    option.label = 'Ada Lovelace';
    option.innerHTML = `
      <span slot="media" style="width: 24px; height: 24px">A</span>
      <span slot="label">Ada Lovelace</span>
      <span slot="description">ada@example.com</span>
    `;
    const main = document.createElement('main');
    main.append(option);
    document.body.append(main);
    await option.updateComplete;

    const media = option.shadowRoot?.querySelector('.media') as HTMLElement;
    const content = option.shadowRoot?.querySelector('.content') as HTMLElement;
    expect(option.matches(':dir(rtl)')).toBe(true);
    expect(media.getBoundingClientRect().left).toBeGreaterThan(
      content.getBoundingClientRect().left,
    );

    option.selected = true;
    await option.updateComplete;
    expect(option.hasAttribute('selected')).toBe(true);
    option.selected = false;
    option.removeAttribute('selected');
    option.setAttribute('active', '');
    await option.updateComplete;
    option.disabled = true;
    await option.updateComplete;
    expect(getComputedStyle(option).opacity).toBe('0.55');

    option.disabled = false;
    option.removeAttribute('active');
    option.selected = true;
    await option.updateComplete;

    const styles = optionStyles.cssText;
    expect(styles).toContain('forced-colors: active');
    expect(styles).toContain('CanvasText');
    expect(styles).toContain('min-inline-size');
    expect(styles).toContain('inset-inline');
    expect(styles).toContain('Highlight');
    await expectAxeClean();
  });

  it('renders row actions outside option semantics and edits inline accessibly', async () => {
    const main = document.createElement('main');
    const option = document.createElement('lm-option') as LmOption;
    option.value = 'report';
    option.label = 'Report.pdf';
    option.innerHTML = `<button slot="actions" type="button" aria-label="Rename Report.pdf">Rename</button>`;
    main.append(option);
    document.body.append(main);
    await option.updateComplete;

    const action = option.querySelector<HTMLButtonElement>('button[slot="actions"]');
    const semantic = option.shadowRoot?.querySelector<HTMLElement>('[data-lm-semantic]');
    expect(action?.closest('[role="option"]')).toBeNull();
    expect(semantic?.querySelector('button')).toBeNull();
    await expectAxeClean();

    option.startEdit();
    await option.updateComplete;
    const input = option.shadowRoot?.querySelector<HTMLInputElement>('[part~="editor"]');
    expect(input?.value).toBe('Report.pdf');
    await expectAxeClean();
  });
});
