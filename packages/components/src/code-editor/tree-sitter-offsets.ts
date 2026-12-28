function clampOffset(value: number, length: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(Math.floor(value), length));
}

/**
 * Maps Tree-sitter UTF-8 byte offsets to UTF-16 offsets used by the editor's
 * string positions.
 */
export function createByteOffsetMapper(source: string): (byteOffset: number) => number {
  const length = source.length;
  let ascii = true;
  for (let index = 0; index < length; index += 1) {
    if (source.charCodeAt(index) >= 0x80) {
      ascii = false;
      break;
    }
  }
  if (ascii) return (byteOffset) => clampOffset(byteOffset, length);

  const boundaries: number[] = [0];
  const units: number[] = [0];
  let bytes = 0;
  for (let index = 0; index < length; ) {
    const code = source.charCodeAt(index);
    let size = 1;
    let width = 1;
    if (code < 0x80) {
      size = 1;
    } else if (code < 0x800) {
      size = 2;
    } else if (code >= 0xd800 && code <= 0xdbff && index + 1 < length) {
      const next = source.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        size = 4;
        width = 2;
      } else {
        size = 3;
      }
    } else {
      size = 3;
    }
    bytes += size;
    index += width;
    boundaries.push(bytes);
    units.push(index);
  }

  return (byteOffset) => {
    if (!Number.isFinite(byteOffset)) return 0;
    const target = Math.floor(byteOffset);
    if (target <= 0) return 0;
    if (target >= bytes) return length;
    let low = 0;
    let high = boundaries.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      const boundary = boundaries[mid];
      if (boundary !== undefined && boundary <= target) low = mid;
      else high = mid - 1;
    }
    return units[low] ?? 0;
  };
}
