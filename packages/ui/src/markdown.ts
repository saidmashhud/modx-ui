import { css, html, nothing, type TemplateResult } from 'lit';
import { base, define, MxElement, kitStrings } from './base.js';

/**
 * Safe Markdown → Lit templates. No innerHTML anywhere: every text run is a text node, so user content can't inject markup.
 * Supported: paragraphs, # / ## / ### headings, - * and 1. lists, > quotes, ``` fences (with an info string, e.g. ```mermaid —
 * handed to `resolvers.fence` so an app can draw diagrams), GFM | tables | (with :--: alignment),
 * `code`, **bold**, *italic* / _italic_, backslash escapes (\\*), [label](https://…), bare https:// URLs, mentions `<@usr_id>`,
 * issue references like `ENG-12`, and Obsidian-style page links `[[Title]]` / `[[Title|label]]` (via `resolvers.page`;
 * images `![alt](/api/…)` or `![alt](https://…)`; a click emits `mx-page-link` with `{ id, title }`, `id` null when no page has that title yet).
 */

export interface MarkdownResolvers {
  /** Display name for a mention token, or null if unknown (rendered as plain text). */
  mention?: (userId: string) => string | null;
  /** Whether an identifier like "ENG-12" exists — only existing ones become links. */
  issue?: (identifier: string) => { title: string } | null;
  /** Custom rendering for a fenced block by its language (```mermaid …): return a template, or null for a plain code block. */
  fence?: (lang: string, code: string) => TemplateResult | null;
  /** Page for a `[[Title]]` link: its id, or null when there is none yet. Without it `[[…]]` stays plain text. */
  page?: (title: string) => { id: string } | null;
}

export interface PageLinkDetail { id: string | null; title: string }

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; level: 1 | 2 | 3; text: string }
  | { kind: 'ul' | 'ol'; items: string[] }
  | { kind: 'quote'; text: string }
  | { kind: 'hr' }
  | { kind: 'code'; text: string; lang: string }
  | { kind: 'table'; head: string[]; align: Align[]; rows: string[][] };

type Align = 'left' | 'center' | 'right' | null;

/** Split a `| a | b |` row into cells; `\|` stays a literal pipe. */
export function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = '';
  let wiki = 0; // inside [[page|label]] a pipe is the link's, not the table's
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue; }
    if (s[i] === '[' && s[i + 1] === '[') { wiki++; cur += '[['; i++; continue; }
    if (s[i] === ']' && s[i + 1] === ']' && wiki) { wiki--; cur += ']]'; i++; continue; }
    if (s[i] === '|' && !wiki) { cells.push(cur.trim()); cur = ''; continue; }
    cur += s[i];
  }
  cells.push(cur.trim());
  return cells;
}

const isRow = (line: string | undefined) => !!line && /^\s*\|.*\|\s*$/.test(line);
const DELIM = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

