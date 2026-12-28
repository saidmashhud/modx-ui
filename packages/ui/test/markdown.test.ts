// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { html, render } from 'lit';
import { parseBlocks, renderInline, splitRow, type MarkdownResolvers } from '../src/markdown.js';

const r: MarkdownResolvers = {
  mention: (id) => (id === 'usr_ada' ? 'Ada Lovelace' : null),
  issue: (ident) => (ident === 'ENG-12' ? { title: 'Crane slot' } : null),
};

function inline(text: string): HTMLElement {
  const el = document.createElement('div');
  render(html`${renderInline(text, r)}`, el);
  return el;
}

describe('markdown', () => {
  it('parses blocks', () => {
    const b = parseBlocks('# Title\n\nPara one\nline two\n\n- a\n- b\n1. x\n> quote\n```\ncode <b>\n```');
    expect(b.map((x) => x.kind)).toEqual(['h', 'p', 'ul', 'ol', 'quote', 'code']);
    expect(b[1]).toEqual({ kind: 'p', text: 'Para one\nline two' });
    expect(b[2]).toEqual({ kind: 'ul', items: ['a', 'b'] });
  });

  it('renders only same-origin api or https images', () => {
    const el = inline('![план](/api/w/x/drive/files/f1/content) ![x](javascript:alert(1)) ![y](http://a/b.png)');
    expect([...el.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual(['/api/w/x/drive/files/f1/content']);
  });

  it('parses rules, deep headings and callouts', () => {
    const b = parseBlocks('a\n\n---\n#### Deep\n> [!important] Title\n> body\n- [x] done');
    expect(b.map((x) => x.kind)).toEqual(['p', 'hr', 'h', 'quote', 'ul']);
    expect(b[2]).toEqual({ kind: 'h', level: 3, text: 'Deep' });
  });

  it('keeps [[page|label]] whole inside a table cell', () => {
    expect(splitRow('| [[Corner Shop|Shop]], [[A|b]] | 33% |')).toEqual(['[[Corner Shop|Shop]], [[A|b]]', '33%']);
  });

  it('renders [[page]] links', () => {
    const el = document.createElement('div');
    const rr: MarkdownResolvers = { page: (x) => (x.toLowerCase() === 'book club' ? { id: 'doc_1' } : null) };
    render(html`${renderInline('see [[Book Club]], [[Nope|other]] and [[]]', rr)}`, el);
    const a = el.querySelectorAll('a');
    expect([...a].map((x) => [x.className, x.dataset.page, x.dataset.pageTitle, x.textContent])).toEqual([['wiki', 'doc_1', 'Book Club', 'Book Club'], ['wiki missing', '', 'Nope', 'other']]);
    expect(inline('[[Book Club]]').textContent).toBe('Book Club');
  });

  it('keeps the fence language', () => {
    const b = parseBlocks('```Mermaid extra\ngraph TD\nA-->B\n```\n```\nplain\n```');
    expect(b).toEqual([{ kind: 'code', text: 'graph TD\nA-->B', lang: 'mermaid' }, { kind: 'code', text: 'plain', lang: '' }]);
  });

  it('never turns user text into markup', () => {
    const el = inline('<img src=x onerror="alert(1)"> **<script>x</script>**');
    expect(el.querySelector('img, script')).toBeNull();
    expect(el.textContent).toContain('<img src=x onerror="alert(1)">');
    expect(el.querySelector('strong')?.textContent).toBe('<script>x</script>');
  });

  it('only allows http(s) links', () => {
    const el = inline('[ok](https://a.dev/x) [bad](javascript:alert(1)) https://b.dev/y.');
    const hrefs = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['https://a.dev/x', 'https://b.dev/y']);
    expect(el.textContent).toContain('[bad](javascript:alert(1))');
  });

  it('renders known mentions and issue refs, leaves unknown ones as text', () => {
    const el = inline('ping <@usr_ada> and <@usr_ghost> about ENG-12 not ENG-99');
    expect(el.querySelector('a.mention')?.textContent).toBe('@Ada Lovelace');
    expect(el.textContent).toContain('<@usr_ghost>');
    expect(el.querySelector('a.ref')?.getAttribute('href')).toBe('/issue/ENG-12');
    expect(el.querySelectorAll('a.ref')).toHaveLength(1);
  });

  it('handles code, emphasis and line breaks', () => {
    const el = inline('use `a*b*c` and *soft* and _also_\nnext');
    expect(el.querySelector('code')?.textContent).toBe('a*b*c');
    expect([...el.querySelectorAll('em')].map((e) => e.textContent)).toEqual(['soft', 'also']);
    expect(el.querySelectorAll('br')).toHaveLength(1);
  });
});

describe('tables', () => {
  it('parses a GFM table with alignment and ragged rows', async () => {
    const { parseBlocks } = await import('../src/markdown.js');
    const b = parseBlocks('До\n\n| Месяц | Выручка |\n|---|---:|\n| Июн | 39,9 |\n| Июл |\n\nПосле');
    expect(b.map((x) => x.kind)).toEqual(['p', 'table', 'p']);
    const t = b[1] as { head: string[]; align: unknown[]; rows: string[][] };
    expect(t.head).toEqual(['Месяц', 'Выручка']);
    expect(t.align).toEqual([null, 'right']);
    expect(t.rows).toEqual([['Июн', '39,9'], ['Июл', '']]);
  });
  it('keeps escaped pipes inside cells and ignores lone pipe lines', async () => {
    const { parseBlocks, splitRow } = await import('../src/markdown.js');
    expect(splitRow('| a \\| b | c |')).toEqual(['a | b', 'c']);
    expect(parseBlocks('| not a table |').map((x) => x.kind)).toEqual(['p']);
  });
});
