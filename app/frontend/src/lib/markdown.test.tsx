import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import Markdown from '../components/Markdown';
import { parseInline, parseMarkdown, safeHref } from './markdown';

describe('parseMarkdown', () => {
  it('parses headings, lists, code and paragraphs', () => {
    const blocks = parseMarkdown('# Title\n\nSome **bold** text.\n\n- one\n- two\n\n```bash\nnmap -sV host\n```\n\n1. first\n2. second');
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'list', 'code', 'list']);
    expect(blocks[3]).toEqual({ type: 'code', lang: 'bash', text: 'nmap -sV host' });
  });

  it('parses inline code, emphasis and links', () => {
    expect(parseInline('`a` *b* **c** [d](https://x.test)')).toEqual([
      { type: 'code', text: 'a' },
      { type: 'text', text: ' ' },
      { type: 'em', children: [{ type: 'text', text: 'b' }] },
      { type: 'text', text: ' ' },
      { type: 'strong', children: [{ type: 'text', text: 'c' }] },
      { type: 'text', text: ' ' },
      { type: 'link', href: 'https://x.test', children: [{ type: 'text', text: 'd' }] },
    ]);
  });

  it('keeps snake_case words intact', () => {
    expect(parseInline('use snake_case_names here')).toEqual([{ type: 'text', text: 'use snake_case_names here' }]);
  });

  it('only allows safe link targets', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('data:text/html,x')).toBeNull();
    expect(safeHref('//evil.test')).toBeNull();
    expect(safeHref('/learn/x')).toBe('/learn/x');
    expect(safeHref('https://nvd.nist.gov')).toBe('https://nvd.nist.gov');
  });
});

describe('Markdown component', () => {
  it('escapes raw HTML instead of rendering it', () => {
    const router = createMemoryRouter([
      { path: '/', element: <Markdown source={'<img src=x onerror=alert(1)> and [bad](javascript:alert(1))'} /> },
    ]);
    const { container } = render(<RouterProvider router={router} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
  });
});
