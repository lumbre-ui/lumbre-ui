import { css } from 'lit';

export const markdownStyles = css`
  :host {
    display: block;
    color-scheme: inherit;

    --lm-markdown-gap: 1em;
    --lm-markdown-heading-gap: 1.4em;
    --lm-markdown-code-bg: var(--lm-color-surface-sunken, #f6f7f9);
    --lm-markdown-quote-border: var(--lm-color-accent, #4666e0);
    --lm-markdown-diagram-bg: var(--lm-color-surface-sunken, #f6f7f9);
    --lm-markdown-diagram-border: var(--lm-color-border, #dfe3ea);
    --lm-markdown-diagram-fg: var(--lm-color-text, #16181d);
    --lm-markdown-diagram-accent: var(--lm-color-accent, #4666e0);
  }

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  .base {
    color: var(--lm-color-text, #16181d);
    font-family: var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif);
    font-size: var(--lm-text-base-size, 0.875rem);
    line-height: var(--lm-text-base-line, 1.25rem);
    overflow-wrap: anywhere;
  }

  .content {
    display: flow-root;
  }

  .content > :first-child {
    margin-block-start: 0;
  }

  .content > :last-child {
    margin-block-end: 0;
  }

  p {
    margin-block: var(--lm-markdown-gap);
  }

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    margin-block: var(--lm-markdown-heading-gap) 0.5em;
    color: var(--lm-color-text, #16181d);
    font-family: var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif);
    font-weight: var(--lm-weight-semibold, 600);
    line-height: 1.25;
  }

  h1 {
    font-size: var(--lm-text-2xl-size, 1.5rem);
  }

  h2 {
    padding-block-end: 0.25em;
    border-block-end: 1px solid var(--lm-color-border, #dfe3ea);
    font-size: var(--lm-text-xl-size, 1.25rem);
  }

  h3 {
    font-size: var(--lm-text-lg-size, 1.125rem);
  }

  h4 {
    font-size: var(--lm-text-md-size, 1rem);
  }

  h5,
  h6 {
    font-size: var(--lm-text-base-size, 0.875rem);
  }

  ul,
  ol {
    margin-block: var(--lm-markdown-gap);
    padding-inline-start: 1.5em;
  }

  li > ul,
  li > ol {
    margin-block: 0.25em;
  }

  li + li {
    margin-block-start: 0.25em;
  }

  blockquote {
    margin-block: var(--lm-markdown-gap);
    margin-inline: 0;
    padding-inline-start: var(--lm-space-4, 1rem);
    border-inline-start: 3px solid var(--lm-markdown-quote-border);
    color: var(--lm-color-text-muted, #5b6472);
  }

  blockquote > :first-child {
    margin-block-start: 0;
  }

  blockquote > :last-child {
    margin-block-end: 0;
  }

  code {
    padding: 0.1em 0.35em;
    border-radius: var(--lm-radius-sm, 0.375rem);
    background: var(--lm-markdown-code-bg);
    font-family: var(--lm-font-mono, ui-monospace, monospace);
    font-size: 0.92em;
  }

  pre {
    margin-block: var(--lm-markdown-gap);
    padding: var(--lm-space-4, 1rem);
    overflow: auto;
    border: 1px solid var(--lm-color-border, #dfe3ea);
    border-radius: var(--lm-radius-md, 0.625rem);
    background: var(--lm-markdown-code-bg);
    font-family: var(--lm-font-mono, ui-monospace, monospace);
    font-size: var(--lm-text-sm-size, 0.8125rem);
    line-height: 1.6;
    white-space: pre;
  }

  lm-code {
    display: block;
    margin-block: var(--lm-markdown-gap);
  }

  .diagram {
    margin-block: var(--lm-markdown-gap);
    margin-inline: 0;
    padding: var(--lm-space-4, 1rem);
    overflow: auto;
    border: 1px solid var(--lm-markdown-diagram-border);
    border-radius: var(--lm-radius-md, 0.625rem);
    background: var(--lm-markdown-diagram-bg);
  }

  .diagram svg {
    display: block;
    inline-size: 100%;
    block-size: auto;
    max-inline-size: 100%;
    margin-inline: auto;
  }

  .mermaid-node-shape {
    fill: var(--lm-color-surface, #fff);
    stroke: var(--lm-markdown-diagram-accent);
    stroke-width: 1.5;
    stroke-linejoin: round;
  }

  .mermaid-node-shape-outline {
    fill: none;
    stroke: var(--lm-markdown-diagram-accent);
    stroke-width: 1.5;
  }

  .mermaid-label,
  .mermaid-edge-label {
    fill: var(--lm-markdown-diagram-fg);
    font-family: var(--lm-font-sans, ui-sans-serif, system-ui, sans-serif);
    text-anchor: middle;
    dominant-baseline: middle;
  }

  .mermaid-label {
    font-size: 14px;
    font-weight: 500;
  }

  .mermaid-edge-label {
    font-size: 12px;
  }

  .mermaid-edge {
    fill: none;
    stroke: var(--lm-color-text-muted, #5b6472);
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .mermaid-edge--dotted {
    stroke-dasharray: 4 4;
  }

  .mermaid-edge--thick {
    stroke-width: 2.5;
  }

  .mermaid-arrowhead {
    fill: var(--lm-color-text-muted, #5b6472);
    stroke: none;
  }

  .mermaid-endpoint {
    fill: var(--lm-color-surface, #fff);
    stroke: var(--lm-color-text-muted, #5b6472);
    stroke-width: 1.5;
  }

  .mermaid-edge-label-bg {
    fill: var(--lm-markdown-diagram-bg);
    stroke: var(--lm-markdown-diagram-border);
    stroke-width: 1;
  }

  a {
    color: var(--lm-color-accent-text, #2a3f9e);
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 0.15em;
  }

  a:hover {
    color: var(--lm-color-accent, #4666e0);
  }

  a:focus-visible {
    outline: 2px solid var(--lm-color-focus, #4666e0);
    outline-offset: 2px;
    border-radius: var(--lm-radius-sm, 0.375rem);
  }

  img {
    display: block;
    max-inline-size: 100%;
    block-size: auto;
    margin-block: var(--lm-markdown-gap);
    border-radius: var(--lm-radius-md, 0.625rem);
  }

  hr {
    margin-block: calc(var(--lm-markdown-gap) * 1.5);
    border: 0;
    border-block-start: 1px solid var(--lm-color-border, #dfe3ea);
  }

  .fallback {
    margin: 0;
  }

  @media (forced-colors: active) {
    .base {
      color: CanvasText;
    }

    h1,
    h2,
    h3,
    h4,
    h5,
    h6,
    a {
      color: CanvasText;
    }

    blockquote {
      border-inline-start-color: CanvasText;
    }

    code,
    pre,
    .diagram {
      border: 1px solid CanvasText;
      background: Canvas;
    }

    .mermaid-node-shape,
    .mermaid-node-shape-outline,
    .mermaid-edge,
    .mermaid-endpoint {
      forced-color-adjust: none;
      stroke: CanvasText;
    }

    .mermaid-node-shape,
    .mermaid-endpoint {
      fill: Canvas;
    }

    .mermaid-arrowhead {
      forced-color-adjust: none;
      fill: CanvasText;
    }

    .mermaid-label,
    .mermaid-edge-label {
      fill: CanvasText;
    }

    .mermaid-edge-label-bg {
      fill: Canvas;
      stroke: CanvasText;
    }
  }
`;
