import { msg } from '@lumbre-ui/core/i18n';
import type { MarkdownDiagram, MarkdownDiagramRenderer } from './diagram-renderer.js';

type FlowDirection = 'TD' | 'TB' | 'BT' | 'RL' | 'LR';
type FlowShape =
  | 'rect'
  | 'round'
  | 'stadium'
  | 'subroutine'
  | 'cylinder'
  | 'circle'
  | 'double-circle'
  | 'diamond'
  | 'hexagon'
  | 'parallelogram'
  | 'parallelogram-alt'
  | 'trapezoid'
  | 'trapezoid-alt'
  | 'asymmetric';
type FlowEdgeStyle = 'solid' | 'dotted' | 'thick';
type FlowEndpoint = 'none' | 'arrow' | 'circle' | 'cross';

interface FlowNode {
  id: string;
  label: string;
  shape: FlowShape;
}

interface FlowEdge {
  from: string;
  to: string;
  label: string;
  style: FlowEdgeStyle;
  start: FlowEndpoint;
  end: FlowEndpoint;
}

interface ParsedFlowchart {
  direction: FlowDirection;
  title: string;
  description: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
}

interface NodeLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  lines: string[];
  shape: FlowShape;
}

interface ParsedLink {
  label: string;
  style: FlowEdgeStyle;
  start: FlowEndpoint;
  end: FlowEndpoint;
  next: number;
}

const MAX_NODES = 120;
const MAX_EDGES = 240;
const PADDING = 24;
const RANK_GAP = 64;
const NODE_GAP = 28;
const MAX_LABEL_CHARS = 22;
const LABEL_LINE_HEIGHT = 18;

const SHAPE_OPENERS: ReadonlyArray<{
  open: string;
  close: string;
  shape: FlowShape;
}> = [
  { open: '(((', close: ')))', shape: 'double-circle' },
  { open: '((', close: '))', shape: 'circle' },
  { open: '([', close: '])', shape: 'stadium' },
  { open: '[[', close: ']]', shape: 'subroutine' },
  { open: '[(', close: ')]', shape: 'cylinder' },
  { open: '{{', close: '}}', shape: 'hexagon' },
  { open: '[/', close: '/]', shape: 'parallelogram' },
  { open: '[/', close: '\\]', shape: 'trapezoid' },
  { open: '[\\', close: '\\]', shape: 'parallelogram-alt' },
  { open: '[\\', close: '/]', shape: 'trapezoid-alt' },
  { open: '[', close: ']', shape: 'rect' },
  { open: '(', close: ')', shape: 'round' },
  { open: '{', close: '}', shape: 'diamond' },
  { open: '>', close: ']', shape: 'asymmetric' },
];

function isSpace(character: string | undefined): boolean {
  return character === ' ' || character === '\t';
}

function skipSpaces(text: string, index: number): number {
  let cursor = index;
  while (cursor < text.length && isSpace(text[cursor])) cursor += 1;
  return cursor;
}

function stripComment(line: string): string {
  let quote = '';
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index] ?? '';
    if (quote) {
      if (character === '\\') index += 1;
      else if (character === quote) quote = '';
      continue;
    }
    if (character === '"' || character === "'" || character === '`') {
      quote = character;
      continue;
    }
    if (character === '%' && line[index + 1] === '%') return line.slice(0, index);
  }
  return line;
}

function splitStatements(line: string): string[] {
  const statements: string[] = [];
  let start = 0;
  let quote = '';
  let depth = 0;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index] ?? '';
    if (quote) {
      if (character === '\\') index += 1;
      else if (character === quote) quote = '';
      continue;
    }
    if (character === '"' || character === "'" || character === '`') {
      quote = character;
      continue;
    }
    if ('([{'.includes(character)) {
      depth += 1;
      continue;
    }
    if (')]}'.includes(character)) {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (character === ';' && depth === 0) {
      statements.push(line.slice(start, index));
      start = index + 1;
    }
  }

  statements.push(line.slice(start));
  return statements.map((statement) => statement.trim()).filter(Boolean);
}

