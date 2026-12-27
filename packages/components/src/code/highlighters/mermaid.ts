import type { CodeHighlighter, CodeLine } from '../tokens.js';
import { CodeLineBuilder } from './line-builder.js';

const KEYWORDS = new Set([
  'flowchart',
  'graph',
  'sequencediagram',
  'classdiagram',
  'statediagram',
  'statediagram-v2',
  'erdiagram',
  'journey',
  'gantt',
  'pie',
  'quadrantchart',
  'requirementdiagram',
  'gitgraph',
  'mindmap',
  'timeline',
  'zenuml',
  'sankey-beta',
  'xychart-beta',
  'block-beta',
  'packet-beta',
  'architecture-beta',
  'kanban',
  'radar-beta',
  'c4context',
  'c4container',
  'c4component',
  'c4dynamic',
  'c4deployment',
  'tb',
  'td',
  'bt',
  'rl',
  'lr',
  'subgraph',
  'end',
  'direction',
  'participant',
  'actor',
  'create',
  'destroy',
  'autonumber',
  'activate',
  'deactivate',
  'loop',
  'alt',
  'else',
  'opt',
  'par',
  'and',
  'critical',
  'option',
  'break',
  'rect',
  'note',
  'over',
  'left',
  'right',
  'of',
  'class',
  'classdef',
  'style',
  'linkstyle',
  'click',
  'callback',
  'cssclass',
  'namespace',
  'state',
  'section',
  'title',
  'dateformat',
  'axisformat',
  'tickinterval',
  'excludes',
  'includes',
  'todaymarker',
  'task',
  'done',
  'crit',
  'milestone',
  'after',
  'until',
  'branch',
  'checkout',
  'commit',
  'merge',
  'cherry-pick',
  'cherrypick',
  'reset',
  'tag',
  'acctitle',
  'accdescr',
  'theme',
  'config',
  'init',
  'relationship',
  'entity',
  'attributes',
  'choice',
  'fork',
  'join',
  'orientation',
  'person',
  'system',
]);

function isDigit(character: string | undefined): boolean {
  return character != null && character >= '0' && character <= '9';
}

function scanQuoted(line: string, index: number, quote: string): number {
  let cursor = index + 1;
  while (cursor < line.length) {
    const character = line.charAt(cursor);
    if (character === '\\') {
      cursor += 2;
      continue;
    }
    if (character === quote) return cursor + 1;
    cursor += 1;
  }
  return cursor;
}

function isLinkStart(line: string, index: number): boolean {
  const character = line.charAt(index);
  const next = line.charAt(index + 1);
  if (!next) return false;
  if ('-=.<>~'.includes(character)) return true;
  if ((character === 'o' || character === 'x') && '-=.<>'.includes(next)) return true;
  if (character === '|') return '|o{x<-.'.includes(next);
  if (character === '}') return '|o{x<-.'.includes(next);
  return false;
}

function linkEnd(line: string, index: number): number {
  const first = line.charAt(index);
  let cursor = index;

  while (cursor < line.length) {
    const character = line.charAt(cursor);
    const next = line.charAt(cursor + 1);
    const previous = line.charAt(cursor - 1);

    if ('-=.<>~'.includes(character)) {
      cursor += 1;
      continue;
    }
    if (character === '|') {
      if (
        first === '|' ||
        first === '}' ||
        previous === '<' ||
        previous === '|' ||
        next === '|' ||
        next === '-'
      ) {
        cursor += 1;
        continue;
      }
      break;
    }
    if (character === 'o' || character === 'x') {
      if (
        (cursor === index || '-=.<>~|o}'.includes(previous)) &&
        !/[A-Za-z0-9_]/.test(next)
      ) {
        cursor += 1;
        continue;
      }
      break;
    }
    if (character === ')' && (previous === '-' || previous === '~')) {
      cursor += 1;
      continue;
    }
    if (character === '{' || character === '}') {
      if (
        (first === '|' || first === '}' || previous === '|' || previous === 'o' || previous === 'x') &&
        !/[A-Za-z0-9_]/.test(next)
      ) {
        cursor += 1;
        continue;
      }
      break;
    }
    break;
  }

  return cursor;
}

