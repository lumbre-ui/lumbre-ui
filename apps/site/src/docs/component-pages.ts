import { loadSection } from '../playground/loaders.js';
import { COMPONENT_PREVIEWS } from './previews.js';

/** Maps a component documentation slug to the playground section with its controls. */
export const PLAYGROUND_SECTION_BY_SLUG: Record<string, string> = {
  accordion: 'accordion',
  alert: 'alert',
  badge: 'badge',
  'bitmap-editor': 'bitmap-editor',
  breadcrumb: 'breadcrumb',
  'breadcrumb-item': 'breadcrumb',
  button: 'button',
  calendar: 'pickers',
  card: 'card',
  chart: 'chart',
  checkbox: 'checkbox',
  code: 'code',
  'code-editor': 'editors',
  'color-picker': 'pickers',
  'color-swatch': 'pickers',
  column: 'layout-primitives',
  console: 'console',
  'date-picker': 'pickers',
  'date-range-picker': 'pickers',
  details: 'accordion',
  dialog: 'dialog',
  divider: 'divider',
  drawer: 'drawer',
  dropzone: 'dropzone',
  editor: 'editors',
  'empty-state': 'empty-state',
  field: 'field-form',
  'financial-chart': 'financial-chart',
  'file-icon': 'file-icon',
  'file-picker': 'file-picker',
  'file-preview': 'file-preview',
  flag: 'flag',
  form: 'field-form',
  'format-bytes': 'format-bytes',
  'format-date': 'format-date',
  'format-number': 'format-number',
  'format-phone': 'format-phone',
  grid: 'layout-primitives',
  icon: 'icon',
  'image-editor': 'image-editor',
  'image-preview': 'image-preview',
  input: 'input',
  kanban: 'kanban',
  keyboard: 'keyboard',
  'keyboard-key': 'keyboard',
  list: 'list',
  map: 'map',
  markdown: 'markdown',
  'media-player': 'media-player',
  menu: 'menu',
  'menu-item': 'menu',
  option: 'select',
  'page-grid': 'page-grid',
  pagination: 'pagination',
  panel: 'panels',
  'panel-group': 'panels',
  'panel-zone': 'panels',
  'phone-input': 'phone-input',
  popover: 'popover',
  progress: 'progress',
  prompt: 'prompt',
  radio: 'radio-group',
  'radio-group': 'radio-group',
  'relative-time': 'format-relative',
  row: 'layout-primitives',
  scheduler: 'scheduler',
  'scheduler-event': 'scheduler',
  'scheduler-resource': 'scheduler',
  'scheduler-slot': 'scheduler',
  scrollbar: 'scrollbar',
  select: 'select',
  skeleton: 'skeleton',
  slider: 'slider',
  sparkline: 'sparkline',
  spinner: 'spinner',
  'svg-editor': 'svg-editor',
  switch: 'switch',
  table: 'table',
  tab: 'tabs',
  tabs: 'tabs',
  terminal: 'terminal',
  textarea: 'textarea',
  'time-list': 'pickers',
  'time-picker': 'pickers',
  'timezone-list': 'pickers',
  'timezone-picker': 'pickers',
  toast: 'toast',
  tooltip: 'tooltip',
  tree: 'tree',
  'tree-item': 'tree',
  'vector-editor': 'vector-editor',
  window: 'floating-window',
};

/** Returns the component slug for a documentation page slug. */
export function componentSlugOf(pageSlug: string): string | undefined {
  if (!pageSlug.startsWith('components/')) return undefined;
  return pageSlug.slice('components/'.length);
}

/**
 * Adds the mounted markup placeholders to rendered component documentation:
 * a default live preview immediately after the page title, and the playground
 * section immediately before the `Related` references (or at the end).
 */
export function injectComponentSlots(html: string): string {
  const headingEnd = html.indexOf('</h1>');
  if (headingEnd === -1) return html;

  let result = `${html.slice(0, headingEnd + 5)}
    <section class="component-preview" data-component-preview aria-label="Default example"></section>${html.slice(headingEnd + 5)}`;

  const related = result.search(/<h2 id="related"[^>]*>/);
  const playground = `<section class="component-playground" data-component-playground>
      <h2 id="playground">Playground</h2>
      <div data-playground-body></div>
    </section>`;

  if (related !== -1) {
    result = `${result.slice(0, related)}${playground}${result.slice(related)}`;
  } else {
    result = `${result}${playground}`;
  }

  return result;
}

/** Mounts the default preview and the playground controls of a component page. */
export async function mountComponentPage(
  root: ParentNode,
  slug: string,
  isCurrent: () => boolean,
): Promise<void> {
  const preview = COMPONENT_PREVIEWS[slug];
  const sectionId = PLAYGROUND_SECTION_BY_SLUG[slug];
  const previewSlot = root.querySelector<HTMLElement>('[data-component-preview]');
  const playgroundSlot = root.querySelector<HTMLElement>('[data-component-playground]');

  if (!preview || !sectionId || !previewSlot || !playgroundSlot) {
    if (previewSlot) {
      previewSlot.innerHTML =
        '<p class="muted">This component does not have a live preview configured yet.</p>';
    }
    if (playgroundSlot) playgroundSlot.remove();
    return;
  }

  const [section] = await Promise.all([loadSection(sectionId), preview.load()]);
  if (!isCurrent()) return;

  previewSlot.innerHTML = preview.markup;
  await preview.setup?.(previewSlot);
  if (!isCurrent()) return;

  const body = playgroundSlot.querySelector<HTMLElement>('[data-playground-body]');
  if (!body) return;
  body.innerHTML = section.render();
  section.setup?.();
}
