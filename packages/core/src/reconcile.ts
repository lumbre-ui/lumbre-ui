/**
 * Descriptor of a keyed child reconciled into a container.
 *
 * Existing elements keep their identity and state (selection, focus, expanded
 * state, listeners) when their key stays in the list.
 */
export interface KeyedChild<T extends Element = HTMLElement> {
  /** Stable, non-empty key used to match existing children. */
  key: string;
  /** Existing element to insert when the key is new. Takes precedence over `create`. */
  element?: T;
  /** Creates the element when the key is new and `element` is not provided. */
  create?: () => T;
  /** Updates a reused or newly created element. */
  update?: (element: T, index: number) => void;
}

/** Options for `reconcileKeyedChildren`. */
export interface ReconcileOptions<T extends Element = HTMLElement> {
  /**
   * Reads the stable key of an existing child. Defaults to `data-key`,
   * `value` (property or attribute) and `id`, in that order.
   */
  keyOf?: (element: T) => string | null | undefined;
  /**
   * Selects which direct element children participate in the update. Defaults
   * to every element child; matched children without a key are left untouched.
   */
  match?: (element: Element) => boolean;
}

/** Outcome of `reconcileKeyedChildren`. */
export interface ReconcileResult<T extends Element = HTMLElement> {
  /** Managed elements in their final order. */
  elements: T[];
  /** Keys created during the update. */
  created: string[];
  /** Keys reused from existing children. */
  reused: string[];
  /** Keys removed because they were no longer requested or duplicated. */
  removed: string[];
}

function defaultKeyOf(element: Element): string | null {
  const dataKey = element.getAttribute('data-key');
  if (dataKey) return dataKey;
  const value = (element as Element & { value?: unknown }).value;
  if (typeof value === 'string' && value) return value;
  const valueAttr = element.getAttribute('value');
  if (valueAttr) return valueAttr;
  return element.id || null;
}

/**
 * Reconciles a container's keyed children without rebuilding the whole DOM.
 *
 * Existing children are matched by key and reused, new children are inserted,
 * obsolete or duplicate keyed children are removed, and only out-of-order
 * nodes move. Managed children are parked after any unmatched siblings in the
 * requested order, so an unchanged list performs no DOM mutations.
 */
export function reconcileKeyedChildren<T extends Element = HTMLElement>(
  parent: Element,
  items: readonly KeyedChild<T>[],
  options: ReconcileOptions<T> = {},
): ReconcileResult<T> {
  const keyOf = options.keyOf ?? ((element: T) => defaultKeyOf(element));
  const match = options.match ?? (() => true);

  const existing = new Map<string, T>();
  const duplicates: T[] = [];
  for (const child of Array.from(parent.children)) {
    if (!match(child)) continue;
    const key = keyOf(child as T);
    if (!key) continue;
    if (existing.has(key)) {
      duplicates.push(child as T);
      continue;
    }
    existing.set(key, child as T);
  }

  const desired: Array<{ key: string; item: KeyedChild<T> }> = [];
  const desiredKeys = new Set<string>();
  for (const item of items) {
    if (!item.key || desiredKeys.has(item.key)) continue;
    desiredKeys.add(item.key);
    desired.push({ key: item.key, item });
  }

  const removed: string[] = [];
  for (const duplicate of duplicates) {
    const key = keyOf(duplicate);
    duplicate.remove();
    if (key) removed.push(key);
  }
  for (const [key, element] of existing) {
    if (desiredKeys.has(key)) continue;
    element.remove();
    existing.delete(key);
    removed.push(key);
  }

  const elements: T[] = [];
  const created: string[] = [];
  const reused: string[] = [];
  for (const { key, item } of desired) {
    let element = existing.get(key);
    if (element) {
      reused.push(key);
    } else {
      const candidate = item.element ?? item.create?.();
      if (!candidate) {
        throw new Error(`Missing element factory for key "${key}"`);
      }
      element = candidate;
      created.push(key);
      if (!options.keyOf && defaultKeyOf(element) !== key) {
        element.setAttribute('data-key', key);
      }
      existing.set(key, element);
    }
    elements.push(element);
  }

  let anchor: Element | null = null;
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const element = elements[index]!;
    if (element.parentNode !== parent || element.nextElementSibling !== anchor) {
      parent.insertBefore(element, anchor);
    }
    anchor = element;
  }

  for (let index = 0; index < desired.length; index += 1) {
    const { item } = desired[index]!;
    item.update?.(elements[index]!, index);
  }

  return { elements, created, reused, removed };
}

/**
 * Resolves the active key after a collection update.
 *
 * The current active key wins when it still exists, then the first preferred
 * fallback key (for example the selected enabled item), then the first key. An
 * empty collection yields an empty string.
 */
export function resolveActiveKey(
  activeKey: string,
  keys: readonly string[],
  preferredKeys: readonly string[] = [],
): string {
  if (activeKey && keys.includes(activeKey)) return activeKey;
  for (const key of preferredKeys) {
    if (key && keys.includes(key)) return key;
  }
  return keys[0] ?? '';
}