export function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: 'p', text: para.join('\n') });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (/^```/.test(line)) {
      flush();
      const lang = line.slice(3).trim().split(/\s+/)[0]!.toLowerCase();
      const body: string[] = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]!); i++) body.push(lines[i]!);
      out.push({ kind: 'code', text: body.join('\n'), lang });
      continue;
    }
    if (isRow(line) && lines[i + 1] !== undefined && DELIM.test(lines[i + 1]!)) {
      flush();
      const head = splitRow(line);
      const align = splitRow(lines[i + 1]!).map((c): Align => {
        const l = c.startsWith(':'), r = c.endsWith(':');
        return l && r ? 'center' : r ? 'right' : l ? 'left' : null;
      });
      const rows: string[][] = [];
      for (i += 2; i < lines.length && isRow(lines[i]); i++) {
        const cells = splitRow(lines[i]!);
        rows.push(head.map((_, k) => cells[k] ?? ''));
      }
      i--;
      out.push({ kind: 'table', head, align, rows });
      continue;
    }
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); out.push({ kind: 'hr' }); continue; }
    const h = /^(#{1,6})\s+(.*?)\s*#*$/.exec(line);
    if (h) { flush(); out.push({ kind: 'h', level: Math.min(h[1]!.length, 3) as 1 | 2 | 3, text: h[2]! }); continue; }
    const li = /^\s*([-*]|\d+[.)])\s+(.*)$/.exec(line);
    if (li) {
      flush();
      const kind = /\d/.test(li[1]!) ? 'ol' : 'ul';
      const last = out[out.length - 1];
      if (last && last.kind === kind) last.items.push(li[2]!);
      else out.push({ kind, items: [li[2]!] });
      continue;
    }
    const q = /^>\s?(.*)$/.exec(line);
    if (q) {
      flush();
      const last = out[out.length - 1];
      if (last?.kind === 'quote') last.text += `\n${q[1]}`;
      else out.push({ kind: 'quote', text: q[1]! });
      continue;
    }
    if (!line.trim()) { flush(); continue; }
    para.push(line);
  }
  flush();
  return out;
}

const INLINE = /(\\[\\`*_{}\[\]()#+\-.!|>~])|(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*|\b_[^_\n]+_\b)|(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))|(<@[a-z]+_[A-Za-z0-9]+>)|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])|(\b[A-Z]{2,5}-\d+\b)|(\[\[[^\[\]\n]+\]\])|(~~[^~\n]+~~)|(!\[[^\]\n]*\]\((?:\/api\/|https:\/\/)[^\s)]+\))/g;

export function renderInline(text: string, r: MarkdownResolvers): (TemplateResult | string)[] {
  const out: (TemplateResult | string)[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index!;
    if (idx > last) out.push(text.slice(last, idx));
    const t = m[0];
    if (m[1]) out.push(t.slice(1));
    else if (m[2]) out.push(html`<code>${t.slice(1, -1)}</code>`);
    else if (m[3]) out.push(html`<strong>${renderInline(t.slice(2, -2), r)}</strong>`);
    else if (m[4]) out.push(html`<em>${renderInline(t.slice(1, -1), r)}</em>`);
    else if (m[5]) {
      const [, label, href] = /^\[([^\]]+)\]\((.+)\)$/.exec(t)!;
      out.push(html`<a href=${href!} target="_blank" rel="noopener noreferrer">${label}</a>`);
    } else if (m[6]) {
      const id = t.slice(2, -1);
      const name = r.mention?.(id);
      out.push(name ? html`<a class="mention" href="#" data-user=${id} @click=${(e: Event) => e.preventDefault()}>@${name}</a>` : t);
    } else if (m[7]) out.push(html`<a href=${t} target="_blank" rel="noopener noreferrer">${t}</a>`);
    else if (m[8]) {
      const issue = r.issue?.(t);
      out.push(issue ? html`<a class="ref" href="/issue/${t}" data-issue=${t} title=${issue.title}>${t}</a>` : t);
    } else if (m[11]) {
      const [, alt, src] = /^!\[([^\]]*)\]\((.+)\)$/.exec(t)!;
      out.push(html`<img class="md-img" src=${src!} alt=${alt ?? ''} title=${alt ?? ''} loading="lazy" />`);
    } else if (m[10]) {
      out.push(html`<s>${renderInline(t.slice(2, -2), r)}</s>`);
    } else if (m[9]) {
      const inner = t.slice(2, -2);
      const bar = inner.indexOf('|');
      const target = (bar < 0 ? inner : inner.slice(0, bar)).trim();
      const label = (bar < 0 ? inner : inner.slice(bar + 1)).trim() || target;
      if (!r.page || !target) out.push(label);
      else {
        const pg = r.page(target);
        out.push(html`<a class=${pg ? 'wiki' : 'wiki missing'} href="#" data-page=${pg?.id ?? ''} data-page-title=${target}>${label}</a>`);
      }
    }
    last = idx + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  // Preserve single line breaks inside paragraphs.
  return out.flatMap((part): (TemplateResult | string)[] =>
    typeof part === 'string' ? part.split('\n').flatMap((s, i): (TemplateResult | string)[] => (i ? [html`<br />`, s] : [s])) : [part]);
}

/** A list item; `[ ]` / `[x]` at the start makes it a (read-only) task. */
function listItem(text: string, r: MarkdownResolvers): TemplateResult {
  const task = /^\[([ xX])\]\s+(.*)$/.exec(text);
  if (!task) return html`<li>${renderInline(text, r)}</li>`;
  const done = task[1] !== ' ';
  return html`<li class="task ${done ? 'done' : ''}"><span class="box" role="img" aria-label=${done ? '✓' : '○'}>${done ? '✓' : ''}</span>${renderInline(task[2]!, r)}</li>`;
}

/** Explicit alignment wins; otherwise numbers (12 000, 39,9, 55,8%, —) line up on the right. */
const NUMERIC = /^(\*\*)?[−\-+~≈$]?\s?[\d\s.,]+\s?(%|тыс\.?|млн|k)?(\*\*)?$|^[—–-]$/;
function cellClass(a: Align, text: string): string {
  if (a) return `a-${a}`;
  return NUMERIC.test(text.trim()) && text.trim() ? 'num' : '';
}

