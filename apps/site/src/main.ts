import { html, render, type TemplateResult } from 'lit';
import '@lumbre-ui/tokens/tokens.css';
import '@lumbre-ui/tokens/base.css';
import './site.css';
import { normalizePathname, withBase } from './routes.js';
import { version } from './docs/generated/version.js';

const root = document.querySelector<HTMLElement>('#site');
if (!root) throw new Error('Missing #site root');
const site: HTMLElement = root;

type Section = 'home' | 'docs' | 'not-found';

const DOCS_PREFIXES = ['guides', 'components', 'recipes', 'adr', 'overview', 'reference'];

function currentPath(): string {
  return normalizePathname(window.location.pathname, import.meta.env.BASE_URL);
}

function siteHref(route: string): string {
  return withBase(route, import.meta.env.BASE_URL);
}

function sectionFor(path: string): Section {
  if (path === '/docs' || path.startsWith('/docs/')) return 'docs';
  if (path === '/') return 'home';
  return 'not-found';
}

/** Maps old hash-only URLs to the new section routes. */
function legacyRedirect(path: string): boolean {
  if (path !== '/' || !window.location.hash.startsWith('#/')) return false;

  const raw = window.location.hash.slice(2);
  if (raw.startsWith('lm-')) {
    window.location.replace(`${siteHref('/docs')}#/components/${raw.slice(3)}`);
    return true;
  }

  const docs =
    raw === '' || DOCS_PREFIXES.some((prefix) => raw === prefix || raw.startsWith(`${prefix}/`));
  if (!docs) return false;

  window.location.replace(`${siteHref('/docs')}${window.location.hash}`);
  return true;
}

function topbar(section: Section): TemplateResult {
  return html`
    <header class="site-topbar">
      <a class="site-brand" href=${siteHref('/')}>
        <span class="site-brand-mark" aria-hidden="true">L</span>
        <span>Lumbre UI</span>
      </a>
      <span class="site-version" aria-label=${`Version ${version}`}>v${version}</span>
      <nav aria-label="Site">
        <a href=${siteHref('/docs')} aria-current=${section === 'docs' ? 'page' : undefined}
          >Docs</a
        >
        <a
          href="https://github.com/sponsors/janitochvvll2311"
          target="_blank"
          rel="noreferrer noopener"
          >Sponsor</a
        >
      </nav>
    </header>
  `;
}