function edgeLabel(line: string, index: number): number {
  let previous = index - 1;
  while (previous >= 0 && (line.charAt(previous) === ' ' || line.charAt(previous) === '\t')) {
    previous -= 1;
  }
  if (previous < 0 || !'-=.<>~ox'.includes(line.charAt(previous))) return -1;
  const close = line.indexOf('|', index + 1);
  return close > index + 1 ? close : -1;
}

function scanLine(builder: CodeLineBuilder, line: string): void {
  let index = 0;

  while (index < line.length) {
    const character = line.charAt(index);

    if (character === ' ' || character === '\t') {
      const start = index;
      while (index < line.length && (line.charAt(index) === ' ' || line.charAt(index) === '\t')) {
        index += 1;
      }
      builder.push('plain', line.slice(start, index));
      continue;
    }

    if (character === '%' && line.charAt(index + 1) === '%') {
      const directive = line.slice(0, index).trim() === '' && line.charAt(index + 2) === '{';
      builder.push(directive ? 'meta' : 'comment', line.slice(index));
      break;
    }

    if (character === '"' || character === '`') {
      const end = scanQuoted(line, index, character);
      builder.push('string', line.slice(index, end));
      index = end;
      continue;
    }

    if (character === '#') {
      const color = /^#[\da-fA-F]{3,8}(?![\da-fA-F])/.exec(line.slice(index))?.[0];
      if (color) {
        builder.push('number', color);
        index += color.length;
        continue;
      }
    }

    if (isDigit(character) || (character === '.' && isDigit(line.charAt(index + 1)))) {
      const number = /^(?:\d{4}-\d{2}-\d{2}|(?:\d+(?:\.\d+)?|\.\d+)%?)/.exec(
        line.slice(index),
      )?.[0];
      if (number) {
        builder.push('number', number);
        index += number.length;
        continue;
      }
    }

    if (character === '|') {
      const close = edgeLabel(line, index);
      if (close !== -1) {
        builder.push('punctuation', '|');
        builder.push('string', line.slice(index + 1, close));
        builder.push('punctuation', '|');
        index = close + 1;
        continue;
      }
    }

    if (isLinkStart(line, index)) {
      const end = linkEnd(line, index);
      if (end > index) {
        builder.push('operator', line.slice(index, end));
        index = end;
        continue;
      }
    }

    const word = /^[A-Za-z_][A-Za-z0-9_-]*/.exec(line.slice(index))?.[0];
    if (word) {
      const lower = word.toLowerCase();
      if (KEYWORDS.has(lower)) {
        builder.push('keyword', word);
        index += word.length;
        continue;
      }
      const identifier = /^[A-Za-z_][A-Za-z0-9_]*/.exec(word)?.[0] ?? word;
      builder.push(
        KEYWORDS.has(identifier.toLowerCase()) ? 'keyword' : 'variable',
        identifier,
      );
      index += identifier.length;
      continue;
    }

    if ('[](){};,:'.includes(character)) {
      builder.push('punctuation', character);
      index += 1;
      continue;
    }

    if ('+-*/=<>!?&~.@^'.includes(character)) {
      builder.push('operator', character);
      index += 1;
      continue;
    }

    builder.push('plain', character);
    index += 1;
  }
}

function tokenizeMermaid(source: string): CodeLine[] {
  const builder = new CodeLineBuilder();
  const lines = source.split('\n');
  let frontmatter = false;

  lines.forEach((line, lineIndex) => {
    if (lineIndex > 0) builder.newline();

    const trimmed = line.trim();
    if (lineIndex === 0 && trimmed === '---') {
      builder.push('meta', line);
      frontmatter = true;
      return;
    }

    if (frontmatter) {
      builder.push('meta', line);
      if (trimmed === '---') frontmatter = false;
      return;
    }

    scanLine(builder, line);
  });

  return builder.lines;
}

/** Mermaid diagram highlighter. */
export const mermaidHighlighter: CodeHighlighter = {
  id: 'mermaid',
  languages: ['mermaid'],
  tokenize: tokenizeMermaid,
};