/**
 * Renders `source` with `renderMarkdown()`: safe Markdown (no innerHTML), mentions and issue references via `resolvers`.
 *
 * @tagname mx-markdown
 */
export class MxMarkdown extends MxElement {
  static properties = { source: { type: String }, resolvers: { attribute: false }, placeholder: { type: String } };
  /** Markdown text. */
  declare source: string;
  /** `{ mention(id), issue(identifier) }`: names for mentions, which references become links. */
  declare resolvers: MarkdownResolvers;
  /** Shown (muted) while `source` is empty. */
  declare placeholder: string;

  constructor() {
    super();
    this.source = '';
    this.resolvers = {};
    this.placeholder = '';
  }

  static styles = [base, css`
    :host { display: block; font-size: var(--mx-text-base); line-height: 1.6; color: var(--mx-text-secondary); overflow-wrap: break-word; }
    p, ul, ol, blockquote, pre, h1, h2, h3 { margin: 0 0 0.6em; }
    :last-child { margin-bottom: 0; }
    h1, h2, h3 { font-family: var(--mx-font-display); color: var(--mx-text); letter-spacing: -0.01em; line-height: 1.3; }
    h1 { font-size: var(--mx-text-xl); } h2 { font-size: var(--mx-text-lg); } h3 { font-size: var(--mx-text-base); }
    /* a heading stands closer to its own text than to what came before */
    * + h1, * + h2, * + h3 { margin-top: 1.4em; }
    ul, ol { padding-inline-start: 1.4em; }
    li + li { margin-top: 0.15em; }
    blockquote { padding-inline-start: var(--mx-space-3); border-inline-start: 2px solid var(--mx-border-strong); color: var(--mx-text-muted); }
    code { font: var(--mx-weight-medium) 0.92em var(--mx-font-sans); font-variant-numeric: tabular-nums; padding: 1px 5px; border-radius: var(--mx-radius-sm); background: var(--mx-surface-active); color: var(--mx-text); }
    pre { padding: var(--mx-space-3); border-radius: var(--mx-radius-md); background: var(--mx-bg-sunken); border: 1px solid var(--mx-border); overflow-x: auto; }
    pre code { padding: 0; background: none; font-size: var(--mx-text-sm); font-weight: var(--mx-weight-regular); white-space: pre; }
    strong { color: var(--mx-text); font-weight: var(--mx-weight-semibold); }
    a { color: var(--mx-accent-text); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.18em; text-decoration-color: color-mix(in oklab, currentColor 45%, transparent); }
    a:hover { text-decoration-color: currentColor; }
    a.mention, a.ref { text-decoration: none; }
    a.wiki { text-decoration-style: solid; }
    a.wiki.missing { color: var(--mx-text-muted); text-decoration-style: dashed; }
    a:focus-visible { box-shadow: var(--mx-focus-ring); border-radius: 2px; }
    a.mention, a.ref { padding: 0 4px; border-radius: var(--mx-radius-sm); background: color-mix(in oklab, var(--mx-accent) 16%, transparent); font-weight: var(--mx-weight-medium); }
    a.ref { font-variant-numeric: tabular-nums; }
    .empty { color: var(--mx-text-muted); }
    img.md-img { display: block; max-width: 100%; height: auto; margin: 0.4em 0; border-radius: var(--mx-radius-md); border: 1px solid var(--mx-border); }
    hr { border: 0; border-top: 1px solid var(--mx-border); margin: 1.2em 0; }
    s { color: var(--mx-text-muted); }
    li.task { list-style: none; margin-inline-start: -1.4em; display: flex; gap: 0.5em; align-items: baseline; }
    li.task .box { flex: none; width: 1em; height: 1em; border: 1.5px solid var(--mx-border-strong); border-radius: 4px; display: inline-grid; place-items: center; font-size: 0.75em; line-height: 1; transform: translateY(0.1em); }
    li.task.done .box { background: var(--mx-accent); border-color: var(--mx-accent); color: var(--mx-bg, #fff); }
    li.task.done { color: var(--mx-text-muted); }
    .callout { margin: 0 0 0.9em; padding: var(--mx-space-3); border-radius: var(--mx-radius-md); background: color-mix(in oklab, var(--mx-accent) 9%, transparent); }
    .callout[data-type='warning'], .callout[data-type='caution'] { background: var(--mx-warning-subtle); }
    .callout[data-type='danger'] { background: var(--mx-danger-subtle); }
    .callout-title { font-weight: var(--mx-weight-semibold); color: var(--mx-text); margin-bottom: 0.3em; }
    .callout > div > :last-child { margin-bottom: 0; }
    .table { margin: 0 0 0.9em; overflow-x: auto; border: 1px solid var(--mx-border); border-radius: var(--mx-radius-md); }
    .table:focus-visible { box-shadow: var(--mx-focus-ring); }
    table { border-collapse: collapse; width: 100%; font-size: var(--mx-text-sm); font-variant-numeric: tabular-nums; }
    th, td { padding: var(--mx-space-2) var(--mx-space-3); text-align: start; vertical-align: top; border-bottom: 1px solid var(--mx-border); }
    th { font-weight: var(--mx-weight-semibold); color: var(--mx-text-muted); background: var(--mx-bg-sunken); white-space: nowrap; }
    td { color: var(--mx-text-secondary); }
    tbody tr:last-child td { border-bottom: 0; }
    .num, .a-right { text-align: end; white-space: nowrap; }
    .a-center { text-align: center; }
  `];