function homePage(): TemplateResult {
  const docs = siteHref('/docs');
  return html`
    <main class="site-page home">
      <p class="site-eyebrow">Lumbre UI · Lit 3 web components</p>
      <h1>Interfaces that feel built to last.</h1>
      <p class="site-lead">
        Lumbre UI is a Lit 3 component library with design tokens, accessible interactions, adaptive
        overlays, SSR and React/Vue wrappers. Read the guides, browse all 86 components with live
        playgrounds, or inspect the generated API reference.
      </p>

      <div class="site-actions">
        <a class="site-button primary" href=${docs}>Open the documentation</a>
        <a class="site-button" href=${`${docs}#/components/button`}>Browse components</a>
        <a class="site-button" href=${`${docs}#/reference`}>API reference</a>
      </div>

      <div class="site-sections">
        <a class="site-card" href=${`${docs}#/guides`}>
          <span class="site-card-kicker">Guides</span>
          <strong>Contracts and foundations</strong>
          <span> API guidelines, accessibility, theming, responsive contracts, SSR and i18n. </span>
        </a>
        <a class="site-card" href=${`${docs}#/components/button`}>
          <span class="site-card-kicker">Components</span>
          <strong>86 elements, live playgrounds</strong>
          <span>
            Usage, API tables, accessibility notes and interactive controls for every lm-*
            component.
          </span>
        </a>
        <a class="site-card" href=${`${docs}#/reference`}>
          <span class="site-card-kicker">Reference</span>
          <strong>Generated API reference</strong>
          <span>
            Attributes, properties, events, slots, parts and CSS custom properties from the Custom
            Elements Manifest.
          </span>
        </a>
        <a class="site-card" href=${`${docs}#/recipes/table-cards`}>
          <span class="site-card-kicker">Recipes</span>
          <strong>Compositions that ship</strong>
          <span>Responsive tables and cards, REPL composition and framework integration.</span>
        </a>
      </div>

      <p class="site-meta">
        Popular pages:
        <a href=${`${docs}#/guides/api-guidelines`}>API guidelines</a>,
        <a href=${`${docs}#/guides/accessibility`}>accessibility</a>,
        <a href=${`${docs}#/guides/theming`}>theming</a> and
        <a href=${`${docs}#/components/button`}>lm-button</a>.
      </p>

      <p class="site-meta">
        Install with <code>bun add @lumbre-ui/components @lumbre-ui/core @lumbre-ui/tokens</code>
        or
        <code>npm install @lumbre-ui/components @lumbre-ui/core @lumbre-ui/tokens</code>
      </p>
    </main>
  `;
}
function notFound(): TemplateResult {
  return html`
    <main class="site-page">
      <p class="site-eyebrow">404</p>
      <h1>Page not found</h1>
      <p class="site-lead">
        There is no page at <code>${window.location.pathname}</code>. The site exposes the
        documentation at <code>${siteHref('/docs')}</code>.
      </p>
      <div class="site-actions">
        <a class="site-button primary" href=${siteHref('/')}>Go home</a>
        <a class="site-button" href=${siteHref('/docs')}>Documentation</a>
      </div>
    </main>
  `;
}

function shell(section: Section): TemplateResult {
  return html`
    ${topbar(section)}
    <div id="app">
      ${section === 'home' ? homePage() : section === 'not-found' ? notFound() : ''}
    </div>
  `;
}

const RELOAD_KEY = 'lm-site-chunk-reload';

function readReloadFlag(): boolean {
  try {
    return sessionStorage.getItem(RELOAD_KEY) === '1';
  } catch {
    return false;
  }
}

function writeReloadFlag(value: boolean): void {
  try {
    if (value) sessionStorage.setItem(RELOAD_KEY, '1');
    else sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    // Session storage can be unavailable; the reload guard is best-effort.
  }
}

/**
 * A chunk request fails when the document outlives the build it was loaded
 * from (the hashed chunk no longer exists after a deploy) or when the network
 * drops the request on a flaky mobile connection. Both are fixed by loading
 * the page again, so recover once before surfacing the error.
 */
function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error) || error.name !== 'TypeError') return false;
  return /dynamically imported module|importing a module script failed|error loading dynamically imported module/i.test(
    error.message,
  );
}

let reloading = false;

/**
 * Reloads the page at most once per document and once across documents. Vite
 * dispatches `vite:preloadError` after a failed import has already settled, so
 * both paths share the same guard and never start a reload loop.
 */
function recoverFromChunkError(): boolean {
  if (reloading) return true;
  if (readReloadFlag()) return false;
  reloading = true;
  writeReloadFlag(true);
  window.location.reload();
  return true;
}

async function boot(): Promise<void> {
  const path = currentPath();
  if (legacyRedirect(path)) return;

  const section = sectionFor(path);
  render(shell(section), site);

  if (section === 'docs') {
    await import('./docs/docs-app.js');
  }
  writeReloadFlag(false);
}

function showBootError(error: unknown): void {
  const app = document.querySelector<HTMLElement>('#app');
  if (!app) return;
  app.innerHTML = `
    <main class="site-page">
      <h1>Could not start the page</h1>
      <p class="site-lead">
        The page could not load its code. Check the connection and try again.
      </p>
      <div class="site-actions">
        <button class="site-button primary" type="button">Reload</button>
      </div>
      <pre></pre>
    </main>
  `;
  app.querySelector('button')?.addEventListener('click', () => {
    writeReloadFlag(false);
    window.location.reload();
  });
  const pre = app.querySelector('pre');
  if (pre)
    pre.textContent = error instanceof Error ? (error.stack ?? error.message) : String(error);
}

window.addEventListener('vite:preloadError', () => {
  recoverFromChunkError();
});

void boot().catch((error: unknown) => {
  if (isChunkLoadError(error) && recoverFromChunkError()) return;
  showBootError(error);
});
