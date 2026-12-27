import { describe, expect, it } from 'vitest';
import { sanitizeSvgMarkup, svgDataUrl } from './svg-sanitizer.js';

describe('SVG sanitizer', () => {
  it('keeps safe shapes, text, gradients and internal references', () => {
    const source = `<svg viewBox="0 0 100 50" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="g"><stop offset="0" stop-color="#fff" /></linearGradient></defs>
      <rect width="100" height="50" fill="url(#g)" rx="4" />
      <text x="10" y="20" font-size="12">Hello</text>
      <use href="#g" />
    </svg>`;
    const clean = sanitizeSvgMarkup(source);
    expect(clean).toContain('<svg viewBox="0 0 100 50" xmlns="http://www.w3.org/2000/svg">');
    expect(clean).toContain('<rect width="100" height="50" fill="url(#g)" rx="4"/>');
    expect(clean).toContain('<text x="10" y="20" font-size="12">Hello</text>');
    expect(clean).toContain('<use href="#g"/>');
    expect(clean).toContain('<linearGradient id="g">');

    const accessible = sanitizeSvgMarkup(
      '<svg role="img" aria-label="Chart"><title>Title</title><desc>Description</desc></svg>',
    );
    expect(accessible).toContain('role="img"');
    expect(accessible).toContain('aria-label="Chart"');
    expect(accessible).toContain('<title>Title</title>');
    expect(accessible).toContain('<desc>Description</desc>');
  });

  it('removes active content, event handlers, styles and external references', () => {
    const source = `<svg onload="alert(1)">
      <script>alert(1)</script>
      <foreignObject><div>bad</div></foreignObject>
      <style>rect { fill: red }</style>
      <a href="javascript:alert(1)"><rect width="10" height="10" onclick="alert(1)" style="fill:url(https://evil)" /></a>
      <image href="https://evil.example/x.png" />
      <use xlink:href="https://evil.example/a.svg#x" />
      <rect width="5" height="5" fill="url(https://evil.example/g)" />
    </svg>`;
    const clean = sanitizeSvgMarkup(source);
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('foreignObject');
    expect(clean).not.toContain('onload');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('style=');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('https://evil');
    expect(clean).not.toContain('<image');
    expect(clean).not.toContain('<a');
    expect(clean).toContain('<svg>');
    expect(clean).toContain('<rect width="10" height="10"/>');
    expect(clean).toContain('<rect width="5" height="5"/>');
  });

  it('handles comments, CDATA, unclosed tags, empty input and data URLs', () => {
    expect(sanitizeSvgMarkup('')).toBe('');
    expect(sanitizeSvgMarkup('<svg><!-- comment --><rect/></svg>')).toBe('<svg><rect/></svg>');
    expect(sanitizeSvgMarkup('<svg><script><rect/></svg>')).toBe('<svg>');
    const cdata = sanitizeSvgMarkup('<svg><text><![CDATA[<script>alert(1)</script>]]></text></svg>');
    expect(cdata).not.toContain('<script');
    expect(cdata).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(svgDataUrl('<svg/>')).toBe('data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E');
  });
});
