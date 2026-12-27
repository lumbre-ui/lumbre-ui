import type { ReactiveController, ReactiveControllerHost } from 'lit';

export interface ItemCollectionItem {
  element: HTMLElement;
  value: string;
  label: string;
  disabled: boolean;
  selected: boolean;
}

export interface ItemCollectionHost extends ReactiveControllerHost, HTMLElement {}

interface ItemLike extends HTMLElement {
  value?: string;
  label?: string;
  text?: string;
  disabled?: boolean;
}

/**
 * Discovers and normalizes option-like children for listbox, menu and combobox
 * controllers. It is semantic-neutral: consumers apply roles and selection.
 */
export class ItemCollectionController implements ReactiveController {
  private readonly host: ItemCollectionHost;
  private observer?: MutationObserver;
  private currentVersion = 0;

  constructor(host: ItemCollectionHost) {
    this.host = host;
    host.addController(this);
  }

  /** Increments whenever the light DOM item collection changes. */
  get version(): number {
    return this.currentVersion;
  }

  hostConnected(): void {
    if (typeof MutationObserver === 'undefined') return;

    this.observer = new MutationObserver(() => {
      this.currentVersion += 1;
      this.host.requestUpdate();
    });
    this.observer.observe(this.host, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['value', 'label', 'disabled'],
    });
  }

  hostDisconnected(): void {
    this.observer?.disconnect();
    this.observer = undefined;
  }

  get items(): ItemCollectionItem[] {
    const children = this.host.children ?? [];
    return Array.from(children).flatMap((child) => {
      const item = this.normalize(child);
      return item ? [item] : [];
    });
  }

  get enabledItems(): ItemCollectionItem[] {
    return this.items.filter((item) => !item.disabled);
  }

  findByValue(value: string): ItemCollectionItem | undefined {
    return this.items.find((item) => item.value === value);
  }

  indexOf(value: string): number {
    return this.items.findIndex((item) => item.value === value);
  }

  firstEnabled(): ItemCollectionItem | undefined {
    return this.enabledItems[0];
  }

  lastEnabled(): ItemCollectionItem | undefined {
    return this.enabledItems[this.enabledItems.length - 1];
  }

  nextEnabled(value: string, direction: 1 | -1): ItemCollectionItem | undefined {
    const items = this.items;
    if (items.length === 0) return undefined;

    const index = this.indexOf(value);
    // Start before the first item when the value is unknown so `+1` returns the
    // first enabled item, and before the last item for `-1`.
    const start = index >= 0 ? index : direction === 1 ? -1 : 0;
    for (let step = 1; step <= items.length; step += 1) {
      const index = (start + direction * step + items.length) % items.length;
      const item = items[index];
      if (item && !item.disabled) return item;
    }

    return undefined;
  }

  private normalize(child: Element): ItemCollectionItem | undefined {
    if (child.localName === 'option') {
      const option = child as HTMLOptionElement;
      const value = option.value ?? child.getAttribute('value') ?? '';
      const label =
        option.label || child.getAttribute('label') || child.textContent?.trim() || value;
      return {
        element: option,
        value,
        label,
        disabled: option.disabled ?? child.hasAttribute('disabled'),
        selected: option.defaultSelected ?? child.hasAttribute('selected'),
      };
    }

    const candidate = child as ItemLike;
    if (typeof candidate.value !== 'string') return undefined;
    if (typeof candidate.label !== 'string' && typeof candidate.textContent !== 'string') {
      return undefined;
    }

    return {
      element: candidate,
      value: candidate.value,
      label:
        (typeof candidate.label === 'string' && candidate.label) ||
        (typeof candidate.text === 'string' && candidate.text.trim()) ||
        candidate.textContent?.trim() ||
        candidate.value,
      disabled: candidate.disabled === true,
      selected:
        (typeof (candidate as ItemLike & { selected?: boolean }).selected === 'boolean' &&
          (candidate as ItemLike & { selected?: boolean }).selected === true) ||
        false,
    };
  }
}
