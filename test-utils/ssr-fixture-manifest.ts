export interface SsrFixtureManifest {
  /** Custom element tag rendered by the fixture. */
  tag: string;
  /** Component entry used to upgrade the element in the browser. */
  entry: string;
  /** Extra entries required by composed fixtures. */
  entries?: string[];
  /** Properties that a framework must apply before hydration. */
  properties?: Record<string, unknown>;
}

/** Scheduler resources shared by the SSR smoke test and browser hydration test. */
export const SCHEDULER_SSR_RESOURCES = [
  { id: 'room-a', title: 'Room A' },
  { id: 'room-b', title: 'Room B' },
] as const;

/** Timed overlapping and all-day scheduler events used by SSR and hydration tests. */
export const SCHEDULER_SSR_EVENTS = [
  {
    id: 'consultation',
    title: 'Morning consultation',
    start: '2020-01-15T09:00:00Z',
    end: '2020-01-15T10:00:00Z',
    resourceId: 'room-a',
    status: 'confirmed',
    tone: 'success',
  },
  {
    id: 'standup',
    title: 'Team stand-up',
    start: '2020-01-15T09:30:00Z',
    end: '2020-01-15T10:15:00Z',
    resourceId: 'room-a',
    status: 'tentative',
    tone: 'warning',
  },
  {
    id: 'conference',
    title: 'Conference',
    start: '2020-01-16',
    end: '2020-01-18',
    allDay: true,
    resourceId: 'room-b',
  },
] as const;

/** Controlled availability slots used by SSR and hydration tests. */
export const SCHEDULER_SSR_SLOTS = [
  {
    id: 'booking-1',
    start: '2020-01-15T11:00:00Z',
    end: '2020-01-15T11:30:00Z',
    resourceId: 'room-a',
    status: 'available',
  },
] as const;

/**
 * Fixture metadata shared by the Node renderer and the browser hydration test.
 *
 * Keep this module free of Lit and SSR imports so the browser can load it
 * without pulling the server renderer into the test bundle.
 */
