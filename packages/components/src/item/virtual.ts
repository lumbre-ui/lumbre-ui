import type { KeyedChild, ReconcileResult } from '@lumbre-ui/core';

/** Normalizes a configurable fixed row height. */
export function normalizeRowHeight(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Normalizes the number of rows kept above and below the viewport. */
export function normalizeOverscan(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/**
 * Resolves how many rows fit in the viewport plus both overscan bands.
 *
 * When the viewport has not been measured yet (SSR, first paint or tests), a
 * deterministic eight-row fallback keeps the initial window bounded.
 */
export function virtualWindowSize(
  viewportHeight: number,
  rowHeight: number,
  overscan: number,
  fallbackRows = 8,
): number {
  const safeRowHeight = Math.max(1, rowHeight);
  const height =
    Number.isFinite(viewportHeight) && viewportHeight > 0
      ? viewportHeight
      : safeRowHeight * fallbackRows;
  const visible = Math.max(1, Math.ceil(height / safeRowHeight));
  return visible + normalizeOverscan(overscan) * 2;
}

/**
 * Reconciles keyed elements kept in a logical array instead of the live DOM.
 *
 * Existing elements keep identity and state; duplicates and obsolete keys are
 * removed, new elements are created lazily through `create`, and descriptors
 * update in the requested order. The caller decides which returned elements
 * are attached to the live window.
 */
export function reconcileVirtualItems<T extends HTMLElement>(
  existing: readonly T[],
  items: readonly KeyedChild<T>[],
  options: {
    keyOf: (element: T) => string;
    create: (key: string) => T;
  },
): ReconcileResult<T> {
  const byKey = new Map<string, T>();
  const duplicates: T[] = [];
  for (const element of existing) {
    const key = options.keyOf(element);
    if (!key) continue;
    if (byKey.has(key)) {
      duplicates.push(element);
      continue;
    }
    byKey.set(key, element);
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
    const key = options.keyOf(duplicate);
    duplicate.remove();
    if (key) removed.push(key);
  }
  for (const [key, element] of [...byKey]) {
    if (desiredKeys.has(key)) continue;
    element.remove();
    byKey.delete(key);
    removed.push(key);
  }

  const elements: T[] = [];
  const created: string[] = [];
  const reused: string[] = [];
  for (const { key, item } of desired) {
    let element = byKey.get(key);
    if (element) {
      reused.push(key);
    } else {
      element = item.element ?? item.create?.() ?? options.create(key);
      element.remove();
      if (options.keyOf(element) !== key) {
        (element as HTMLElement & { value?: string }).value = key;
        if (options.keyOf(element) !== key) element.setAttribute('data-key', key);
      }
      created.push(key);
      byKey.set(key, element);
    }
    elements.push(element);
  }

  for (let index = 0; index < desired.length; index += 1) {
    desired[index]?.item.update?.(elements[index]!, index);
  }

  return { elements, created, reused, removed };
}
