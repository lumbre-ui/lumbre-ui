import type { LmCode } from '@lumbre-ui/components/code';
import { generateVariants } from './frameworks.js';

/**
 * Pages that show framework code groups. Rollout is intentional: every batch
 * reviews the generated Lit/React/Vue variants before adding its slugs here.
 */
export const TABBED_PAGE_SLUGS: ReadonlySet<string> = new Set([
  'components/accordion',
  'components/alert',
  'components/badge',
  'components/bitmap-editor',
  'components/breadcrumb',
  'components/breadcrumb-item',
  'components/button',
  'components/calendar',
  'components/card',
  'components/chart',
  'components/checkbox',
  'components/code',
  'components/code-editor',
  'components/color-picker',
  'components/color-swatch',
  'components/column',
  'components/console',
  'components/date-picker',
  'components/date-range-picker',
  'components/details',
  'components/dialog',
  'components/divider',
  'components/drawer',
  'components/dropzone',
  'components/editor',
  'components/empty-state',
  'components/field',
  'components/file-icon',
  'components/file-picker',
  'components/file-preview',
  'components/financial-chart',
  'components/flag',
  'components/form',
  'components/format-bytes',
  'components/format-date',
  'components/format-number',
  'components/format-phone',
  'components/grid',
  'components/icon',
  'components/image-editor',
  'components/image-preview',
  'components/input',
  'components/kanban',
  'components/keyboard',
  'components/keyboard-key',
  'components/list',
  'components/map',
  'components/markdown',
  'components/media-player',
  'components/menu',
  'components/menu-item',
  'components/option',
  'components/page-grid',
  'components/pagination',
  'components/panel',
  'components/panel-group',
  'components/panel-zone',
  'components/phone-input',
  'components/popover',
  'components/progress',
  'components/radio',
  'components/radio-group',
  'components/relative-time',
  'components/prompt',
  'components/row',
  'components/scheduler',
  'components/scheduler-event',
  'components/scheduler-resource',
  'components/scheduler-slot',
  'components/scrollbar',
  'components/select',
  'components/skeleton',
  'components/slider',
  'components/sparkline',
  'components/spinner',
  'components/svg-editor',
  'components/vector-editor',
  'components/switch',
  'components/tab',
  'components/table',
  'components/tabs',
  'components/terminal',
  'components/textarea',
  'components/time-list',
  'components/time-picker',
  'components/timezone-list',
  'components/timezone-picker',
  'components/toast',
  'components/tooltip',
  'components/tree',
  'components/tree-item',
  'components/window',
]);

/**
 * Component guides whose elements are still deferred to later phases. Their
 * examples describe the target contract, so they stay HTML-only until the
 * React and Vue wrappers exist.
 */
export const DEFERRED_PAGE_SLUGS: ReadonlySet<string> = new Set([
  'components/roadmap',
  'components/roadmap-item',
]);

/** Returns true when a page has opted into framework code groups. */
export function isTabbedPage(slug: string | undefined): boolean {
  return slug !== undefined && TABBED_PAGE_SLUGS.has(slug);
}

interface TabVariant {
  id: string;
  label: string;
  code: string;
  language: string;
}

function createTabGroup(variants: TabVariant[], sequence: number, label: string): HTMLElement {
  const group = document.createElement('div');
  group.className = 'code-group';

  const tablist = document.createElement('div');
  tablist.className = 'code-group-tabs';
  tablist.setAttribute('role', 'tablist');
  tablist.setAttribute('aria-label', label);

  const panels = document.createElement('div');
  panels.className = 'code-group-panels';

  variants.forEach((variant, index) => {
    const tabId = `code-tab-${sequence}-${variant.id}`;
    const panelId = `code-panel-${sequence}-${variant.id}`;
    const selected = index === 0;

    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = tabId;
    tab.className = 'code-group-tab';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panelId);
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    tab.textContent = variant.label;

    const panel = document.createElement('div');
    panel.id = panelId;
    panel.className = 'code-group-panel';
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tabId);
    panel.hidden = !selected;

    const code = document.createElement('lm-code') as LmCode;
    code.code = variant.code;
    code.language = variant.language;
    code.copy = true;
    code.lineNumbers = true;

    panel.append(code);
    tablist.append(tab);
    panels.append(panel);
  });

  group.append(tablist, panels);
  bindTabs(group);

  return group;
}

/**
 * Builds an accessible tab list around the framework variants of one example.
 *
 * The first variant (HTML) is selected. Tabs use roving tabindex and automatic
 * activation: arrow keys, Home and End move both focus and the visible panel.
 */
export function createCodeGroup(source: string, sequence: number): HTMLElement {
  const variants = generateVariants(source).map((variant) => ({
    ...variant,
    language: variant.id === 'react' ? 'tsx' : variant.id,
  }));
  return createTabGroup(variants, sequence, 'Framework');
}

/** Returns true when a shell fence is a Bun package installation command. */
export function isInstallCommand(source: string): boolean {
  return /^\s*bun add(?:\s|$)/m.test(source);
}

/** Builds Bun and npm tabs around an installation command. */
export function createInstallGroup(source: string, sequence: number): HTMLElement {
  return createTabGroup(
    [
      { id: 'bun', label: 'Bun', code: source, language: 'bash' },
      {
        id: 'npm',
        label: 'npm',
        code: source.replace(/^(\s*)bun add\b/gm, '$1npm install'),
        language: 'bash',
      },
    ],
    sequence,
    'Package manager',
  );
}

function bindTabs(group: HTMLElement): void {
  group.addEventListener('click', (event) => {
    const tab = tabFromEvent(event);
    if (!tab) return;
    activate(group, tabsOf(group).indexOf(tab));
  });

  group.addEventListener('keydown', (event) => {
    const tab = tabFromEvent(event);
    if (!tab) return;

    const tabs = tabsOf(group);
    const current = tabs.indexOf(tab);
    if (current === -1) return;

    const rtl = getComputedStyle(group).direction === 'rtl';
    let next: number;

    switch (event.key) {
      case 'ArrowRight':
        next = current + (rtl ? -1 : 1);
        break;
      case 'ArrowLeft':
        next = current + (rtl ? 1 : -1);
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = tabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    activate(group, (next + tabs.length) % tabs.length, true);
  });
}

function tabFromEvent(event: Event): HTMLButtonElement | null {
  const target = event.target;
  if (!(target instanceof Element)) return null;

  const tab = target.closest<HTMLButtonElement>('[role="tab"]');
  return tab?.closest('.code-group') ? tab : null;
}

function tabsOf(group: HTMLElement): HTMLButtonElement[] {
  return [...group.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
}

function activate(group: HTMLElement, index: number, focus = false): void {
  const tabs = tabsOf(group);
  const panels = [...group.querySelectorAll<HTMLElement>('[role="tabpanel"]')];

  tabs.forEach((tab, position) => {
    const selected = position === index;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    const panel = panels[position];
    if (panel) panel.hidden = !selected;
  });

  if (focus) tabs[index]?.focus();
}