export const SSR_FIXTURE_MANIFEST: Record<string, SsrFixtureManifest> = {
  button: { tag: 'lm-button', entry: 'button' },
  'bitmap-editor': {
    tag: 'lm-bitmap-editor',
    entry: 'bitmap-editor',
    properties: { src: 'photo.png', alt: 'Photo' },
  },
  badge: { tag: 'lm-badge', entry: 'badge' },
  accordion: { tag: 'lm-accordion', entry: 'accordion', entries: ['details'] },
  details: { tag: 'lm-details', entry: 'details' },
  card: { tag: 'lm-card', entry: 'card' },
  chart: {
    tag: 'lm-chart',
    entry: 'chart',
    properties: {
      type: 'line',
      categories: ['Q1', 'Q2', 'Q3'],
      series: [{ id: 'alpha', label: 'Alpha', values: [10, 20, 30] }],
    },
  },
  checkbox: { tag: 'lm-checkbox', entry: 'checkbox' },
  code: {
    tag: 'lm-code',
    entry: 'code',
    entries: ['scrollbar'],
    properties: { code: 'const answer = 42;', language: 'typescript' },
  },
  breadcrumb: { tag: 'lm-breadcrumb', entry: 'breadcrumb' },
  'breadcrumb-item': { tag: 'lm-breadcrumb-item', entry: 'breadcrumb' },
  calendar: { tag: 'lm-calendar', entry: 'calendar' },
  'color-swatch': { tag: 'lm-color-swatch', entry: 'color-swatch' },
  'color-picker': { tag: 'lm-color-picker', entry: 'color-picker' },
  'date-picker': { tag: 'lm-date-picker', entry: 'date-picker' },
  'date-range-picker': { tag: 'lm-date-range-picker', entry: 'date-range-picker' },
  row: { tag: 'lm-row', entry: 'row' },
  divider: { tag: 'lm-divider', entry: 'divider' },
  dropzone: { tag: 'lm-dropzone', entry: 'dropzone' },
  dialog: { tag: 'lm-dialog', entry: 'dialog' },
  drawer: { tag: 'lm-drawer', entry: 'drawer' },
  'empty-state': { tag: 'lm-empty-state', entry: 'empty-state' },
  editor: { tag: 'lm-editor', entry: 'editor' },
  'code-editor': {
    tag: 'lm-code-editor',
    entry: 'code-editor',
    properties: { value: 'const answer = 42;', language: 'typescript' },
  },
  console: {
    tag: 'lm-console',
    entry: 'console',
    properties: {
      lines: [
        { text: '$ bun run test', level: 'info' },
        { text: '1141 passed', level: 'success' },
      ],
    },
  },
  field: { tag: 'lm-field', entry: 'field' },
  'financial-chart': {
    tag: 'lm-financial-chart',
    entry: 'financial-chart',
    properties: {
      label: 'ACME daily',
      ohlc: [
        { x: 10, open: 100, high: 108, low: 98, close: 105, volume: 1200 },
        { x: 20, open: 105, high: 106, low: 96, close: 99, volume: 900 },
        { x: 30, open: 99, high: 112, low: 99, close: 110, volume: 1500 },
      ],
    },
  },
  'file-picker': { tag: 'lm-file-picker', entry: 'file-picker' },
  'file-icon': { tag: 'lm-file-icon', entry: 'file-icon' },
  'file-preview': { tag: 'lm-file-preview', entry: 'file-preview' },
  flag: { tag: 'lm-flag', entry: 'flag' },
  form: { tag: 'lm-form', entry: 'form' },
  'format-bytes': { tag: 'lm-format-bytes', entry: 'format-bytes' },
  'format-date': { tag: 'lm-format-date', entry: 'format-date' },
  'format-number': { tag: 'lm-format-number', entry: 'format-number' },
  'format-phone': { tag: 'lm-format-phone', entry: 'format-phone' },
  alert: { tag: 'lm-alert', entry: 'alert' },
  grid: { tag: 'lm-grid', entry: 'grid' },
  icon: { tag: 'lm-icon', entry: 'icon' },
  input: { tag: 'lm-input', entry: 'input' },
  'image-preview': {
    tag: 'lm-image-preview',
    entry: 'image-preview',
    properties: {
      src: 'data:image/svg+xml;charset=utf-8,%3Csvg%20viewBox%3D%220%200%2010%2010%22%3E%3Crect%20width%3D%2210%22%20height%3D%2210%22%2F%3E%3C%2Fsvg%3E',
      alt: 'Blue tile',
      name: 'tile.svg',
    },
  },
  'image-editor': {
    tag: 'lm-image-editor',
    entry: 'image-editor',
    properties: {
      value: { src: 'photo.png', alt: 'Team photo', rotation: 0 },
    },
  },
  kanban: {
    tag: 'lm-kanban',
    entry: 'kanban',
    entries: ['column', 'card'],
  },
  keyboard: {
    tag: 'lm-keyboard',
    entry: 'keyboard',
  },
  'keyboard-key': {
    tag: 'lm-keyboard-key',
    entry: 'keyboard',
  },
  list: { tag: 'lm-list', entry: 'list', entries: ['option'] },
  markdown: {
    tag: 'lm-markdown',
    entry: 'markdown',
    entries: ['code'],
    properties: { markdown: '# Markdown\n\nHello **world**' },
  },
  map: {
    tag: 'lm-map',
    entry: 'map',
    properties: { center: [-3.7, 40.4], zoom: 5, label: 'Demo map' },
  },
  'media-player': {
    tag: 'lm-media-player',
    entry: 'media-player',
    properties: { src: 'clip.mp4', label: 'Demo video' },
  },
  menu: { tag: 'lm-menu', entry: 'menu' },
  'menu-item': { tag: 'lm-menu-item', entry: 'menu' },
  option: { tag: 'lm-option', entry: 'option' },
  'phone-input': { tag: 'lm-phone-input', entry: 'phone-input' },
  'page-grid': { tag: 'lm-page-grid', entry: 'page-grid' },
  panel: { tag: 'lm-panel', entry: 'panel' },
  'panel-zone': { tag: 'lm-panel-zone', entry: 'panel-zone', entries: ['panel'] },
  'panel-group': { tag: 'lm-panel-group', entry: 'panel-group', entries: ['panel-zone', 'panel'] },
  progress: { tag: 'lm-progress', entry: 'progress' },
  prompt: {
    tag: 'lm-prompt',
    entry: 'prompt',
    properties: { value: 'echo hi', prompt: '$' },
  },
  popover: { tag: 'lm-popover', entry: 'popover' },
  pagination: { tag: 'lm-pagination', entry: 'pagination' },
  radio: { tag: 'lm-radio', entry: 'radio' },
  'radio-group': { tag: 'lm-radio-group', entry: 'radio-group' },
  'relative-time': { tag: 'lm-relative-time', entry: 'relative-time' },
  scheduler: {
    tag: 'lm-scheduler',
    entry: 'scheduler',
    properties: {
      view: 'week',
      date: '2020-01-15',
      timeZone: 'UTC',
      locale: 'en-US',
      interactive: true,
      cues: true,
      resources: SCHEDULER_SSR_RESOURCES,
      events: SCHEDULER_SSR_EVENTS,
      slots: SCHEDULER_SSR_SLOTS,
    },
  },
  'scheduler-event': {
    tag: 'lm-scheduler-event',
    entry: 'scheduler-event',
    properties: {
      event: {
        id: 'consultation',
        title: 'Consultation',
        start: '2020-01-15T09:00:00Z',
        end: '2020-01-15T10:00:00Z',
        resourceId: 'room-a',
        status: 'confirmed',
        tone: 'primary',
      },
      locale: 'en-US',
      timeZone: 'UTC',
    },
  },
  'scheduler-resource': {
    tag: 'lm-scheduler-resource',
    entry: 'scheduler-resource',
    properties: {
      resource: {
        id: 'room-a',
        title: 'Room A',
        subtitle: 'Second floor',
        tone: 'neutral',
      },
    },
  },
  'scheduler-slot': {
    tag: 'lm-scheduler-slot',
    entry: 'scheduler-slot',
    properties: {
      slot: {
        id: 'booking-1',
        start: '2020-01-15T09:00:00Z',
        end: '2020-01-15T09:30:00Z',
        resourceId: 'room-a',
        status: 'available',
        title: 'Open booking',
      },
      locale: 'en-US',
      timeZone: 'UTC',
    },
  },
  scrollbar: { tag: 'lm-scrollbar', entry: 'scrollbar' },
  select: { tag: 'lm-select', entry: 'select', entries: ['option'] },
  skeleton: { tag: 'lm-skeleton', entry: 'skeleton' },
  slider: { tag: 'lm-slider', entry: 'slider' },
  spinner: { tag: 'lm-spinner', entry: 'spinner' },
  column: { tag: 'lm-column', entry: 'column' },
  switch: { tag: 'lm-switch', entry: 'switch' },
  'svg-editor': {
    tag: 'lm-svg-editor',
    entry: 'svg-editor',
    properties: { value: '<svg viewBox="0 0 10 10"><rect width="10" height="10" /></svg>' },
  },
  'vector-editor': {
    tag: 'lm-vector-editor',
    entry: 'vector-editor',
    properties: {
      value: {
        width: 320,
        height: 200,
        objects: [{ id: 'box', type: 'rect', x: 24, y: 24, width: 96, height: 64 }],
      },
    },
  },
  table: {
    tag: 'lm-table',
    entry: 'table',
    properties: {
      columns: [
        { key: 'name', label: 'Name' },
        { key: 'role', label: 'Role' },
      ],
      rows: [{ name: 'Ada', role: 'Engineer' }],
    },
  },
  tabs: { tag: 'lm-tabs', entry: 'tabs' },
  terminal: { tag: 'lm-terminal', entry: 'terminal' },
  tab: { tag: 'lm-tab', entry: 'tabs' },
  textarea: { tag: 'lm-textarea', entry: 'textarea' },
  sparkline: {
    tag: 'lm-sparkline',
    entry: 'sparkline',
    properties: { values: [10, 20, 15, 30, 25] },
  },
  'time-list': { tag: 'lm-time-list', entry: 'time-list' },
  'time-picker': { tag: 'lm-time-picker', entry: 'time-picker' },
  'timezone-list': { tag: 'lm-timezone-list', entry: 'timezone-list' },
  'timezone-picker': { tag: 'lm-timezone-picker', entry: 'timezone-picker' },
  toast: { tag: 'lm-toast', entry: 'toast' },
  tooltip: { tag: 'lm-tooltip', entry: 'tooltip' },
  tree: { tag: 'lm-tree', entry: 'tree' },
  'tree-item': { tag: 'lm-tree-item', entry: 'tree' },
  window: { tag: 'lm-window', entry: 'window' },
};
