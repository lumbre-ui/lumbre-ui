import type { ChartMark } from './chart-renderer.js';

const TOKEN = /[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g;

function lerp(from: number, to: number, progress: number): number {
  return from + (to - from) * progress;
}

function optionalNumber(
  from: number | undefined,
  to: number | undefined,
  progress: number,
): number | undefined {
  if (from === undefined || to === undefined) return to;
  return lerp(from, to, progress);
}

function pathTokens(d: string): string[] {
  return d.match(TOKEN) ?? [];
}

function interpolatePath(from: string, to: string, progress: number): string | null {
  const fromTokens = pathTokens(from);
  const toTokens = pathTokens(to);
  if (fromTokens.length !== toTokens.length) return null;
  let changed = false;
  const joined = fromTokens
    .map((token, index) => {
      const target = toTokens[index];
      if (!target || /[a-zA-Z]/.test(token) || /[a-zA-Z]/.test(target)) {
        if (token !== target) changed = true;
        return token;
      }
      return String(lerp(Number(token), Number(target), progress));
    })
    .join(' ');
  return changed ? null : joined;
}

function interpolateMark(from: ChartMark, to: ChartMark, progress: number): ChartMark | null {
  if (from.kind !== to.kind) return null;
  if (from.kind === 'path' && to.kind === 'path') {
    const d = interpolatePath(from.d, to.d, progress);
    if (d === null) return null;
    return {
      kind: 'path',
      d,
      series: to.series,
      closed: to.closed,
      opacity: optionalNumber(from.opacity, to.opacity, progress),
      fill: to.fill ?? from.fill,
    };
  }
  if (from.kind === 'rect' && to.kind === 'rect') {
    const radius =
      from.radius === undefined || to.radius === undefined
        ? to.radius
        : lerp(from.radius, to.radius, progress);
    return {
      kind: 'rect',
      x: lerp(from.x, to.x, progress),
      y: lerp(from.y, to.y, progress),
      width: lerp(from.width, to.width, progress),
      height: lerp(from.height, to.height, progress),
      ...(radius === undefined ? {} : { radius }),
      series: to.series,
      opacity: optionalNumber(from.opacity, to.opacity, progress),
      fill: to.fill ?? from.fill,
    };
  }
  if (from.kind === 'circle' && to.kind === 'circle') {
    return {
      kind: 'circle',
      cx: lerp(from.cx, to.cx, progress),
      cy: lerp(from.cy, to.cy, progress),
      r: lerp(from.r, to.r, progress),
      series: to.series,
    };
  }
  if (from.kind === 'arc' && to.kind === 'arc') {
    return {
      kind: 'arc',
      cx: lerp(from.cx, to.cx, progress),
      cy: lerp(from.cy, to.cy, progress),
      innerRadius: lerp(from.innerRadius, to.innerRadius, progress),
      outerRadius: lerp(from.outerRadius, to.outerRadius, progress),
      startAngle: lerp(from.startAngle, to.startAngle, progress),
      endAngle: lerp(from.endAngle, to.endAngle, progress),
      series: to.series,
    };
  }
  return null;
}

/**
 * Interpolates two mark lists. Returns `null` when their structure differs so
 * the caller can snap to the target instead of drawing a wrong morph.
 */
export function interpolateMarks(
  from: readonly ChartMark[],
  to: readonly ChartMark[],
  progress: number,
): ChartMark[] | null {
  if (from.length !== to.length) return null;
  const result: ChartMark[] = [];
  for (let index = 0; index < to.length; index += 1) {
    const start = from[index];
    const target = to[index];
    if (!start || !target) return null;
    const mark = interpolateMark(start, target, progress);
    if (!mark) return null;
    result.push(mark);
  }
  return result;
}
