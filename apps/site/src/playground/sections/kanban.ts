// Generated from the playground demo sections. Each module owns its imports.
import '@lumbre-ui/components/badge';
import '@lumbre-ui/components/button';
import '@lumbre-ui/components/dialog';
import '@lumbre-ui/components/input';
import '@lumbre-ui/components/card';
import '@lumbre-ui/components/column';
import '@lumbre-ui/components/kanban';
import '@lumbre-ui/components/select';
import '@lumbre-ui/components/switch';
import type {
  LmBadge,
  LmButton,
  LmDialog,
  LmInput,
  LmKanban,
  LmCard,
  LmColumn,
  LmSelect,
  LmSwitch,
} from '@lumbre-ui/components';

const markup = `
    <section class="section" data-page="kanban">
      <h2>Kanban</h2>
      <p class="muted">
        Drag a card from its grip, or focus a card and use Alt+Arrow keys to move it. The board keeps
        focus on the moved card and announces every move. With column reordering enabled, drag a
        column header grip or press Alt+Shift+Arrow to relocate the focused column.
      </p>
      <lm-kanban id="kanban-demo" label="Sprint board" reorderable style="margin-block-start: var(--lm-space-4); max-inline-size: 60rem"></lm-kanban>
    </section>

    <section class="section" data-page="kanban">
      <h2>Configuration</h2>
      <div class="demo-controls">
        <lm-input id="kanban-card-input" label="New card title" placeholder="Write a task"></lm-input>
        <lm-select id="kanban-column-select" label="Column" value="todo">
          <option value="todo">To do</option>
          <option value="doing">In progress</option>
          <option value="done">Done</option>
        </lm-select>
        <lm-select id="kanban-wip" label="In progress WIP limit" value="1">
          <option value="">None</option>
          <option value="1">1</option>
          <option value="2">2</option>
          <option value="3">3</option>
        </lm-select>
        <lm-button id="kanban-add">Add card</lm-button>
        <lm-switch id="kanban-reorderable" label="Column drag and drop" checked></lm-switch>
        <lm-switch id="kanban-readonly" label="Readonly board"></lm-switch>
      </div>
      <p id="kanban-status" class="muted" style="margin-block-start: var(--lm-space-3)"></p>
      <lm-dialog id="kanban-dialog" label="Edit card">
        <lm-input id="kanban-edit-input" label="Card title"></lm-input>
        <lm-button slot="footer" id="kanban-cancel" variant="ghost">Cancel</lm-button>
        <lm-button slot="footer" id="kanban-save">Save</lm-button>
      </lm-dialog>
    </section>

`;

type DemoTheme = 'neutral' | 'warning' | 'danger';

interface DemoCard {
  value: string;
  title: string;
  detail: string;
  tone?: DemoTheme;
}

interface DemoColumn {
  value: string;
  label: string;
  wipLimit?: number;
  collapsed?: boolean;
  cards: DemoCard[];
}

interface CardMeta {
  detail: string;
  tone?: DemoTheme;
}

const STORAGE_KEY = 'lumbre-kanban-demo-v1';

function defaultColumns(): DemoColumn[] {
  return [
    {
      value: 'todo',
      label: 'To do',
      collapsed: false,
      cards: [
        {
          value: 'card-1',
          title: 'Write release notes',
          detail: 'Cover the bento and radar renderers.',
          tone: 'warning',
        },
        {
          value: 'card-2',
          title: 'Review the board PR',
          detail: 'Check keyboard navigation and axe.',
        },
      ],
    },
    {
      value: 'doing',
      label: 'In progress',
      wipLimit: 1,
      collapsed: false,
      cards: [
        {
          value: 'card-3',
          title: 'Refine drag preview',
          detail: 'Keep focus on the moved card.',
        },
      ],
    },
    {
      value: 'done',
      label: 'Done',
      collapsed: false,
      cards: [
        {
          value: 'card-4',
          title: 'Publish version badge',
          detail: 'Generate it from package metadata.',
        },
      ],
    },
  ];
}

function restoreColumns(): DemoColumn[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultColumns();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return defaultColumns();
    const columns = parsed as DemoColumn[];
    if (
      !columns.every((column) => typeof column?.value === 'string' && Array.isArray(column.cards))
    ) {
      return defaultColumns();
    }
    return columns;
  } catch {
    return defaultColumns();
  }
}

function formatCard(card: LmCard): string {
  return card.label || card.text || card.value || 'Card';
}

export function render(): string {
  return markup;
}

