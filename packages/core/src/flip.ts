import { prefersReducedMotion } from './media.js';

export interface FlipOptions {
  /** Animation duration in milliseconds. Defaults to 160. */
  duration?: number;
  /** Animation easing. */
  easing?: string;
  /** Element that should move without animating, such as a pointer-dragged item. */
  skip?: Element | null;
}

/**
 * Runs a DOM mutation while animating the affected elements from their previous
 * layout to the new one.
 *
 * The mutation runs synchronously between the two measurements. The draggable
 * item and its layout companions can therefore share the same FLIP animation.
 */
export function animateFlip(
  elements: readonly Element[],
  mutate: () => void,
  options: FlipOptions = {},
): void {
  const reduceMotion = prefersReducedMotion();
  const duration = options.duration ?? 160;
  const easing = options.easing ?? 'cubic-bezier(0.2, 0, 0, 1)';
  const before = new Map<Element, DOMRect>();

  if (!reduceMotion) {
    for (const element of elements) {
      before.set(element, element.getBoundingClientRect());
    }
    for (const element of elements) {
      for (const animation of element.getAnimations?.() ?? []) animation.cancel();
    }
  }

  mutate();

  if (reduceMotion) return;

  for (const element of elements) {
    if (element === options.skip) continue;
    const previous = before.get(element);
    if (!previous || typeof element.animate !== 'function') continue;
    const next = element.getBoundingClientRect();
    const x = previous.left - next.left;
    const y = previous.top - next.top;
    if (x === 0 && y === 0) continue;
    element.animate(
      [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'translate(0, 0)' }],
      { duration, easing },
    );
  }
}