  private onClick(e: MouseEvent) {
    const a = (e.composedPath()[0] as HTMLElement).closest?.('a');
    if (!a) return;
    const issue = a.dataset.issue;
    const user = a.dataset.user;
    if (a.dataset.pageTitle !== undefined) {
      e.preventDefault();
      this.emit<PageLinkDetail>('mx-page-link', { id: a.dataset.page || null, title: a.dataset.pageTitle });
      return;
    }
    if (issue && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      this.emit('mx-issue-link', issue);
    } else if (user) this.emit('mx-mention-click', user);
  }

  render() {
    if (!this.source.trim()) return this.placeholder ? html`<p class="empty">${this.placeholder}</p>` : nothing;
    const r = this.resolvers;
    return html`<div @click=${this.onClick}>${parseBlocks(this.source).map((b) => {
      switch (b.kind) {
        case 'p': return html`<p>${renderInline(b.text, r)}</p>`;
        case 'h': return b.level === 1 ? html`<h1>${renderInline(b.text, r)}</h1>` : b.level === 2 ? html`<h2>${renderInline(b.text, r)}</h2>` : html`<h3>${renderInline(b.text, r)}</h3>`;
        case 'ul': return html`<ul>${b.items.map((i) => listItem(i, r))}</ul>`;
        case 'ol': return html`<ol>${b.items.map((i) => listItem(i, r))}</ol>`;
        case 'hr': return html`<hr />`;
        case 'quote': {
          // Obsidian callout: "> [!important] Title" on the first line.
          const c = /^\[!(\w+)\][+-]?\s*(.*)$/.exec(b.text.split('\n')[0]!);
          if (!c) return html`<blockquote>${renderInline(b.text, r)}</blockquote>`;
          const body = b.text.split('\n').slice(1).join('\n');
          return html`<div class="callout" data-type=${c[1]!.toLowerCase()}><p class="callout-title">${renderInline(c[2] || c[1]!, r)}</p>${body.trim() ? html`<div>${parseBlocks(body).map((x) => x.kind === 'p' ? html`<p>${renderInline(x.text, r)}</p>` : x.kind === 'ul' || x.kind === 'ol' ? html`<ul>${x.items.map((i) => listItem(i, r))}</ul>` : html`<p>${renderInline('text' in x ? x.text : '', r)}</p>`)}</div>` : nothing}</div>`;
        }
        case 'code': return (b.lang && r.fence?.(b.lang, b.text)) || html`<pre><code>${b.text}</code></pre>`;
        case 'table': return html`<div class="table" role="region" tabindex="0" aria-label=${b.head.filter(Boolean).slice(0, 3).join(', ') || kitStrings.table}><table>
          <thead><tr>${b.head.map((c, k) => html`<th class=${cellClass(b.align[k], c)}>${renderInline(c, r)}</th>`)}</tr></thead>
          <tbody>${b.rows.map((row) => html`<tr>${row.map((c, k) => html`<td class=${cellClass(b.align[k], c)}>${renderInline(c, r)}</td>`)}</tr>`)}</tbody>
        </table></div>`;
      }
    })}</div>`;
  }
}
define('mx-markdown', MxMarkdown);

declare global {
  interface HTMLElementTagNameMap { 'mx-markdown': MxMarkdown }
}
