import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFERRED_PAGE_SLUGS,
  createCodeGroup,
  createInstallGroup,
  isInstallCommand,
  isTabbedPage,
} from './code-tabs.js';

function setup(source = '<lm-button>Save</lm-button>'): HTMLElement {
  const group = createCodeGroup(source, 1);
  document.body.append(group);
  return group;
}

function tabs(group: HTMLElement): HTMLButtonElement[] {
  return [...group.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
}

function panels(group: HTMLElement): HTMLElement[] {
  return [...group.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('createCodeGroup', () => {
  it('renders one tab and one panel per framework', () => {
    const group = setup();

    expect(tabs(group).map((tab) => tab.textContent)).toEqual(['HTML', 'Lit', 'React', 'Vue']);
    expect(panels(group)).toHaveLength(4);
    expect(group.querySelectorAll('lm-code')).toHaveLength(4);
  });

  it('selects HTML first and hides the other panels', () => {
    const group = setup();
    const [html, lit] = tabs(group);

    expect(html?.getAttribute('aria-selected')).toBe('true');
    expect(html?.tabIndex).toBe(0);
    expect(lit?.getAttribute('aria-selected')).toBe('false');
    expect(lit?.tabIndex).toBe(-1);
    expect(panels(group).map((panel) => panel.hidden)).toEqual([false, true, true, true]);
  });

  it('links tabs and panels with unique ids', () => {
    const group = setup();
    const ids = tabs(group).map((tab) => tab.getAttribute('aria-controls'));

    expect(new Set(ids).size).toBe(4);
    for (const id of ids) {
      expect(document.getElementById(id ?? '')).not.toBeNull();
    }
  });

  it('activates a tab on click', () => {
    const group = setup();
    tabs(group)[2]?.click();

    expect(tabs(group)[2]?.getAttribute('aria-selected')).toBe('true');
    expect(panels(group).map((panel) => panel.hidden)).toEqual([true, true, false, true]);
  });

  it('moves selection and focus with arrow keys', () => {
    const group = setup();
    const [first, second, , last] = tabs(group);
    first?.focus();

    first?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(second?.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(second);

    second?.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(last?.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(last);

    last?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(first?.getAttribute('aria-selected')).toBe('true');

    first?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(last?.getAttribute('aria-selected')).toBe('true');
  });

  it('supports Home and End', () => {
    const group = setup();
    const [first, , , last] = tabs(group);

    last?.focus();
    last?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(first?.getAttribute('aria-selected')).toBe('true');

    first?.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(last?.getAttribute('aria-selected')).toBe('true');
  });
});

describe('createInstallGroup', () => {
  it('renders Bun and npm tabs with equivalent install commands', () => {
    const group = createInstallGroup('bun add @lumbre-ui/components @lumbre-ui/core lit', 2);
    document.body.append(group);

    expect(tabs(group).map((tab) => tab.textContent)).toEqual(['Bun', 'npm']);
    expect(group.querySelector('[role="tablist"]')?.getAttribute('aria-label')).toBe(
      'Package manager',
    );
    const codes = panels(group).map((panel) => panel.querySelector('lm-code')?.code);
    expect(codes).toEqual([
      'bun add @lumbre-ui/components @lumbre-ui/core lit',
      'npm install @lumbre-ui/components @lumbre-ui/core lit',
    ]);
    expect(panels(group).map((panel) => panel.hidden)).toEqual([false, true]);
  });

  it('only treats bun add commands as install commands', () => {
    expect(isInstallCommand('bun add @lumbre-ui/components')).toBe(true);
    expect(isInstallCommand('bun add \\\n  @lumbre-ui/components')).toBe(true);
    expect(isInstallCommand('bun run test')).toBe(false);
    expect(isInstallCommand('npm install @lumbre-ui/components')).toBe(false);
  });
});

describe('tabbed page rollout', () => {
  it('enables every component guide with HTML usage fences', () => {
    const files = readdirSync('docs/components').filter((file) => file.endsWith('.md'));

    for (const file of files) {
      const markdown = readFileSync(`docs/components/${file}`, 'utf8');
      const fences = [...markdown.matchAll(/```html\n([\s\S]*?)```/g)].map(
        (match) => match[1] ?? '',
      );
      const usage = fences.some((fence) => /<lm-[a-z0-9-]+(?:\s|\/?>)/i.test(fence));
      if (!usage) continue;

      const slug = `components/${file.replace(/\.md$/, '')}`;
      if (DEFERRED_PAGE_SLUGS.has(slug)) {
        expect(isTabbedPage(slug), slug).toBe(false);
        continue;
      }

      expect(isTabbedPage(slug), slug).toBe(true);
    }
  });

  it('keeps deferred component pages HTML-only', () => {
    for (const slug of DEFERRED_PAGE_SLUGS) {
      expect(isTabbedPage(slug), slug).toBe(false);
    }
  });

  it('keeps non-component pages out of the rollout', () => {
    expect(isTabbedPage('guides/router')).toBe(false);
    expect(isTabbedPage(undefined)).toBe(false);
  });
});