function findClosing(text: string, start: number, closing: string): number {
  let quote = '';
  for (let index = start; index < text.length; index += 1) {
    const character = text[index] ?? '';
    if (quote) {
      if (character === '\\') index += 1;
      else if (character === quote) quote = '';
      continue;
    }
    if (character === '"' || character === "'" || character === '`') {
      quote = character;
      continue;
    }
    if (text.startsWith(closing, index)) return index;
  }
  return -1;
}

function normalizeLabel(raw: string, fallback: string): string {
  let value = raw.trim();
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      value = value.slice(1, -1).replace(/\\(["'\\])/g, '$1');
    } else if (first === '`' && last === '`') {
      value = value.slice(1, -1);
    }
  }
  value = value.replace(/<br\s*\/?>/gi, '\n').trim();
  return value || fallback;
}

function compactLabel(label: string): string {
  return label.replace(/\s+/g, ' ').trim();
}

function readNode(
  text: string,
  start: number,
  nodes: Map<string, FlowNode>,
): { id: string; next: number } | null {
  let index = skipSpaces(text, start);
  if (index >= text.length) return null;
  const idMatch = /^[\p{L}\p{N}_]+/u.exec(text.slice(index));
  if (!idMatch) return null;

  const id = idMatch[0] ?? '';
  index += id.length;

  const shapeStart = skipSpaces(text, index);
  let shape: FlowShape = 'rect';
  let label: string | undefined;
  let next = index;

  for (const candidate of SHAPE_OPENERS) {
    if (!text.startsWith(candidate.open, shapeStart)) continue;
    const closing = findClosing(
      text,
      shapeStart + candidate.open.length,
      candidate.close,
    );
    if (closing === -1) continue;
    label = normalizeLabel(
      text.slice(shapeStart + candidate.open.length, closing),
      id,
    );
    shape = candidate.shape;
    next = closing + candidate.close.length;
    break;
  }

  const classMatch = /^:::[A-Za-z0-9_-]+/.exec(text.slice(next));
  if (classMatch) next += classMatch[0].length;

  const existing = nodes.get(id);
  if (!existing) {
    nodes.set(id, { id, label: label ?? id, shape });
  } else if (label !== undefined) {
    existing.label = label;
    existing.shape = shape;
  }

  return { id, next };
}

function readNodeGroup(
  text: string,
  start: number,
  nodes: Map<string, FlowNode>,
): { ids: string[]; next: number } | null {
  const first = readNode(text, start, nodes);
  if (!first) return null;

  const ids = [first.id];
  let next = first.next;

  while (true) {
    let cursor = skipSpaces(text, next);
    if (text[cursor] !== '&') break;
    cursor = skipSpaces(text, cursor + 1);
    const other = readNode(text, cursor, nodes);
    if (!other) return null;
    ids.push(other.id);
    next = other.next;
  }

  return { ids, next };
}

function parseEnd(token: string): FlowEndpoint {
  if (token.endsWith('>')) return 'arrow';
  if (token.endsWith('x')) return 'cross';
  if (token.endsWith('o')) return 'circle';
  return 'none';
}

function parseStyle(prefix: string): FlowEdgeStyle {
  if (prefix.startsWith('=')) return 'thick';
  if (prefix.startsWith('-.')) return 'dotted';
  return 'solid';
}

function parseLink(text: string, start: number): ParsedLink | null {
  const index = skipSpaces(text, start);
  const rest = text.slice(index);

  const textLink =
    /^(<?)(--|==|-\.)[ \t]+(.+?)[ \t]+(-->|---|--x|--o|\.->|\.-|==>|===)(?:[ \t]*\|([^|]*)\|)?/.exec(
      rest,
    );
  if (textLink) {
    const suffix = textLink[4] ?? '';
    return {
      label: normalizeLabel(textLink[5] ?? textLink[3] ?? '', ''),
      style: parseStyle(textLink[2] ?? ''),
      start: textLink[1] === '<' ? 'arrow' : 'none',
      end: parseEnd(suffix),
      next: index + textLink[0].length,
    };
  }

  const simpleLink =
    /^(<?)(-{2,}>|-{3,}|-{2,}x|-{2,}o|-\.-+>|-\.-+|={2,}>|={3,}|={2,}x|={2,}o|~{3,})(?:[ \t]*\|([^|]*)\|)?/.exec(
      rest,
    );
  if (!simpleLink) return null;

  const token = simpleLink[2] ?? '';
  return {
    label: normalizeLabel(simpleLink[3] ?? '', ''),
    style: parseStyle(token),
    start: simpleLink[1] === '<' ? 'arrow' : 'none',
    end: parseEnd(token),
    next: index + simpleLink[0].length,
  };
}

function parseStatement(
  statement: string,
  nodes: Map<string, FlowNode>,
  edges: FlowEdge[],
): boolean {
  const first = readNodeGroup(statement, 0, nodes);
  if (!first) return false;

  let index = first.next;
  let current = first.ids;
  let links = 0;

  while (true) {
    index = skipSpaces(statement, index);
    if (index >= statement.length) return true;

    const link = parseLink(statement, index);
    if (!link) return false;
    index = link.next;

    const right = readNodeGroup(statement, index, nodes);
    if (!right) return false;
    index = right.next;

    for (const from of current) {
      for (const to of right.ids) {
        if (edges.length >= MAX_EDGES) return false;
        edges.push({
          from,
          to,
          label: link.label,
          style: link.style,
          start: link.start,
          end: link.end,
        });
      }
    }
    current = right.ids;
    links += 1;
    if (links > MAX_EDGES) return false;
  }
}

function parseFlowchart(source: string): ParsedFlowchart | null {
  if (typeof source !== 'string' || source.trim() === '') return null;
  const rawLines = source.replace(/\r\n?/g, '\n').split('\n');

  let firstIndex = 0;
  while (firstIndex < rawLines.length) {
    const raw = rawLines[firstIndex] ?? '';
    if (stripComment(raw).trim() !== '') break;
    firstIndex += 1;
  }
  if (firstIndex >= rawLines.length) return null;

  let title = '';
  let description = '';
  let startLine = firstIndex;

  if ((rawLines[firstIndex] ?? '').trim() === '---') {
    let cursor = firstIndex + 1;
    const frontmatter: string[] = [];
    while (cursor < rawLines.length && (rawLines[cursor] ?? '').trim() !== '---') {
      frontmatter.push(rawLines[cursor] ?? '');
      cursor += 1;
    }
    if (cursor >= rawLines.length) return null;
    for (const line of frontmatter) {
      const match = /^\s*(title|accTitle|accDescr)\s*:\s*(.*)$/i.exec(line);
      if (!match) continue;
      const key = (match[1] ?? '').toLowerCase();
      const value = (match[2] ?? '').trim();
      if (key === 'accdescr') description = value;
      else title = value;
    }
    startLine = cursor + 1;
  }

  let headerIndex = -1;
  let direction: FlowDirection = 'TD';
  let headerStatements: string[] = [];
  for (let index = startLine; index < rawLines.length; index += 1) {
    const line = stripComment(rawLines[index] ?? '').trim();
    if (!line) continue;
    const match = /^(flowchart|graph)(?:[ \t]+(tb|td|bt|rl|lr))?[ \t]*(?:;(.*))?$/i.exec(
      line,
    );
    if (!match) return null;
    direction = ((match[2] ?? 'td').toUpperCase() as FlowDirection) || 'TD';
    headerStatements = splitStatements(match[3] ?? '');
    headerIndex = index;
    break;
  }
  if (headerIndex === -1) return null;

  const nodes = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];
  for (const statement of headerStatements) {
    if (!parseStatement(statement, nodes, edges)) return null;
    if (nodes.size > MAX_NODES) return null;
  }
  let accTitle = title;
  let accDescr = description;
  let inDescriptionBlock = false;
  let descriptionLines: string[] = [];

  for (let index = headerIndex + 1; index < rawLines.length; index += 1) {
    const rawLine = rawLines[index] ?? '';

    if (inDescriptionBlock) {
      const closing = rawLine.indexOf('}');
      if (closing === -1) {
        descriptionLines.push(rawLine.trim());
      } else {
        const before = rawLine.slice(0, closing).trim();
        if (before) descriptionLines.push(before);
        accDescr = descriptionLines.join(' ').trim();
        descriptionLines = [];
        inDescriptionBlock = false;
      }
      continue;
    }

    const cleaned = stripComment(rawLine).trim();
    if (!cleaned) continue;

    if (/^accDescr\s*\{\s*$/i.test(cleaned)) {
      inDescriptionBlock = true;
      descriptionLines = [];
      continue;
    }
    if (/^accDescr\s*:\s*/i.test(cleaned)) {
      accDescr = cleaned.replace(/^accDescr\s*:\s*/i, '').trim();
      continue;
    }
    if (/^(?:accTitle|title)\s*:\s*/i.test(cleaned)) {
      accTitle = cleaned.replace(/^(?:accTitle|title)\s*:\s*/i, '').trim();
      continue;
    }
    if (/^accTitle\s+/i.test(cleaned)) {
      accTitle = cleaned.replace(/^accTitle\s+/i, '').trim();
      continue;
    }
    if (/^title\s+/i.test(cleaned)) {
      accTitle = cleaned.replace(/^title\s+/i, '').trim();
      continue;
    }
    if (
      /^(?:subgraph\b|end\b|direction\b|classDef\b|class\b|style\b|linkStyle\b|click\b)/i.test(
        cleaned,
      )
    ) {
      continue;
    }

    for (const statement of splitStatements(cleaned)) {
      if (!parseStatement(statement, nodes, edges)) return null;
      if (nodes.size > MAX_NODES) return null;
    }
  }

  if (inDescriptionBlock) return null;
  if (nodes.size === 0) return null;

  return {
    direction,
    title: accTitle,
    description: accDescr,
    nodes: [...nodes.values()],
    edges,
  };
}

function wrapLabel(label: string): string[] {
  const lines: string[] = [];

  for (const rawLine of label.split('\n')) {
    const words = rawLine.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }

    let current = '';
    for (const word of words) {
      if (word.length > MAX_LABEL_CHARS) {
        if (current) {
          lines.push(current);
          current = '';
        }
        for (let index = 0; index < word.length; index += MAX_LABEL_CHARS) {
          lines.push(word.slice(index, index + MAX_LABEL_CHARS));
        }
        continue;
      }
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length > MAX_LABEL_CHARS && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

function measureNode(node: FlowNode): { width: number; height: number; lines: string[] } {
  const lines = wrapLabel(node.label);
  const longest = Math.max(0, ...lines.map((line) => line.length));
  let width = Math.max(78, Math.min(260, Math.ceil(longest * 7.4 + 32)));
  let height = Math.max(44, lines.length * LABEL_LINE_HEIGHT + 18);

  if (node.shape === 'circle' || node.shape === 'double-circle') {
    const side = Math.max(width, height, 62);
    width = side;
    height = side;
  } else if (node.shape === 'diamond') {
    width = Math.max(width, 112) + 24;
    height = Math.max(height, 56) + 12;
  } else if (node.shape === 'hexagon' || node.shape === 'parallelogram' || node.shape === 'parallelogram-alt') {
    width = Math.max(width, 96) + 20;
  } else if (node.shape === 'trapezoid' || node.shape === 'trapezoid-alt' || node.shape === 'asymmetric') {
    width = Math.max(width, 96) + 14;
  }

  return { width, height, lines };
}

function layoutFlowchart(
  chart: ParsedFlowchart,
  sizes: Map<string, { width: number; height: number; lines: string[] }>,
): { nodes: Map<string, NodeLayout>; width: number; height: number } {
  const nodeOrder = chart.nodes.map((node) => node.id);
  const incoming = new Map<string, string[]>();
  for (const node of chart.nodes) incoming.set(node.id, []);
  for (const edge of chart.edges) {
    if (edge.from !== edge.to) incoming.get(edge.to)?.push(edge.from);
  }

  const ranks = new Map<string, number>();
  const visiting = new Set<string>();
  const rankOf = (id: string): number => {
    const existing = ranks.get(id);
    if (existing !== undefined) return existing;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    let rank = 0;
    for (const predecessor of incoming.get(id) ?? []) {
      rank = Math.max(rank, rankOf(predecessor) + 1);
    }
    visiting.delete(id);
    ranks.set(id, rank);
    return rank;
  };
  for (const id of nodeOrder) rankOf(id);

  const layers = new Map<number, string[]>();
  let maxRank = 0;
  for (const id of nodeOrder) {
    const rank = ranks.get(id) ?? 0;
    maxRank = Math.max(maxRank, rank);
    const layer = layers.get(rank);
    if (layer) layer.push(id);
    else layers.set(rank, [id]);
  }

  const vertical = chart.direction !== 'LR' && chart.direction !== 'RL';
  const layerMain = new Map<number, number>();
  const layerCross = new Map<number, number>();
  let contentMain = 0;
  let maxCross = 0;

  for (let rank = 0; rank <= maxRank; rank += 1) {
    const layer = layers.get(rank);
    if (!layer || layer.length === 0) continue;
    let mainSize = 0;
    let crossSize = 0;
    for (const id of layer) {
      const size = sizes.get(id) ?? { width: 78, height: 44 };
      if (vertical) {
        mainSize = Math.max(mainSize, size.height);
        crossSize += size.width;
      } else {
        mainSize = Math.max(mainSize, size.width);
        crossSize += size.height;
      }
    }
    crossSize += NODE_GAP * Math.max(0, layer.length - 1);
    layerMain.set(rank, mainSize);
    layerCross.set(rank, crossSize);
    maxCross = Math.max(maxCross, crossSize);
    contentMain += mainSize;
  }

  const usedRanks = [...layers.keys()].filter((rank) => (layers.get(rank)?.length ?? 0) > 0);
  contentMain += RANK_GAP * Math.max(0, usedRanks.length - 1);

  const layerMainStart = new Map<number, number>();
  let cursor = 0;
  for (let rank = 0; rank <= maxRank; rank += 1) {
    const layer = layers.get(rank);
    if (!layer || layer.length === 0) continue;
    const mainSize = layerMain.get(rank) ?? 0;
    const reversed = chart.direction === 'BT' || chart.direction === 'RL';
    const start = reversed ? contentMain - cursor - mainSize : cursor;
    layerMainStart.set(rank, PADDING + start);
    cursor += mainSize + RANK_GAP;
  }

  const layout = new Map<string, NodeLayout>();
  for (let rank = 0; rank <= maxRank; rank += 1) {
    const layer = layers.get(rank);
    if (!layer || layer.length === 0) continue;
    const mainStart = layerMainStart.get(rank) ?? PADDING;
    const mainSize = layerMain.get(rank) ?? 0;
    const layerCrossSize = layerCross.get(rank) ?? 0;
    let cross = PADDING + (maxCross - layerCrossSize) / 2;

    for (const id of layer) {
      const size = sizes.get(id) ?? { width: 78, height: 44, lines: [id] };
      const node = chart.nodes.find((entry) => entry.id === id);
      if (vertical) {
        layout.set(id, {
          x: cross,
          y: mainStart + (mainSize - size.height) / 2,
          width: size.width,
          height: size.height,
          lines: size.lines,
          shape: node?.shape ?? 'rect',
        });
        cross += size.width + NODE_GAP;
      } else {
        layout.set(id, {
          x: mainStart + (mainSize - size.width) / 2,
          y: cross,
          width: size.width,
          height: size.height,
          lines: size.lines,
          shape: node?.shape ?? 'rect',
        });
        cross += size.height + NODE_GAP;
      }
    }
  }

  return {
    nodes: layout,
    width: Math.ceil((vertical ? maxCross : contentMain) + PADDING * 2),
    height: Math.ceil((vertical ? contentMain : maxCross) + PADDING * 2),
  };
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function coordinate(value: number): string {
  return String(round(Number.isFinite(value) ? value : 0));
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function boundaryPoint(
  node: NodeLayout,
  dx: number,
  dy: number,
): [number, number] {
  const centerX = node.x + node.width / 2;
  const centerY = node.y + node.height / 2;
  if (dx === 0 && dy === 0) return [centerX, centerY];
  const scaleX = dx === 0 ? Number.POSITIVE_INFINITY : node.width / 2 / Math.abs(dx);
  const scaleY = dy === 0 ? Number.POSITIVE_INFINITY : node.height / 2 / Math.abs(dy);
  const scale = Math.min(scaleX, scaleY);
  return [centerX + dx * scale, centerY + dy * scale];
}

function describeFlowchart(chart: ParsedFlowchart): string {
  const labels = new Map(chart.nodes.map((node) => [node.id, compactLabel(node.label)]));
  const nodes = chart.nodes.map((node) => compactLabel(node.label)).join(', ');
  const edges = chart.edges
    .map((edge) => {
      const from = labels.get(edge.from) ?? edge.from;
      const to = labels.get(edge.to) ?? edge.to;
      const label = edge.label ? ` (${compactLabel(edge.label)})` : '';
      return `${from} → ${to}${label}`;
    })
    .join(', ');
  return [nodes, edges].filter(Boolean).join('. ');
}

function shapeMarkup(node: NodeLayout): string {
  const { width, height, shape } = node;
  const w = coordinate(width);
  const h = coordinate(height);
  const halfW = coordinate(width / 2);
  const halfH = coordinate(height / 2);

  switch (shape) {
    case 'round':
      return `<rect class="mermaid-node-shape" x="0" y="0" width="${w}" height="${h}" rx="10" ry="10"/>`;
    case 'stadium':
      return `<rect class="mermaid-node-shape" x="0" y="0" width="${w}" height="${h}" rx="${halfH}" ry="${halfH}"/>`;
    case 'subroutine':
      return `<rect class="mermaid-node-shape" x="0" y="0" width="${w}" height="${h}" rx="4" ry="4"/><path class="mermaid-edge" d="M 8 0 L 8 ${h} M ${coordinate(width - 8)} 0 L ${coordinate(width - 8)} ${h}"/>`;
    case 'cylinder':
      return `<path class="mermaid-node-shape" d="M 0 12 C 0 0 ${w} 0 ${w} 12 L ${w} ${coordinate(height - 12)} C ${w} ${h} 0 ${h} 0 ${coordinate(height - 12)} Z"/><path class="mermaid-node-shape-outline" d="M 0 12 C 0 24 ${w} 24 ${w} 12"/>`;
    case 'circle':
      return `<ellipse class="mermaid-node-shape" cx="${halfW}" cy="${halfH}" rx="${halfW}" ry="${halfH}"/>`;
    case 'double-circle':
      return `<ellipse class="mermaid-node-shape" cx="${halfW}" cy="${halfH}" rx="${halfW}" ry="${halfH}"/><ellipse class="mermaid-node-shape-outline" cx="${halfW}" cy="${halfH}" rx="${coordinate(width / 2 - 5)}" ry="${coordinate(height / 2 - 5)}"/>`;
    case 'diamond':
      return `<path class="mermaid-node-shape" d="M ${halfW} 0 L ${w} ${halfH} L ${halfW} ${h} L 0 ${halfH} Z"/>`;
    case 'hexagon':
      return `<path class="mermaid-node-shape" d="M 16 0 L ${coordinate(width - 16)} 0 L ${w} ${halfH} L ${coordinate(width - 16)} ${h} L 16 ${h} L 0 ${halfH} Z"/>`;
    case 'parallelogram':
      return `<path class="mermaid-node-shape" d="M 16 0 L ${w} 0 L ${coordinate(width - 16)} ${h} L 0 ${h} Z"/>`;
    case 'parallelogram-alt':
      return `<path class="mermaid-node-shape" d="M 0 0 L ${coordinate(width - 16)} 0 L ${w} ${h} L 16 ${h} Z"/>`;
    case 'trapezoid':
      return `<path class="mermaid-node-shape" d="M 16 0 L ${coordinate(width - 16)} 0 L ${w} ${h} L 0 ${h} Z"/>`;
    case 'trapezoid-alt':
      return `<path class="mermaid-node-shape" d="M 0 0 L ${w} 0 L ${coordinate(width - 16)} ${h} L 16 ${h} Z"/>`;
    case 'asymmetric':
      return `<path class="mermaid-node-shape" d="M 0 ${halfH} L 16 0 L ${w} 0 L ${w} ${h} L 16 ${h} Z"/>`;
    default:
      return `<rect class="mermaid-node-shape" x="0" y="0" width="${w}" height="${h}" rx="6" ry="6"/>`;
  }
}

function nodeMarkup(node: NodeLayout): string {
  const firstY = node.height / 2 - ((node.lines.length - 1) * LABEL_LINE_HEIGHT) / 2 + 1;
  const labels = node.lines
    .map(
      (line, index) =>
        `<text class="mermaid-label" x="${coordinate(node.width / 2)}" y="${coordinate(firstY + index * LABEL_LINE_HEIGHT)}">${escapeXml(line)}</text>`,
    )
    .join('');
  return `<g class="mermaid-node mermaid-node--${node.shape}" transform="translate(${coordinate(node.x)} ${coordinate(node.y)})">${shapeMarkup(node)}${labels}</g>`;
}

function arrowMarkup(
  tipX: number,
  tipY: number,
  directionX: number,
  directionY: number,
): string {
  const length = Math.hypot(directionX, directionY) || 1;
  const unitX = directionX / length;
  const unitY = directionY / length;
  const baseX = tipX - unitX * 9;
  const baseY = tipY - unitY * 9;
  const perpendicularX = -unitY * 4.5;
  const perpendicularY = unitX * 4.5;
  return `<path class="mermaid-arrowhead" d="M ${coordinate(tipX)} ${coordinate(tipY)} L ${coordinate(baseX + perpendicularX)} ${coordinate(baseY + perpendicularY)} L ${coordinate(baseX - perpendicularX)} ${coordinate(baseY - perpendicularY)} Z"/>`;
}

function endpointMarkup(
  kind: FlowEndpoint,
  x: number,
  y: number,
  directionX: number,
  directionY: number,
): string {
  if (kind === 'arrow') return arrowMarkup(x, y, directionX, directionY);
  if (kind === 'circle') {
    return `<circle class="mermaid-endpoint" cx="${coordinate(x)}" cy="${coordinate(y)}" r="4"/>`;
  }
  if (kind === 'cross') {
    const length = Math.hypot(directionX, directionY) || 1;
    const unitX = directionX / length;
    const unitY = directionY / length;
    const perpendicularX = -unitY * 4;
    const perpendicularY = unitX * 4;
    const parallelX = unitX * 4;
    const parallelY = unitY * 4;
    return `<path class="mermaid-edge" d="M ${coordinate(x + perpendicularX)} ${coordinate(y + perpendicularY)} L ${coordinate(x - perpendicularX)} ${coordinate(y - perpendicularY)} M ${coordinate(x + parallelX)} ${coordinate(y + parallelY)} L ${coordinate(x - parallelX)} ${coordinate(y - parallelY)}"/>`;
  }
  return '';
}

function edgeMarkup(
  edge: FlowEdge,
  layout: Map<string, NodeLayout>,
): { path: string; label: string } {
  const source = layout.get(edge.from);
  const target = layout.get(edge.to);
  if (!source || !target) return { path: '', label: '' };
  const className = [
    'mermaid-edge',
    edge.style === 'dotted' ? 'mermaid-edge--dotted' : '',
    edge.style === 'thick' ? 'mermaid-edge--thick' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (edge.from === edge.to) {
    const startX = source.x + source.width;
    const startY = source.y + source.height * 0.3;
    const endX = source.x + source.width;
    const endY = source.y + source.height * 0.7;
    const path = `<path class="${className}" d="M ${coordinate(startX)} ${coordinate(startY)} C ${coordinate(startX + 34)} ${coordinate(startY - 28)} ${coordinate(endX + 34)} ${coordinate(endY + 28)} ${coordinate(endX)} ${coordinate(endY)}"/>${endpointMarkup(edge.end, endX, endY, -1, 0)}`;
    if (!edge.label) return { path, label: '' };
    const labelX = startX + 48;
    const labelY = (startY + endY) / 2;
    const width = Math.max(26, edge.label.length * 7 + 14);
    return {
      path,
      label: `<rect class="mermaid-edge-label-bg" x="${coordinate(labelX - width / 2)}" y="${coordinate(labelY - 10)}" width="${coordinate(width)}" height="20" rx="5" ry="5"/><text class="mermaid-edge-label" x="${coordinate(labelX)}" y="${coordinate(labelY + 1)}">${escapeXml(compactLabel(edge.label))}</text>`,
    };
  }

  const sourceCenterX = source.x + source.width / 2;
  const sourceCenterY = source.y + source.height / 2;
  const targetCenterX = target.x + target.width / 2;
  const targetCenterY = target.y + target.height / 2;
  const dx = targetCenterX - sourceCenterX;
  const dy = targetCenterY - sourceCenterY;
  if (dx === 0 && dy === 0) return { path: '', label: '' };

  const [startX, startY] = boundaryPoint(source, dx, dy);
  const [endX, endY] = boundaryPoint(target, -dx, -dy);
  const path = `<path class="${className}" d="M ${coordinate(startX)} ${coordinate(startY)} L ${coordinate(endX)} ${coordinate(endY)}"/>${endpointMarkup(edge.end, endX, endY, dx, dy)}${endpointMarkup(edge.start, startX, startY, -dx, -dy)}`;

  if (!edge.label) return { path, label: '' };
  const labelX = (startX + endX) / 2;
  const labelY = (startY + endY) / 2;
  const labelText = compactLabel(edge.label);
  const width = Math.max(26, labelText.length * 7 + 14);
  return {
    path,
    label: `<rect class="mermaid-edge-label-bg" x="${coordinate(labelX - width / 2)}" y="${coordinate(labelY - 10)}" width="${coordinate(width)}" height="20" rx="5" ry="5"/><text class="mermaid-edge-label" x="${coordinate(labelX)}" y="${coordinate(labelY + 1)}">${escapeXml(labelText)}</text>`,
  };
}

function renderFlowchart(chart: ParsedFlowchart): string {
  const sizes = new Map<string, { width: number; height: number; lines: string[] }>();
  for (const node of chart.nodes) sizes.set(node.id, measureNode(node));
  const { nodes: layout, width, height } = layoutFlowchart(chart, sizes);
  const title = chart.title || msg('Mermaid flowchart', { id: 'markdown.mermaid.title' });
  const description = chart.description || describeFlowchart(chart);

  const edges: string[] = [];
  const labels: string[] = [];
  for (const edge of chart.edges) {
    const rendered = edgeMarkup(edge, layout);
    if (rendered.path) edges.push(rendered.path);
    if (rendered.label) labels.push(rendered.label);
  }

  const nodeMarkupList: string[] = [];
  for (const node of chart.nodes) {
    const positioned = layout.get(node.id);
    if (positioned) nodeMarkupList.push(nodeMarkup(positioned));
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${coordinate(width)} ${coordinate(height)}" role="img" aria-label="${escapeXml(title)}"><title>${escapeXml(title)}</title><desc>${escapeXml(description)}</desc><g class="mermaid-edges">${edges.join('')}</g><g class="mermaid-nodes">${nodeMarkupList.join('')}</g><g class="mermaid-edge-labels">${labels.join('')}</g></svg>`;
}

function renderMermaid(source: string): MarkdownDiagram | null {
  const chart = parseFlowchart(source);
  if (!chart) return null;
  return { svg: renderFlowchart(chart) };
}

/** Opt-in Mermaid flowchart renderer. */
export const mermaidRenderer: MarkdownDiagramRenderer = {
  id: 'mermaid',
  languages: ['mermaid'],
  render: renderMermaid,
};
