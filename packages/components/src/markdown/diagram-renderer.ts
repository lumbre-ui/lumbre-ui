/** Result returned by a Markdown diagram renderer. */
export interface MarkdownDiagram {
  /**
   * SVG markup for the diagram. `lm-markdown` sanitizes it before rendering;
   * include `<title>` and `<desc>` for accessibility.
   */
  svg: string;
}

/** Pluggable renderer for fenced diagram languages in `lm-markdown`. */
export interface MarkdownDiagramRenderer {
  /** Unique identifier. */
  id: string;
  /** Languages this renderer handles, such as `mermaid`. */
  languages: readonly string[];
  /** Higher values are tried first. Defaults to `0`. */
  priority?: number;
  /**
   * Returns a diagram for the source, or `null` to fall back to `lm-code`.
   */
  render(source: string, language: string): MarkdownDiagram | null;
}

interface RegisteredDiagramRenderer {
  renderer: MarkdownDiagramRenderer;
  order: number;
}

const globalRenderers = new Map<string, RegisteredDiagramRenderer>();
const listeners = new Set<() => void>();
let registrationOrder = 0;

function notifyListeners(): void {
  for (const listener of [...listeners]) listener();
}

/**
 * Subscribes to registry changes so an element can re-render when a diagram
 * renderer is registered or removed after it has rendered. Returns a disposer.
 */
export function subscribeMarkdownDiagramRenderers(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Registers a diagram renderer for every `lm-markdown` instance.
 *
 * Importing a renderer module never registers it: the application calls this
 * function during startup. A later registration with the same id replaces the
 * previous one. Returns a disposer that removes this exact renderer.
 */
export function registerMarkdownDiagramRenderer(renderer: MarkdownDiagramRenderer): () => void {
  const registered: RegisteredDiagramRenderer = {
    renderer,
    order: (registrationOrder += 1),
  };
  globalRenderers.set(renderer.id, registered);
  notifyListeners();

  return () => {
    if (globalRenderers.get(renderer.id) === registered) {
      globalRenderers.delete(renderer.id);
      notifyListeners();
    }
  };
}

/** Removes a globally registered diagram renderer by id. */
export function unregisterMarkdownDiagramRenderer(id: string): boolean {
  const removed = globalRenderers.delete(id);
  if (removed) notifyListeners();
  return removed;
}

/** Globally registered diagram renderers, highest priority and most recent first. */
export function getMarkdownDiagramRenderers(): readonly MarkdownDiagramRenderer[] {
  return [...globalRenderers.values()]
    .sort((a, b) => {
      const priority = (b.renderer.priority ?? 0) - (a.renderer.priority ?? 0);
      return priority !== 0 ? priority : b.order - a.order;
    })
    .map((entry) => entry.renderer);
}

/**
 * Finds the diagram renderer for a fence language.
 *
 * Instance renderers are searched before the global registry.
 */
export function resolveMarkdownDiagramRenderer(
  language: string,
  instanceRenderers: readonly MarkdownDiagramRenderer[] = [],
): MarkdownDiagramRenderer | undefined {
  const normalized = language.trim().toLowerCase();
  if (!normalized) return undefined;

  const matches = (renderer: MarkdownDiagramRenderer): boolean =>
    renderer.languages.some(
      (entry) => entry.toLowerCase() === normalized || entry === '*',
    );
  const instance = [...instanceRenderers]
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    .find(matches);
  if (instance) return instance;
  return [...getMarkdownDiagramRenderers()]
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    .find(matches);
}
