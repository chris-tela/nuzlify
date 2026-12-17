import { describe, expect, it } from 'vitest';
import { isPagePath, markdownPathFor, prefersMarkdown } from './negotiate';

describe('prefersMarkdown', () => {
  it('serves Markdown when asked for it', () => {
    expect(prefersMarkdown('text/markdown')).toBe(true);
    expect(prefersMarkdown('text/markdown, text/html;q=0.9')).toBe(true);
    expect(prefersMarkdown('text/markdown;q=0.9, */*;q=0.1')).toBe(true);
  });

  it('keeps HTML for browsers and for clients that prefer HTML', () => {
    expect(prefersMarkdown(null)).toBe(false);
    expect(prefersMarkdown('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8')).toBe(false);
    expect(prefersMarkdown('*/*')).toBe(false);
    expect(prefersMarkdown('text/html, text/markdown;q=0.5')).toBe(false);
    expect(prefersMarkdown('text/markdown;q=0')).toBe(false);
  });
});

describe('isPagePath', () => {
  it('accepts page paths and rejects files and backend paths', () => {
    expect(isPagePath('/')).toBe(true);
    expect(isPagePath('/guides/emerald')).toBe(true);
    expect(isPagePath('/maps/emerald-hoenn/route-101/')).toBe(true);
    expect(isPagePath('/sitemap.xml')).toBe(false);
    expect(isPagePath('/guides/emerald/index.md')).toBe(false);
    expect(isPagePath('/api/pokemon')).toBe(false);
    expect(isPagePath('/assets/index.js')).toBe(false);
  });
});

describe('markdownPathFor', () => {
  it('maps a page to the index.md written next to its index.html', () => {
    expect(markdownPathFor('/')).toBe('/index.md');
    expect(markdownPathFor('/guides/emerald')).toBe('/guides/emerald/index.md');
    expect(markdownPathFor('/guides/emerald/')).toBe('/guides/emerald/index.md');
  });
});