export function setup(): void {
  const boardElement = document.querySelector<LmKanban>('#kanban-demo');
  const cardInput = document.querySelector<LmInput>('#kanban-card-input');
  const columnSelect = document.querySelector<LmSelect>('#kanban-column-select');
  const wipSelect = document.querySelector<LmSelect>('#kanban-wip');
  const addButton = document.querySelector<HTMLElement>('#kanban-add');
  const reorderSwitch = document.querySelector<LmSwitch>('#kanban-reorderable');
  const readonlySwitch = document.querySelector<LmSwitch>('#kanban-readonly');
  const status = document.querySelector<HTMLElement>('#kanban-status');
  const dialog = document.querySelector<LmDialog>('#kanban-dialog');
  const editInput = document.querySelector<LmInput>('#kanban-edit-input');
  const cancelButton = document.querySelector<HTMLElement>('#kanban-cancel');
  const saveButton = document.querySelector<HTMLElement>('#kanban-save');
  if (!boardElement) return;
  const board: LmKanban = boardElement;

  const meta = new Map<string, CardMeta>();
  let editingValue: string | null = null;
  let nextId = 10;

  function nextCardValue(): string {
    let value = `card-${nextId}`;
    while (meta.has(value) || board.querySelector(`lm-card[value="${value}"]`)) {
      nextId += 1;
      value = `card-${nextId}`;
    }
    nextId += 1;
    return value;
  }

  function setStatus(message: string): void {
    if (status) status.textContent = message;
  }

  function persist(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(readModel()));
    } catch {
      // Storage can be unavailable in private contexts; the demo still works.
    }
  }

  function readModel(): DemoColumn[] {
    return board.columns.map((column) => ({
      value: column.value,
      label: column.label,
      wipLimit: column.wipLimit,
      collapsed: column.collapsed,
      cards: column.cards.map((card) => ({
        value: card.value,
        title: card.label || card.text,
        detail: meta.get(card.value)?.detail ?? '',
        tone: meta.get(card.value)?.tone,
      })),
    }));
  }

  function updateCardActions(card: LmCard, title: string): void {
    for (const button of card.querySelectorAll<HTMLElement>('[slot="actions"]')) {
      const action = button.dataset.action;
      if (action === 'edit') button.setAttribute('aria-label', `Edit ${title}`);
      if (action === 'delete') button.setAttribute('aria-label', `Delete ${title}`);
    }
  }

  function actionButton(action: 'edit' | 'delete', title: string, value: string): LmButton {
    const button = document.createElement('lm-button') as LmButton;
    button.slot = 'actions';
    button.size = 'sm';
    button.variant = 'ghost';
    button.dataset.action = action;
    button.textContent = action === 'edit' ? 'Edit' : 'Delete';
    button.setAttribute('aria-label', `${action === 'edit' ? 'Edit' : 'Delete'} ${title}`);
    if (action === 'edit') {
      button.addEventListener('click', () => openEdit(value));
    } else {
      button.addEventListener('click', () => removeCard(value));
    }
    return button;
  }

  function createCard(card: DemoCard): LmCard {
    const element = document.createElement('lm-card') as LmCard;
    element.value = card.value;
    element.label = card.title;

    const heading = document.createElement('h3');
    heading.slot = 'header';
    heading.textContent = card.title;
    element.append(heading);

    if (card.detail) {
      const detail = document.createElement('p');
      detail.textContent = card.detail;
      element.append(detail);
    }

    if (card.tone) {
      const badge = document.createElement('lm-badge') as LmBadge;
      badge.tone = card.tone;
      badge.textContent =
        card.tone === 'danger' ? 'Blocked' : card.tone === 'warning' ? 'High' : 'New';
      element.append(badge);
    }

    element.append(
      actionButton('edit', card.title, card.value),
      actionButton('delete', card.title, card.value),
    );
    meta.set(card.value, { detail: card.detail, tone: card.tone });
    return element;
  }

  function renderBoard(columns: DemoColumn[]): void {
    meta.clear();
    board.replaceChildren();
    for (const columnModel of columns) {
      const column = document.createElement('lm-column') as LmColumn;
      column.value = columnModel.value;
      column.label = columnModel.label;
      column.collapsible = true;
      column.collapsed = Boolean(columnModel.collapsed);
      if (columnModel.wipLimit) column.wipLimit = columnModel.wipLimit;
      for (const card of columnModel.cards) column.append(createCard(card));
      board.append(column);
    }
    const maxId = [...board.querySelectorAll<LmCard>('lm-card')].reduce((max, card) => {
      const match = /^card-(\d+)$/.exec(card.value);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);
    nextId = Math.max(10, maxId + 1);
    if (wipSelect) {
      const doing = board.columns.find((column) => column.value === 'doing');
      wipSelect.value = doing?.wipLimit ? String(doing.wipLimit) : '';
    }
  }

  function addCard(): void {
    const title = cardInput?.value.trim();
    if (!title) {
      cardInput?.focus();
      setStatus('Enter a card title first.');
      return;
    }
    const columnValue = columnSelect?.value || 'todo';
    const column =
      board.columns.find((candidate) => candidate.value === columnValue) ?? board.columns[0];
    if (!column) return;
    if (column.collapsed) column.collapsed = false;
    const card = createCard({
      value: nextCardValue(),
      title,
      detail: 'Added from the playground.',
    });
    column.append(card);
    if (cardInput) cardInput.value = '';
    persist();
    board.focusCard(card.value);
    setStatus(`Added "${title}" to ${column.label}.`);
  }

  function openEdit(value: string): void {
    const card = [...board.querySelectorAll<LmCard>('lm-card')].find(
      (candidate) => candidate.value === value,
    );
    if (!card) return;
    editingValue = value;
    if (editInput) editInput.value = card.label || card.text;
    dialog?.show();
    if (editInput) editInput.focus();
  }

  function saveEdit(): void {
    if (!editingValue) return;
    const title = editInput?.value.trim();
    if (!title) {
      editInput?.focus();
      return;
    }
    const card = [...board.querySelectorAll<LmCard>('lm-card')].find(
      (candidate) => candidate.value === editingValue,
    );
    if (card) {
      card.label = title;
      const heading = card.querySelector('h3');
      if (heading) heading.textContent = title;
      updateCardActions(card, title);
      setStatus(`Renamed to "${title}".`);
    }
    editingValue = null;
    dialog?.hide();
    persist();
    if (card) board.focusCard(card.value);
  }

  function removeCard(value: string): void {
    const card = [...board.querySelectorAll<LmCard>('lm-card')].find(
      (candidate) => candidate.value === value,
    );
    const column = card?.parentElement as LmColumn | null;
    const title = card ? formatCard(card) : 'Card';
    card?.remove();
    meta.delete(value);
    const next = column?.cards.find((candidate) => !candidate.disabled);
    if (next) board.focusCard(next.value);
    persist();
    setStatus(`Deleted "${title}".`);
  }

  renderBoard(restoreColumns());
  if (reorderSwitch) {
    reorderSwitch.checked = board.reorderable;
    reorderSwitch.addEventListener('lm-change', () => {
      board.reorderable = reorderSwitch.checked;
      setStatus(
        reorderSwitch.checked ? 'Column drag and drop enabled.' : 'Column drag and drop disabled.',
      );
    });
  }
  if (readonlySwitch) {
    readonlySwitch.checked = board.readonly;
    readonlySwitch.addEventListener('lm-change', () => {
      board.readonly = readonlySwitch.checked;
      setStatus(readonlySwitch.checked ? 'Board is readonly.' : 'Board editing enabled.');
    });
  }

  addButton?.addEventListener('click', addCard);
  saveButton?.addEventListener('click', saveEdit);
  cancelButton?.addEventListener('click', () => {
    editingValue = null;
    dialog?.hide();
  });
  dialog?.addEventListener('lm-close', () => {
    editingValue = null;
  });
  cardInput?.addEventListener('keydown', (event) => {
    if ((event as KeyboardEvent).key === 'Enter') {
      event.preventDefault();
      addCard();
    }
  });
  wipSelect?.addEventListener('lm-change', () => {
    const doing = board.columns.find((column) => column.value === 'doing');
    if (doing) {
      doing.wipLimit = wipSelect.value ? Number(wipSelect.value) : undefined;
      setStatus(
        doing.wipLimit
          ? `In progress WIP limit: ${doing.wipLimit}.`
          : 'In progress WIP limit disabled.',
      );
    }
    persist();
  });

  board.addEventListener('lm-card-move', (event) => {
    const detail = (
      event as CustomEvent<{ value: string; to: { column: string; index: number }; source: string }>
    ).detail;
    const card = [...board.querySelectorAll<LmCard>('lm-card')].find(
      (candidate) => candidate.value === detail.value,
    );
    const column = board.columns.find((candidate) => candidate.value === detail.to.column);
    setStatus(
      `${card ? formatCard(card) : detail.value} moved to ${column?.label ?? detail.to.column}, position ${
        detail.to.index + 1
      } (${detail.source}).`,
    );
    persist();
  });
  board.addEventListener('lm-card-activate', (event) => {
    openEdit((event as CustomEvent<{ value: string }>).detail.value);
  });
  board.addEventListener('lm-column-move', (event) => {
    const detail = (event as CustomEvent<{ value: string; to: number; source: string }>).detail;
    const column = board.columns.find((candidate) => candidate.value === detail.value);
    setStatus(
      `${column?.label ?? detail.value} moved to position ${detail.to + 1} (${detail.source}).`,
    );
    persist();
  });
  board.addEventListener('lm-column-collapse', (event) => {
    const detail = (event as CustomEvent<{ value: string; collapsed: boolean }>).detail;
    const column = board.columns.find((candidate) => candidate.value === detail.value);
    setStatus(`${column?.label ?? detail.value} ${detail.collapsed ? 'collapsed' : 'expanded'}.`);
    persist();
  });
}
