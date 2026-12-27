/** Canonical SVG element allowlist used by the sanitizer. */
const ALLOWED_TAGS = new Map<string, string>([
  ['svg', 'svg'],
  ['g', 'g'],
  ['defs', 'defs'],
  ['symbol', 'symbol'],
  ['use', 'use'],
  ['path', 'path'],
  ['rect', 'rect'],
  ['circle', 'circle'],
  ['ellipse', 'ellipse'],
  ['line', 'line'],
  ['polyline', 'polyline'],
  ['polygon', 'polygon'],
  ['text', 'text'],
  ['tspan', 'tspan'],
  ['title', 'title'],
  ['desc', 'desc'],
  ['clippath', 'clipPath'],
  ['mask', 'mask'],
  ['pattern', 'pattern'],
  ['lineargradient', 'linearGradient'],
  ['radialgradient', 'radialGradient'],
  ['stop', 'stop'],
  ['marker', 'marker'],
]);

const DROPPED_ELEMENTS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'style',
  'template',
  'animate',
  'animatemotion',
  'animatetransform',
  'set',
  'handler',
  'listener',
]);

const ALLOWED_ATTRS = new Set([
  'xmlns',
  'xmlns:xlink',
  'viewbox',
  'width',
  'height',
  'x',
  'y',
  'x1',
  'x2',
  'y1',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'd',
  'points',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-opacity',
  'opacity',
  'transform',
  'rotate',
  'id',
  'class',
  'clip-path',
  'clip-rule',
  'mask',
  'marker-start',
  'marker-mid',
  'marker-end',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'text-anchor',
  'dominant-baseline',
  'role',
  'dx',
  'dy',
  'preserveaspectratio',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientunits',
  'gradienttransform',
  'patternunits',
  'patterncontentunits',
  'patterntransform',
  'fx',
  'fy',
  'spreadmethod',
]);

const HREF_ATTRS = new Set(['href', 'xlink:href']);

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&#34;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function safeValue(name: string, value: string): boolean {
  if (name === 'xmlns' || name === 'xmlns:xlink') return true;
  if (HREF_ATTRS.has(name)) return value.trim().startsWith('#');
  if (name.startsWith('on')) return false;
  if (/^\s*(?:javascript|vbscript|data):/i.test(value)) return false;
  if (/\bexpression\s*\(/i.test(value)) return false;
  if (/\burl\s*\(/i.test(value) && !/\burl\s*\(\s*['"]?#/i.test(value)) return false;
  return true;
}

function findTagEnd(source: string, start: number): number {
  let quote: string | undefined;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (char === quote) quote = undefined;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === '>') return index;
  }
  return -1;
}

function scanAttributes(raw: string): Array<[string, string | null]> {
  const attrs: Array<[string, string | null]> = [];
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw)) !== null) {
    const name = match[1];
    if (!name) continue;
    const value = match[2] ?? match[3] ?? match[4] ?? null;
    attrs.push([name, value]);
  }
  return attrs;
}

function sanitizeAttributes(raw: string): string {
  const parts: string[] = [];
  for (const [rawName, rawValue] of scanAttributes(raw)) {
    if (!/^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/.test(rawName)) continue;
    const name = rawName.toLowerCase();
    const value = rawValue ?? '';
    if (name.startsWith('on')) continue;
    if (HREF_ATTRS.has(name)) {
      if (!safeValue(name, value)) continue;
    } else if (!ALLOWED_ATTRS.has(name) && !name.startsWith('aria-') && !name.startsWith('data-')) {
      continue;
    }
    if (!safeValue(name, value)) continue;
    parts.push(rawValue === null ? rawName : `${rawName}="${escapeAttr(value)}"`);
  }
  return parts.length > 0 ? ` ${parts.join(' ')}` : '';
}

/**
 * Sanitizes SVG markup with an allowlist.
 *
 * Removes active content (`script`, `foreignObject`, event handlers, inline
 * styles), external references and unsafe URLs while preserving basic shapes,
 * paths, text, gradients and accessibility attributes. Safe for SSR because it
 * does not touch the DOM.
 */
export function sanitizeSvgMarkup(source: string): string {
  if (typeof source !== 'string' || source.trim() === '') return '';
  let output = '';
  let index = 0;
  const dropped: string[] = [];

  while (index < source.length) {
    const nextTag = source.indexOf('<', index);
    if (nextTag < 0) {
      if (dropped.length === 0) output += source.slice(index);
      break;
    }
    if (nextTag > index && dropped.length === 0) output += source.slice(index, nextTag);
    if (source.startsWith('<!--', nextTag)) {
      const end = source.indexOf('-->', nextTag + 4);
      index = end < 0 ? source.length : end + 3;
      continue;
    }
    if (source.startsWith('<![CDATA[', nextTag)) {
      const end = source.indexOf(']]>', nextTag + 9);
      if (dropped.length === 0 && end > 0) {
        output += escapeText(source.slice(nextTag + 9, end));
      }
      index = end < 0 ? source.length : end + 3;
      continue;
    }
    if (source.startsWith('<?', nextTag)) {
      const end = source.indexOf('?>', nextTag + 2);
      index = end < 0 ? source.length : end + 2;
      continue;
    }
    if (source.startsWith('<!', nextTag)) {
      const end = findTagEnd(source, nextTag + 2);
      index = end < 0 ? source.length : end + 1;
      continue;
    }
    const end = findTagEnd(source, nextTag + 1);
    if (end < 0) break;
    const content = source.slice(nextTag + 1, end).trim();
    index = end + 1;
    if (content.startsWith('/')) {
      const name = content.slice(1).trim().toLowerCase();
      if (dropped.length > 0) {
        if (dropped.at(-1) === name) dropped.pop();
        continue;
      }
      const tag = ALLOWED_TAGS.get(name);
      if (tag) output += `</${tag}>`;
      continue;
    }
    const selfClosing = content.endsWith('/');
    const body = selfClosing ? content.slice(0, -1).trim() : content;
    const nameMatch = /^([^\s/>]+)/.exec(body);
    const name = nameMatch?.[1]?.toLowerCase() ?? '';
    if (!name) continue;
    if (dropped.length > 0) {
      if (!selfClosing) dropped.push(name);
      continue;
    }
    if (DROPPED_ELEMENTS.has(name)) {
      if (!selfClosing) dropped.push(name);
      continue;
    }
    const tag = ALLOWED_TAGS.get(name);
    if (!tag) continue;
    const attrs = sanitizeAttributes(body.slice(nameMatch?.[1]?.length ?? 0));
    output += selfClosing ? `<${tag}${attrs}/>` : `<${tag}${attrs}>`;
  }
  return output.trim();
}

/** Builds an image-safe data URL from sanitized SVG markup. */
export function svgDataUrl(markup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}
