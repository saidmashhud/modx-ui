import { css, html, nothing, type PropertyDeclarations, type PropertyValues, type TemplateResult } from 'lit';
import { autofocusAllowed, base, deepActive, define, directionOf, inlineStep, mayReturnFocus, MxElement, nextId, kitStrings } from './base.js';
import { repeat } from 'lit/directives/repeat.js';
import './icons.js';
import './display.js';

/* ───────────── positioning ───────────── */

/**
 * Where an overlay goes relative to its anchor. `start` / `end` are logical: in a right-to-left context `bottom-start`
 * lines the overlay up with the anchor's right edge. `right-start` means "after the anchor in the inline direction"
 * (a submenu): to the right in LTR, to the left in RTL.
 */
export type Placement = 'bottom-start' | 'bottom-end' | 'top-start' | 'right-start';

/**
 * Place `el` (position: fixed) next to `anchor`, flipping to stay within the viewport. The writing direction is the
 * anchor's (or `el`'s for a DOMRect anchor) unless `dir` is given.
 */
export function position(el: HTMLElement, anchor: Element | DOMRect, placement: Placement = 'bottom-start', gap = 4, dir?: 'ltr' | 'rtl'): void {
  const a = anchor instanceof Element ? anchor.getBoundingClientRect() : anchor;
  const rtl = (dir ?? directionOf(anchor instanceof Element ? anchor : el)) === 'rtl';
  /* the layout size, not the box on screen: an opening overlay is still scaled by its enter transition, and aligning
   * that smaller box with an end edge left it a few px past the anchor once the transition ended */
  const box = el.getBoundingClientRect();
  const r = { width: el.offsetWidth || box.width, height: el.offsetHeight || box.height };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let top: number;
  let left: number;
  if (placement === 'right-start') {
    top = a.top;
    if (!rtl) {
      left = a.right + gap;
      if (left + r.width > vw - 8) left = a.left - r.width - gap;
    } else {
      left = a.left - r.width - gap;
      if (left < 8) left = a.right + gap;
    }
  } else {
    const alignRight = placement.endsWith('end') !== rtl;
    left = alignRight ? a.right - r.width : a.left;
    top = placement.startsWith('top') ? a.top - r.height - gap : a.bottom + gap;
    if (top + r.height > vh - 8 && a.top - r.height - gap > 8) top = a.top - r.height - gap;
    if (top < 8 && a.bottom + gap + r.height < vh) top = a.bottom + gap;
  }
  left = Math.max(8, Math.min(left, vw - r.width - 8));
  top = Math.max(8, Math.min(top, vh - r.height - 8));
  /* it grows out of the anchor, whichever side it ended up on */
  const ax = Math.max(0, Math.min(r.width, (placement === 'right-start' ? (left < a.left ? r.width : 0) : a.left + a.width / 2 - left)));
  const ay = placement === 'right-start' ? 0 : top < a.top ? r.height : 0;
  el.style.setProperty('--origin', `${Math.round(ax)}px ${Math.round(ay)}px`);
  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(top)}px`;
}

/* ───────────── overlay registry ───────────── */

/** Open modal dialogs, innermost last. Pickers mount inside the top one: a modal makes everything outside it inert. */
const dialogStack: HTMLElement[] = [];
let openPopovers = 0;

/** True while any mx-popover or mx-dialog is open — global shortcut handlers should stand down. */
export function isOverlayOpen(): boolean {
  return openPopovers > 0 || dialogStack.length > 0;
}

/**
 * Pulling a bottom sheet down by its handle or title closes it. Returns the function that stops listening.
 * The list inside keeps scrolling by itself: only `grip` starts the drag.
 */
export function dragToClose(grip: HTMLElement, sheet: HTMLElement, close: () => void): () => void {
  let from: number | null = null, dy = 0, at = 0;
  const down = (e: PointerEvent) => {
    if ((e.target as Element).closest('button, a, input')) return;
    from = e.clientY; dy = 0; at = e.timeStamp;
    grip.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (from == null) return;
    dy = Math.max(0, e.clientY - from);
    sheet.style.transition = 'none';
    sheet.style.transform = dy ? `translateY(${dy}px)` : '';
  };
  const up = (e: PointerEvent) => {
    if (from == null) return;
    from = null;
    const fast = dy > 24 && dy / Math.max(1, e.timeStamp - at) > 0.5;
    sheet.style.transition = '';
    sheet.style.transform = '';
    if (e.type === 'pointerup' && (dy > 90 || fast)) close();
  };
  grip.addEventListener('pointerdown', down);
  grip.addEventListener('pointermove', move);
  grip.addEventListener('pointerup', up);
  grip.addEventListener('pointercancel', up);
  return () => {
    grip.removeEventListener('pointerdown', down);
    grip.removeEventListener('pointermove', move);
    grip.removeEventListener('pointerup', up);
    grip.removeEventListener('pointercancel', up);
  };
}

const gripCss = css`
  .grip { flex: none; display: none; touch-action: none; cursor: grab; }
  .grip::before { content: ''; display: block; width: 36px; height: 4px; margin: 8px auto 6px; border-radius: 2px; background: var(--mx-border-control); }
`;

/* ───────────── mx-popover (native Popover API → top layer, light dismiss) ───────────── */

/** Narrow touch layouts get sheets and full-screen dialogs instead of anchored overlays. */
export const isPhone = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 640px)').matches;

/**
 * An anchored overlay on the Popover API (top layer, light dismiss); a bottom sheet on phones. `show(anchor, placement)`, `hide()`.
 *
 * @tagname mx-popover
 * @fires mx-open - Opened.
 * @fires mx-close - Closed (light dismiss, Esc, or `hide()`).
 * @slot - The content.
 * @csspart popover - The popover box.
 * @cssprop --mx-list-max-height - Max height of a command list inside (56dvh in the phone sheet).
 * @cssprop --mx-popover-min-width - At least this wide (a select's list: as wide as its field), past the usual 360px too.
 */
export class MxPopover extends MxElement {
  static properties = { open: { type: Boolean, reflect: true }, placement: { type: String }, heading: { type: String } };
  /** Shown. */
  declare open: boolean;
  /** bottom-start (default), bottom-end, top-start or right-start; start / end follow the writing direction. */
  declare placement: Placement;
  /** Title of the phone sheet (what is being chosen); not shown next to an anchor. */
  declare heading: string;
  anchor: Element | DOMRect | null = null;
  private ro?: ResizeObserver;

  constructor() {
    super();
    this.open = false;
    this.placement = 'bottom-start';
    this.heading = '';
  }

  static styles = [base, gripCss, css`
    :host { display: contents; }
    .pop {
      position: fixed; inset: auto; margin: 0; padding: 0; border: 0; 
      min-width: min(max(200px, var(--mx-popover-min-width, 0px)), calc(100vw - 16px));
      max-width: min(max(360px, var(--mx-popover-min-width, 0px)), calc(100vw - 16px));
      background: var(--mx-surface-overlay); color: var(--mx-text); border-radius: var(--mx-radius-lg);
      box-shadow: var(--mx-shadow-popover); overflow: hidden;
      opacity: 0; transform: translateY(-2px) scale(0.985); transform-origin: var(--origin, 0 0);
      transition: opacity var(--mx-duration-color) var(--mx-ease-out), transform var(--mx-duration-base) var(--mx-ease-out),
        overlay var(--mx-duration-color), display var(--mx-duration-color);
      transition-behavior: allow-discrete;
    }
    /* forced colors drop the shadow, which draws the edge */
    @media (forced-colors: active) { .pop { border: 1px solid; } }
    .pop:popover-open { opacity: 1; transform: none; }
    @starting-style { .pop:popover-open { opacity: 0; transform: translateY(-2px) scale(0.985); } }
    /* Phones: anchored menus become bottom sheets — reachable with a thumb, never clipped by the keyboard edge. */
    .pop.sheet {
      inset: auto 0 var(--mx-keyboard-inset, 0px) 0; width: 100%; max-width: none; min-width: 0;
      max-height: min(78dvh, calc(var(--mx-viewport-height, 100dvh) - var(--mx-safe-top, 0px) - 16px));
      border-radius: var(--mx-radius-xl) var(--mx-radius-xl) 0 0; box-sizing: border-box;
      padding: 0 var(--mx-safe-right, 0px) max(0px, var(--mx-safe-bottom, 0px) - var(--mx-keyboard-inset, 0px)) var(--mx-safe-left, 0px);
      transform: translateY(16px); --mx-list-max-height: 56dvh;
    }
    .pop.sheet:popover-open { transform: none; }
    @starting-style { .pop.sheet:popover-open { transform: translateY(24px); } }
    .pop.sheet .grip { display: block; }
    .title { display: flex; align-items: center; min-height: 44px; padding: 0 var(--mx-space-2) 4px var(--mx-space-4); font-weight: var(--mx-weight-semibold); font-size: var(--mx-text-lg); }
    .title span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .title button { display: grid; place-items: center; width: 44px; height: 44px; border-radius: var(--mx-radius-md); color: var(--mx-text-muted); cursor: pointer; }
    .pop.sheet::backdrop { background: var(--mx-backdrop); }
  `];

  private get pop(): HTMLElement | null {
    return this.renderRoot.querySelector('.pop');
  }

  /** Open next to `anchor` (an element or a rect). */
  show(anchor: Element | DOMRect, placement?: Placement) {
    this.anchor = anchor;
    if (placement) this.placement = placement;
    this.open = true;
  }

  /** Close it. */
  hide() {
    this.open = false;
  }

  protected updated(changed: Map<string, unknown>) {
    const pop = this.pop;
    if (!pop || !changed.has('open')) return;
    if (this.open && !pop.matches(':popover-open')) {
      pop.showPopover();
      openPopovers++;
      this.reposition();
      this.ro = new ResizeObserver(() => this.reposition());
      this.ro.observe(pop);
      this.follow(true);
      this.emit('mx-open');
    } else if (!this.open && pop.matches(':popover-open')) {
      pop.hidePopover();
    }
  }

  private frame = 0;
  private onMove = (e: Event) => {
    /* its own list scrolling moves nothing */
    if (e.type === 'scroll' && e.composedPath().includes(this)) return;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => { if (this.open) this.reposition(); });
  };
  /** Stay with the anchor while something behind scrolls or the window changes. */
  private follow(on: boolean) {
    if (!(this.anchor instanceof Element) && on) return;
    const f = on ? 'addEventListener' : 'removeEventListener';
    window[f]('scroll', this.onMove, { capture: true, passive: true } as AddEventListenerOptions);
    window[f]('resize', this.onMove);
  }

  /** Place it again (after the anchor moved). */
  reposition() {
    const pop = this.pop;
    if (!pop || !this.anchor) return;
    const sheet = isPhone();
    pop.classList.toggle('sheet', sheet);
    if (sheet) { pop.style.left = ''; pop.style.top = ''; return; }
    position(pop, this.anchor, this.placement);
  }

  private onToggle(e: ToggleEvent) {
    if (e.newState === 'closed') {
      openPopovers = Math.max(0, openPopovers - 1);
      this.ro?.disconnect();
      this.follow(false);
      if (this.open) this.open = false;
      this.emit('mx-close');
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.ro?.disconnect();
    this.follow(false);
  }

  protected firstUpdated() {
    dragToClose(this.renderRoot.querySelector('.grip')!, this.pop!, () => this.hide());
  }

  render() {
    return html`<div class="pop" popover="auto" part="popover" @toggle=${this.onToggle}>
      <div class="grip">${this.heading ? html`<div class="title"><span>${this.heading}</span><button type="button" aria-label=${kitStrings.close} @click=${() => this.hide()}><mx-icon name="x" size="16"></mx-icon></button></div>` : nothing}</div><slot></slot></div>`;
  }
}
define('mx-popover', MxPopover);

/* ───────────── mx-command-list: searchable, keyboard-driven option list ───────────── */

export interface CommandItem {
  value: string;
  label: string;
  group?: string;
  hint?: string;
  keywords?: string;
  icon?: TemplateResult | string;
  shortcut?: string[];
  disabled?: boolean;
  /** Something is lost by picking it (Delete): drawn in the danger colour. */
  danger?: boolean;
  /** A line above it. */
  separator?: boolean;
  /** Opens this list in place, with a way back; picking inside it reports that item's value. */
  items?: CommandItem[];
}

function score(q: string, t: string): number {
  if (!q) return 1;
  const s = t.toLowerCase();
  const i = s.indexOf(q);
  if (i === 0) return 100;
  if (i > 0) return 60 - i * 0.1;
  // Subsequence match, but only within a tight window — "crane" must not match "Evaluate seCond shift fo R pAnel liNE".
  let best = 0;
  for (let start = s.indexOf(q[0]!); start !== -1; start = s.indexOf(q[0]!, start + 1)) {
    let qi = 0, sc = 0, streak = 0, k = start;
    for (; k < s.length && qi < q.length; k++) {
      if (s[k] === q[qi]) { qi++; streak++; sc += 1 + streak; } else streak = 0;
    }
    if (qi === q.length && k - start <= q.length * 2 + 2) best = Math.max(best, sc);
  }
  return best;
}

/**
 * A searchable, keyboard-driven option list (ARIA combobox + listbox): focus stays in the search box, ↑ / ↓ / Home / End move
 * the active option (`aria-activedescendant`; disabled ones are skipped), Enter picks, Esc dismisses. The chosen option has
 * `aria-selected`; `multiple` toggles options (`aria-checked`) and adds Reset, and Done on phones. An item with `items` opens
 * them in place (→ or Enter; ← or Backspace goes back). Fuzzy ranking, groups kept together, the match is highlighted.
 *
 * @tagname mx-command-list
 * @fires mx-select - An option was picked; detail: `{ value, selected }`.
 * @fires mx-query - The query changed; detail: the query.
 * @fires mx-dismiss - Esc, or Done.
 * @fires mx-back - The back button of the first step (with `back`).
 * @cssprop --mx-list-max-height - Max height of the scrolling list (default 320px).
 */
export class MxCommandList extends MxElement {
  static properties = {
    items: { attribute: false },
    selected: { attribute: false },
    multiple: { type: Boolean },
    placeholder: { type: String },
    query: { type: String },
    emptyText: { type: String, attribute: 'empty-text' },
    nosearch: { type: Boolean, reflect: true },
    nofilter: { type: Boolean },
    quickKeys: { type: Boolean, attribute: 'quick-keys' },
    active: { state: true },
    path: { state: true },
    heading: { type: String },
    back: { type: Boolean },
  };
  /** `{ value, label, group?, hint?, keywords?, icon?, shortcut?, disabled?, danger?, separator?, items? }[]`. */
  declare items: CommandItem[];
  /** Chosen values (ticked / checked). */
  declare selected: string[];
  /** Toggle options instead of picking one. */
  declare multiple: boolean;
  /** Search box placeholder (default `kitStrings.search`). */
  declare placeholder: string;
  /** The search text. */
  declare query: string;
  /** Shown when nothing matches (default `kitStrings.noResults`). */
  declare emptyText: string;
  /** Hide the search field (short lists). It stays focused off-screen, so typing still filters (type-ahead). */
  declare nosearch: boolean;
  /** Show `items` as given, in order: the app filters on `mx-query` (a server search, mx-combobox's own matching). */
  declare nofilter: boolean;
  /** While the query is empty, a digit picks the option whose `shortcut` is that digit. Off: shortcuts are only shown. */
  declare quickKeys: boolean;
  declare active: number;
  /** The submenus entered, outermost first. */
  declare path: CommandItem[];
  /** What this step chooses, above the list ("Status"). */
  declare heading: string;
  /** A back button next to the heading (fires `mx-back`). */
  declare back: boolean;
  private listId = nextId('list');

  constructor() {
    super();
    this.items = [];
    this.selected = [];
    this.multiple = false;
    this.placeholder = '';
    this.query = '';
    this.emptyText = '';
    this.nosearch = false;
    this.nofilter = false;
    this.quickKeys = false;
    this.active = 0;
    this.path = [];
    this.heading = '';
    this.back = false;
  }

  static styles = [base, css`
    :host { display: flex; flex-direction: column; min-height: 0; max-height: inherit; }
    .search { display: flex; align-items: center; gap: var(--mx-space-2); padding: 0 var(--mx-space-3); border-bottom: 1px solid var(--mx-border); color: var(--mx-text-faint); }
    :host([nosearch]) .search { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); border: 0; padding: 0; }
    input:focus-visible { box-shadow: none; }
    input { flex: 1; height: var(--mx-control-lg); border: 0; outline: 0; background: transparent; color: var(--mx-text); font: inherit; font-size: var(--mx-field-size); }
    input::placeholder { color: var(--mx-text-faint); }
    ul:focus-visible { outline: none; box-shadow: none; } /* the active option shows where the keyboard is */
    ul { list-style: none; margin: 0; padding: 4px; overflow-y: auto; max-height: var(--mx-list-max-height, 320px); overscroll-behavior: contain; }
    .group { padding: 8px 8px 4px; font: var(--mx-weight-medium) var(--mx-text-sm) / 1 var(--mx-font-sans); color: var(--mx-text-muted); }
    li[role='option'] {
      display: flex; align-items: center; gap: var(--mx-space-2); height: var(--mx-control-md); padding: 0 var(--mx-space-2);
      border-radius: var(--mx-radius-md); font-size: var(--mx-text-md); color: var(--mx-text-secondary); cursor: pointer; user-select: none;
    }
    li[aria-selected='true'], li[aria-checked='true'] { color: var(--mx-text); }
    li[role='option'].active { background: var(--mx-surface-active); color: var(--mx-text); }
    li.danger, li[role='option'].danger.active { color: var(--mx-danger-text); }
    li.danger .icon { color: inherit; }
    li.danger.active { background: var(--mx-danger-subtle); }
    li.sep { height: 1px; margin: 4px 8px; background: var(--mx-border); }
    mark { background: none; color: var(--mx-accent-text); font-weight: var(--mx-weight-semibold); }
    li.danger mark { color: inherit; }
    li[aria-disabled='true'] { opacity: 0.5; cursor: default; }
    @media (forced-colors: active) { li.active { outline: 2px solid Highlight; outline-offset: -2px; } }
    .step { display: flex; align-items: center; gap: var(--mx-space-1); min-height: var(--mx-control-lg); padding: 0 var(--mx-space-3); font-size: var(--mx-text-sm); font-weight: var(--mx-weight-semibold); color: var(--mx-text); }
    .step.has-back { padding-inline-start: 4px; }
    .step button, .bar button { cursor: pointer; border-radius: var(--mx-radius-md); color: var(--mx-text-muted); }
    .step button { display: grid; place-items: center; width: 28px; height: 28px; }
    .step button:hover { background: var(--mx-surface-hover); color: var(--mx-text); }
    .bar { display: flex; justify-content: space-between; gap: var(--mx-space-2); padding: 4px; border-top: 1px solid var(--mx-border); }
    .bar button { min-height: 28px; padding: 0 var(--mx-space-2); font-size: var(--mx-text-sm); color: var(--mx-accent-text); }
    .bar button:hover { background: var(--mx-surface-hover); }
    .bar .done { display: none; margin-inline-start: auto; }
    @media (max-width: 640px) { .bar button, .step button { min-height: 44px; min-width: 44px; } .bar .done { display: block; font-weight: var(--mx-weight-semibold); } }
    .icon { display: inline-flex; width: 16px; justify-content: center; color: var(--mx-text-muted); }
    .label { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .hint { color: var(--mx-text-muted); font-size: var(--mx-text-sm); }
    .check { width: 14px; height: 14px; border-radius: 4px; border: 1px solid var(--mx-border-control); display: inline-grid; place-items: center; color: var(--mx-on-accent); }
    .check.on { background: var(--mx-accent); border-color: var(--mx-accent); box-shadow: inset 0 0 0 1px var(--mx-accent-edge); }
    .tick { color: var(--mx-accent-text); }
    .kbd { display: inline-flex; gap: 2px; }
    /* touch screens: 44 px rows, and no keyboard shortcuts to show */
    @media (pointer: coarse) { li[role='option'] { height: var(--mx-control-lg); } }
    @media (hover: none) { .kbd { display: none; } }
    .empty { padding: var(--mx-space-6) var(--mx-space-3); text-align: center; color: var(--mx-text-muted); font-size: var(--mx-text-md); }
  `];

  get filtered(): CommandItem[] {
    const q = this.query.trim().toLowerCase();
    const items = this.path[this.path.length - 1]?.items ?? this.items;
    if (!q || this.nofilter) return items;
    const ranked = items
      .map((it) => {
        // An exact word in label/keywords (e.g. an identifier like "ENG-1") always outranks prefix matches ("ENG-17").
        const words = `${it.label} ${it.keywords ?? ''} ${it.hint ?? ''}`.toLowerCase().split(/\s+/);
        const exact = words.includes(q) ? 1000 : 0;
        return { it, s: exact + Math.max(score(q, it.label), score(q, it.keywords ?? '') * 0.8) };
      })
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s);
    // Keep groups contiguous (one header each), ordered by each group's best hit.
    const byGroup = new Map<string, CommandItem[]>();
    for (const { it } of ranked) {
      const g = it.group ?? '';
      let list = byGroup.get(g);
      if (!list) byGroup.set(g, (list = []));
      list.push(it);
    }
    return [...byGroup.values()].flat();
  }

  /** Highlight a value (e.g. the current selection when a select opens). */
  activate(value: string) {
    const i = this.filtered.findIndex((x) => x.value === value);
    if (i >= 0) {
      this.active = i;
      this.updateComplete.then(() => this.renderRoot.querySelector('li.active')?.scrollIntoView({ block: 'nearest' }));
    }
  }

  /** Focus the search box; on touch-only devices the list, so the on-screen keyboard waits for a tap on the search box. */
  focusInput() {
    this.renderRoot.querySelector<HTMLElement>(autofocusAllowed() ? 'input' : 'ul')?.focus();
  }

  firstUpdated() {
    requestAnimationFrame(() => this.focusInput());
  }

  private choose(item: CommandItem | undefined) {
    if (!item || item.disabled) return;
    if (item.items) return this.step([...this.path, item]);
    let selected = this.selected;
    if (this.multiple) {
      selected = selected.includes(item.value) ? selected.filter((v) => v !== item.value) : [...selected, item.value];
      this.selected = selected;
    }
    this.emit('mx-select', { value: item.value, selected });
  }

  /** Enter a submenu or leave it. */
  private step(path: CommandItem[]) {
    const left = this.path.length > path.length ? this.path[path.length] : undefined;
    this.path = path;
    this.query = '';
    this.active = left ? Math.max(0, this.filtered.indexOf(left)) : Math.max(0, this.move(-1, 1));
  }
  private goBack() {
    if (this.path.length) this.step(this.path.slice(0, -1));
    else this.emit('mx-back');
    this.focusInput();
  }
  /** The next enabled option from `i` in direction `d` (wraps); `i` itself when there is none. */
  private move(i: number, d: 1 | -1): number {
    const list = this.filtered, n = list.length;
    for (let k = 1; k <= n; k++) { const j = (((i + d * k) % n) + n) % n; if (!list[j]!.disabled) return j; }
    return Math.max(0, i);
  }

  private onKey(e: KeyboardEvent) {
    const list = this.filtered;
    const sub = this.path.length > 0 || this.back;
    if (!this.query && sub && (e.key === 'Backspace' || (this.path.length && inlineStep(e.key, directionOf(this)) === -1))) { e.preventDefault(); return this.goBack(); }
    if (!this.query && list[this.active]?.items && inlineStep(e.key, directionOf(this)) === 1) { e.preventDefault(); return this.choose(list[this.active]); }
    if (this.quickKeys && !this.query && /^\d$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing) {
      const hit = list.find((it) => !it.disabled && it.shortcut?.length === 1 && it.shortcut[0] === e.key);
      if (hit) { e.preventDefault(); this.choose(hit); return; }
    }
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); this.active = this.move(this.active, 1); break;
      case 'ArrowUp': e.preventDefault(); this.active = this.move(this.active, -1); break;
      /* Home / End jump to the first / last option; with a query typed they move the caret in the search field. */
      case 'Home': case 'End':
        if (this.query && !this.nosearch) return;
        e.preventDefault();
        this.active = e.key === 'Home' ? this.move(-1, 1) : this.move(list.length, -1);
        break;
      case 'Enter': e.preventDefault(); this.choose(list[this.active]); break;
      case 'Escape': e.preventDefault(); e.stopPropagation(); this.emit('mx-dismiss'); return;
      default: return;
    }
    this.updateComplete.then(() => this.renderRoot.querySelector('li.active')?.scrollIntoView({ block: 'nearest' }));
  }

  /** The label with the typed text picked out. */
  private label(text: string): unknown {
    const q = this.query.trim();
    const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
    return i < 0 ? text : html`${text.slice(0, i)}<mark>${text.slice(i, i + q.length)}</mark>${text.slice(i + q.length)}`;
  }

  private reset() {
    this.selected = [];
    this.emit('mx-select', { value: '', selected: [] });
    this.focusInput();
  }

  protected willUpdate(changed: Map<string, unknown>) {
    /* new items from outside: the submenu they belonged to is gone */
    if (changed.has('items') && this.path.length) this.path = [];
    /* the highlight starts on something that can be picked */
    if (changed.has('query') || changed.has('items')) { const l = this.filtered; if (l[this.active]?.disabled) this.active = this.move(this.active, 1); }
  }

  render() {
    const list = this.filtered;
    if (this.active >= list.length) this.active = Math.max(0, list.length - 1);
    const title = this.path[this.path.length - 1]?.label ?? this.heading;
    const back = this.path.length > 0 || this.back;
    let lastGroup: string | undefined;
    const activeId = list[this.active] ? `${this.listId}-${this.active}` : '';
    return html`
      ${title || back ? html`<div class="step ${back ? 'has-back' : ''}">${back ? html`<button type="button" aria-label=${kitStrings.back} @mousedown=${(e: Event) => e.preventDefault()} @click=${this.goBack}><mx-icon name="chevron-left" size="14"></mx-icon></button>` : nothing}<span>${title}</span></div>` : nothing}
      <div class="search">
        <mx-icon name="search" size="14"></mx-icon>
        <input .value=${this.query} placeholder=${this.placeholder || kitStrings.search} aria-label=${this.getAttribute('aria-label') || this.placeholder || kitStrings.search} role="combobox" aria-expanded="true"
          aria-controls=${this.listId} aria-activedescendant=${activeId || nothing} aria-autocomplete="list"
          @input=${(e: Event) => { this.query = (e.target as HTMLInputElement).value; this.active = Math.max(0, this.move(-1, 1)); this.emit('mx-query', this.query); }}
          @keydown=${this.onKey} />
      </div>
      <ul id=${this.listId} role="listbox" tabindex="-1" aria-label=${this.getAttribute('aria-label') || this.placeholder || kitStrings.search}
        aria-activedescendant=${activeId || nothing} @keydown=${this.onKey} aria-multiselectable=${this.multiple ? 'true' : 'false'}>
        ${list.length === 0 ? html`<li class="empty" role="presentation">${this.emptyText || kitStrings.noResults}</li>` : nothing}
        ${list.map((it, i) => {
          const header = it.group && it.group !== lastGroup ? html`<li class="group" role="presentation">${it.group}</li>` : nothing;
          lastGroup = it.group;
          const on = this.selected.includes(it.value);
          return html`${header}${it.separator && i ? html`<li class="sep" role="presentation"></li>` : nothing}<li id=${`${this.listId}-${i}`} role="option" class="${i === this.active ? 'active' : ''} ${it.danger ? 'danger' : ''}"
            aria-selected=${this.multiple ? nothing : on ? 'true' : 'false'} aria-checked=${this.multiple ? (on ? 'true' : 'false') : nothing} aria-disabled=${it.disabled ? 'true' : 'false'}
            @mousemove=${() => { if (this.active !== i) this.active = i; }}
            @mousedown=${(e: Event) => e.preventDefault()}
            @click=${() => this.choose(it)}>
            ${this.multiple ? html`<span class="check ${on ? 'on' : ''}">${on ? html`<mx-icon name="check" size="10"></mx-icon>` : nothing}</span>` : nothing}
            ${it.icon ? html`<span class="icon">${typeof it.icon === 'string' ? html`<mx-icon name=${it.icon} size="14"></mx-icon>` : it.icon}</span>` : nothing}
            <span class="label">${this.label(it.label)}</span>
            ${it.hint ? html`<span class="hint">${it.hint}</span>` : nothing}
            ${it.shortcut ? html`<span class="kbd">${it.shortcut.map((k) => html`<mx-kbd>${k}</mx-kbd>`)}</span>` : nothing}
            ${!this.multiple && on ? html`<mx-icon class="tick" name="check" size="14"></mx-icon>` : nothing}
            ${it.items ? html`<mx-icon name="chevron-right" size="14"></mx-icon>` : nothing}
          </li>`;
        })}
      </ul>
      ${this.multiple ? html`<div class="bar" ?hidden=${!this.selected.length && !isPhone()}>
        ${this.selected.length ? html`<button type="button" @mousedown=${(e: Event) => e.preventDefault()} @click=${this.reset}>${kitStrings.reset}</button>` : nothing}
        <button type="button" class="done" @click=${() => this.emit('mx-dismiss')}>${kitStrings.done}</button></div>` : nothing}`;
  }
}
define('mx-command-list', MxCommandList);

/* ───────────── mx-picker: popover + command list in one call ───────────── */

export interface PickerOptions {
  anchor: Element | DOMRect;
  items: CommandItem[];
  selected?: string[];
  multiple?: boolean;
  placeholder?: string;
  /** What is being chosen: the title of the phone sheet, and of the step with `onBack`. */
  heading?: string;
  /** A step of something longer (Filter → Status): a back button that closes this one and calls you. */
  onBack?: () => void;
  placement?: Placement;
  /** Digits pick the option with that `shortcut` while the search is empty (default true). */
  quickKeys?: boolean;
  /** A short menu: no search field (typing still filters). */
  nosearch?: boolean;
  onSelect: (value: string, selected: string[]) => void;
  onClose?: () => void;
}

/** Imperative helper: opens a searchable picker anchored to an element. Single-select closes on choose. */
export function openPicker(o: PickerOptions): () => void {
  const pop = document.createElement('mx-popover');
  const list = document.createElement('mx-command-list');
  list.items = o.items;
  list.selected = o.selected ?? [];
  list.multiple = !!o.multiple;
  list.quickKeys = o.quickKeys ?? true;
  list.nosearch = !!o.nosearch;
  list.placeholder = o.placeholder ?? kitStrings.search;
  pop.appendChild(list);
  if (o.onBack) { list.heading = o.heading ?? ''; list.back = true; list.addEventListener('mx-back', () => { close(); o.onBack!(); }); }
  else pop.heading = o.heading ?? '';
  /* mounted at the end of <body> (or the open dialog): carry the anchor's writing direction along */
  if (o.anchor instanceof Element) pop.setAttribute('dir', directionOf(o.anchor));
  (dialogStack[dialogStack.length - 1] ?? document.body).appendChild(pop);
  const close = () => pop.hide();
  // Keep the picker's lifecycle events from reaching an enclosing dialog's listeners.
  pop.addEventListener('mx-open', (e) => { e.stopPropagation(); void list.updateComplete.then(() => list.focusInput()); });
  list.addEventListener('mx-select', (e) => {
    const d = (e as CustomEvent<{ value: string; selected: string[] }>).detail;
    o.onSelect(d.value, d.selected);
    if (!o.multiple) close();
  });
  list.addEventListener('mx-dismiss', close);
  pop.addEventListener('mx-close', (e) => {
    e.stopPropagation();
    /* before anything is removed: a picker opened from this one (Filter → Status) or a clicked field keeps its focus */
    const back = mayReturnFocus(pop);
    pop.remove();
    o.onClose?.();
    if (back && o.anchor instanceof HTMLElement) o.anchor.focus();
  });
  pop.updateComplete.then(() => pop.show(o.anchor, o.placement));
  return close;
}

/* ───────────── mx-dialog / mx-drawer (native <dialog>: top layer, inert background, Esc) ───────────── */

/* header, body and footer of every modal frame */
const modalCss = css`
  dialog::backdrop { background: var(--mx-backdrop); backdrop-filter: blur(2px); }
  header { display: flex; align-items: center; gap: var(--mx-space-2); padding: var(--mx-space-3) var(--mx-space-4); border-bottom: 1px solid var(--mx-border); }
  h2 { margin: 0; font: var(--mx-weight-semibold) var(--mx-text-lg) / 1.3 var(--mx-font-sans); color: var(--mx-text); text-wrap: balance; }
  .titles { flex: 1; min-width: 0; display: grid; gap: 2px; }
  .desc { margin: 0; font-size: var(--mx-text-md); line-height: 1.4; color: var(--mx-text-muted); text-wrap: pretty; }
  .body { overflow: auto; min-height: 0; overscroll-behavior: contain; }
  :host([padded]) .body { padding: var(--mx-space-4); }
  @media (forced-colors: active) { dialog { border: 1px solid; } }
  footer { display: flex; align-items: center; justify-content: flex-end; gap: var(--mx-space-2); padding: var(--mx-space-3) var(--mx-space-4); border-top: 1px solid var(--mx-border); }
  .x { align-self: flex-start; display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: var(--mx-radius-md); color: var(--mx-text-muted); cursor: pointer; }
  /* phones: the action that goes on takes the width, × is a finger wide */
  @media (max-width: 640px) { .x { width: 44px; height: 44px; margin: -6px -10px -6px 0; } ::slotted(mx-button[variant='primary']), ::slotted(mx-button[solid]) { flex: 1; } }
  .x:hover { background: var(--mx-surface-hover); color: var(--mx-text); }
  .x:focus-visible { box-shadow: var(--mx-focus-ring); }
`;

/**
 * What mx-dialog and mx-drawer share: a native modal <dialog> (top layer; the page behind is inert, so focus stays
 * inside), Esc and a backdrop click close it — a press that starts inside (selecting text and releasing outside)
 * does not — and on close focus returns to what had it before.
 */
export abstract class MxModal extends MxElement {
  static properties: PropertyDeclarations = {
    open: { type: Boolean, reflect: true }, heading: { type: String }, description: { type: String },
    padded: { type: Boolean, reflect: true }, dirty: { type: Boolean }, guard: { type: Boolean },
  };
  /** Shown as a modal. */
  declare open: boolean;
  /** Title in the header (and the accessible name); without it there is no header. */
  declare heading: string;
  /** A line under the title. */
  declare description: string;
  /** Padding around the body (without it the content reaches the edges). */
  declare padded: boolean;
  /** There is something unsaved: ×, Esc and the backdrop ask before closing (`kitStrings.unsaved…`). `close()` does not ask. */
  declare dirty: boolean;
  /** `dirty` by itself: once the person changes any field inside, until it closes. For forms, not for search or instant settings. */
  declare guard: boolean;
  /** A field inside was changed since it opened. */
  private touched = false;
  private asking = false;
  private uid = nextId('modal');

  constructor() {
    super();
    this.open = false;
    this.heading = '';
    this.description = '';
    this.padded = false;
    this.dirty = false;
    this.guard = false;
    for (const type of ['input', 'mx-input', 'mx-change']) this.addEventListener(type, (e) => {
      /* not from a dialog opened over this one */
      if (e.composedPath().find((x) => x instanceof MxModal) === this) this.touched = true;
    });
  }

  /** Focus before opening, given back on close. */
  protected returnTo: HTMLElement | null = null;
  /** The press that may end in a backdrop click began on the backdrop. */
  protected downOutside = false;

  protected updated(changed: Map<string, unknown>) {
    const d = this.renderRoot.querySelector('dialog');
    if (!d || !changed.has('open')) return;
    this.touched = false;
    if (this.open && !d.open) {
      this.returnTo = deepActive();
      d.showModal();
      if (!dialogStack.includes(this)) dialogStack.push(this);
    }
    if (!this.open && d.open) d.close();
  }

  /** The footer is there only while something is slotted into it. */
  private syncFooter = () => {
    const slot = this.renderRoot.querySelector<HTMLSlotElement>('slot[name="footer"]');
    if (slot) slot.parentElement!.hidden = !slot.assignedNodes({ flatten: true }).length;
  };

  protected firstUpdated() {
    this.syncFooter();
    dragToClose(this.renderRoot.querySelector('.grip')!, this.renderRoot.querySelector('dialog')!, () => void this.dismiss());
  }

  /** Close it (focus returns to what had it before). */
  close() {
    this.open = false;
  }

  /** The person asked to close it: `mx-request-close` can stop that, `dirty` asks first. */
  protected async dismiss() {
    if (this.asking || !this.emit('mx-request-close', undefined, { cancelable: true })) return;
    if (this.dirty || (this.guard && this.touched)) {
      this.asking = true;
      const go = await confirmDialog({ heading: kitStrings.unsavedTitle, message: kitStrings.unsavedText, confirm: kitStrings.discard, cancel: kitStrings.keepEditing, danger: true });
      this.asking = false;
      if (!go) return;
    }
    this.close();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    const k = dialogStack.indexOf(this);
    if (k !== -1) dialogStack.splice(k, 1);
  }

  protected onClose(e?: Event) {
    /* the close event is queued: if the dialog was opened again before it arrived, it is still open — keep it so */
    const reopened = !!(e?.currentTarget as HTMLDialogElement | null)?.open;
    if (!reopened) {
      const k = dialogStack.indexOf(this);
      if (k !== -1) dialogStack.splice(k, 1);
      if (this.open) this.open = false;
      const back = this.returnTo;
      this.returnTo = null;
      if (back?.isConnected) {
        const now = deepActive();
        if (!now || now === document.body || this.contains(now) || this.renderRoot.contains(now)) back.focus({ preventScroll: true });
      }
    }
    this.emit('mx-close');
  }

  /** On the backdrop: the dialog element itself was hit outside its box (`::backdrop` hits report the dialog). */
  protected outside(e: MouseEvent): boolean {
    const d = e.currentTarget as HTMLElement;
    if (e.target !== d) return false;
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  }

  protected onBackdrop(e: MouseEvent) {
    const close = this.downOutside && this.outside(e);
    this.downOutside = false;
    if (close) void this.dismiss();
  }

  /** Announce it as an alert dialog (a question that must be answered). */
  alert = false;

  /** `data-pos` of the <dialog> (alignment, placement). */
  protected abstract pos(): string;
  /** Inline style of the <dialog> (its size). */
  protected abstract frameStyle(): string;

  render() {
    return html`<dialog part="dialog" style=${this.frameStyle()} data-pos=${this.pos()} role=${this.alert ? 'alertdialog' : nothing} aria-label=${this.heading || nothing} aria-describedby=${this.description ? `${this.uid}-d` : nothing}
      @close=${this.onClose} @cancel=${(e: Event) => { if (e.target !== e.currentTarget) return; e.preventDefault(); void this.dismiss(); }}
      @pointerdown=${(e: PointerEvent) => { this.downOutside = this.outside(e); }} @click=${this.onBackdrop}>
      <div class="grip"></div>${this.heading ? html`<header><div class="titles"><h2>${this.heading}</h2>${this.description ? html`<p class="desc" id="${this.uid}-d">${this.description}</p>` : nothing}</div><slot name="header-end"></slot>
        <button class="x" aria-label=${kitStrings.close} @click=${() => this.dismiss()}><mx-icon name="x" size="14"></mx-icon></button></header>` : nothing}
      <div class="body"><slot></slot></div>
      <footer><slot name="footer" @slotchange=${this.syncFooter}></slot></footer>
    </dialog>`;
  }
}

/**
 * Modal dialog on the native <dialog> (top layer; the page behind is inert, so focus stays inside). Esc and a click on
 * the backdrop close it — a press that starts inside (selecting text and releasing outside) does not. On close, focus
 * returns to what had it before. Emits `mx-close`. Full screen on phones.
 *
 * @tagname mx-dialog
 * @fires mx-close - Closed (×, Esc, backdrop, or `open = false`).
 * @fires mx-request-close - The person asked to close it (×, Esc, backdrop); cancelable.
 * @slot - The body.
 * @slot footer - Buttons, at the inline end (the footer is hidden without them).
 * @slot header-end - Next to the heading, before ×.
 * @csspart dialog - The native <dialog>.
 */
export class MxDialog extends MxModal {
  static properties = { width: { type: String }, align: { type: String }, compact: { type: Boolean, reflect: true } };
  /** Width on wider screens (any CSS length; default 560px). Full screen on phones. */
  declare width: string;
  /** top (default: 12vh from the top) or center. */
  declare align: 'center' | 'top';
  /** Short content (a question, one field): a bottom sheet on phones instead of the full screen. */
  declare compact: boolean;

  constructor() {
    super();
    this.width = '560px';
    this.align = 'top';
    this.compact = false;
  }

  protected pos() { return this.align; }
  protected frameStyle() { return `--w:${this.width}`; }

  static styles = [base, gripCss, modalCss, css`
    dialog {
      padding: 0; border: 0; width: min(var(--w), calc(100vw - 32px)); max-height: calc(100vh - 32px);
      background: var(--mx-surface-raised); color: var(--mx-text); border-radius: var(--mx-radius-xl); box-shadow: var(--mx-shadow-dialog);
      overflow: hidden; display: flex; flex-direction: column;
      opacity: 0; transform: translateY(8px) scale(0.98);
      transition: opacity var(--mx-duration-base) var(--mx-ease-out), transform var(--mx-duration-slow) var(--mx-ease-out),
        overlay var(--mx-duration-base), display var(--mx-duration-base);
      transition-behavior: allow-discrete;
    }
    dialog:not([open]) { display: none; }
    dialog[data-pos='top'] { margin-top: 12vh; max-height: calc(88vh - 16px); }
    dialog[open] { opacity: 1; transform: none; }
    @starting-style { dialog[open] { opacity: 0; transform: translateY(8px) scale(0.98); } }
    @media (max-width: 640px) {
      dialog, dialog[data-pos='top'] {
        width: 100vw; max-width: 100vw; height: var(--mx-viewport-height, 100dvh); max-height: var(--mx-viewport-height, 100dvh); margin: 0; border-radius: 0; box-shadow: none;
        transform: translateY(24px); padding: var(--mx-safe-top, 0px) var(--mx-safe-right, 0px) 0 var(--mx-safe-left, 0px); box-sizing: border-box;
      }
      /* the slide-in offset above must not outlive the opening animation (it used to: the sheet stayed 24 px low, footer cut off) */
      dialog[open] { transform: none; }
      @starting-style { dialog[open] { opacity: 0; transform: translateY(24px); } }
      .body { flex: 1; }
      header { min-height: 52px; }
      :host([compact]) dialog, :host([compact]) dialog[data-pos='top'] {
        height: fit-content; max-height: calc(var(--mx-viewport-height, 100dvh) - var(--mx-safe-top, 0px) - 16px); margin: auto 0 var(--mx-keyboard-inset, 0px);
        padding-top: 0; border-radius: var(--mx-radius-xl) var(--mx-radius-xl) 0 0;
      }
      :host([compact]) .grip { display: block; }
      /* home-indicator gap, dropped while the keyboard covers that edge */
      footer { padding-bottom: calc(var(--mx-space-3) + max(0px, var(--mx-safe-bottom, 0px) - var(--mx-keyboard-inset, 0px))); }
    }
  `];
}
define('mx-dialog', MxDialog);

/**
 * A side sheet on the native modal <dialog>, sliding in from an edge: `placement` start / end (logical: the inline
 * end is the left in RTL), left / right (physical), or bottom (a sheet with a handle). Everything mx-dialog does —
 * focus stays inside (the page behind is inert), Esc and a backdrop click close it, focus returns on close, pickers
 * opened inside mount inside it. On phones a side drawer leaves a strip of the page visible and follows the safe
 * areas; a bottom drawer sits on the on-screen keyboard, like the kit's bottom sheets.
 *
 * @tagname mx-drawer
 * @fires mx-close - Closed (×, Esc, backdrop, or `open = false`).
 * @fires mx-request-close - The person asked to close it (×, Esc, backdrop); cancelable.
 * @slot - The body (scrolls).
 * @slot footer - Buttons, at the inline end (hidden without them).
 * @slot header-end - Next to the heading, before ×.
 * @csspart dialog - The native <dialog>.
 */
export class MxDrawer extends MxModal {
  static properties = { placement: { type: String, reflect: true }, size: { type: String } };
  /** end (default), start, left, right or bottom. */
  declare placement: 'start' | 'end' | 'left' | 'right' | 'bottom';
  /** Width of a side drawer, or the largest height of a bottom one (any CSS length; default 360px / 85dvh). */
  declare size: string;

  constructor() {
    super();
    this.placement = 'end';
    this.size = '';
  }

  /** The physical edge: start / end resolved with the writing direction. */
  private get edge(): 'left' | 'right' | 'bottom' {
    const p = this.placement;
    if (p === 'left' || p === 'right' || p === 'bottom') return p;
    const rtl = directionOf(this) === 'rtl';
    return (p === 'start') !== rtl ? 'left' : 'right';
  }

  protected pos() { return this.edge; }
  protected frameStyle() { return this.size ? `--size:${this.size}` : ''; }

  static styles = [base, gripCss, modalCss, css`
    dialog {
      position: fixed; padding: 0; border: 0; margin: 0; max-width: none; max-height: none; box-sizing: border-box;
      background: var(--mx-surface-raised); color: var(--mx-text); box-shadow: var(--mx-shadow-dialog);
      overflow: hidden; display: flex; flex-direction: column;
      transition: transform var(--mx-duration-slow) var(--mx-ease-out), opacity var(--mx-duration-base) var(--mx-ease-out),
        overlay var(--mx-duration-slow), display var(--mx-duration-slow);
      transition-behavior: allow-discrete;
    }
    dialog:not([open]) { display: none; }
    dialog[data-pos='left'], dialog[data-pos='right'] {
      inset-block: 0; height: var(--mx-viewport-height, 100dvh); width: min(var(--size, 360px), calc(100vw - 48px));
      padding-top: var(--mx-safe-top, 0px);
    }
    dialog[data-pos='left'] { left: 0; right: auto; border-radius: 0 var(--mx-radius-xl) var(--mx-radius-xl) 0; transform: translateX(-100%); padding-left: var(--mx-safe-left, 0px); }
    dialog[data-pos='right'] { right: 0; left: auto; border-radius: var(--mx-radius-xl) 0 0 var(--mx-radius-xl); transform: translateX(100%); padding-right: var(--mx-safe-right, 0px); }
    dialog[data-pos='bottom'] {
      inset-inline: 0; top: auto; bottom: var(--mx-keyboard-inset, 0px); width: 100%;
      max-height: min(var(--size, 85dvh), calc(var(--mx-viewport-height, 100dvh) - var(--mx-safe-top, 0px) - 16px));
      border-radius: var(--mx-radius-xl) var(--mx-radius-xl) 0 0; transform: translateY(100%);
      padding: 0 var(--mx-safe-right, 0px) max(0px, var(--mx-safe-bottom, 0px) - var(--mx-keyboard-inset, 0px)) var(--mx-safe-left, 0px);
    }
    dialog[data-pos='bottom'] .grip { display: block; }
    dialog[open] { transform: none; }
    @starting-style {
      dialog[open][data-pos='left'] { transform: translateX(-100%); }
      dialog[open][data-pos='right'] { transform: translateX(100%); }
      dialog[open][data-pos='bottom'] { transform: translateY(100%); }
    }
    .body { flex: 1; }
    dialog[data-pos='bottom'] .body { flex: 0 1 auto; }
    footer { padding-bottom: calc(var(--mx-space-3) + max(0px, var(--mx-safe-bottom, 0px) - var(--mx-keyboard-inset, 0px))); }
    dialog[data-pos='bottom'] footer { padding-bottom: var(--mx-space-3); }
    @media (max-width: 640px) { header { min-height: 52px; } }
  `];
}
define('mx-drawer', MxDrawer);

/* ───────────── confirmDialog / promptDialog: the questions apps used window.confirm() for ───────────── */

export interface ConfirmOptions {
  /** The question ("Delete the project?"). */
  heading: string;
  /** What happens then. */
  message?: string;
  /** The button that goes on (default `kitStrings.confirm`): name the action ("Delete"). */
  confirm?: string;
  cancel?: string;
  /** Something is lost: a red button, and the focus starts on Cancel. */
  danger?: boolean;
}
export interface PromptOptions extends Omit<ConfirmOptions, 'danger'> {
  /** Label of the field. */
  label?: string;
  value?: string;
  placeholder?: string;
  maxlength?: number;
  /** An empty answer is not accepted. */
  required?: boolean;
}

function ask<T>(o: ConfirmOptions, field: HTMLElement | null, answer: (yes: boolean) => T | undefined): Promise<T> {
  return new Promise((resolve) => {
    const d = document.createElement('mx-dialog');
    d.heading = o.heading;
    d.width = '420px';
    d.compact = true;
    d.align = 'center';
    let done = false;
    const finish = (yes: boolean) => {
      if (done) return;
      const v = answer(yes);
      if (v === undefined) return;
      done = true;
      d.close();
      resolve(v);
    };
    if (o.message) d.description = o.message;
    if (field) { d.padded = true; d.append(field); }
    const button = (text: string, attrs: Record<string, string>, on: () => void) => {
      const b = document.createElement('mx-button');
      for (const [k, v] of Object.entries(attrs)) b.setAttribute(k, v);
      b.slot = 'footer';
      b.textContent = text;
      b.addEventListener('click', on);
      d.append(b);
      return b;
    };
    d.alert = !field;
    const no = button(o.cancel ?? kitStrings.cancel, {}, () => finish(false));
    const yes = button(o.confirm ?? (field ? kitStrings.save : kitStrings.confirm), o.danger ? { variant: 'danger', solid: '' } : { variant: 'primary' }, () => finish(true));
    field?.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); finish(true); } });
    d.addEventListener('mx-close', (e) => { e.stopPropagation(); finish(false); setTimeout(() => d.remove(), 400); });
    /* a modal makes everything outside it inert, so a question asked over a dialog goes inside it */
    (dialogStack[dialogStack.length - 1] ?? document.body).appendChild(d);
    d.open = true;
    void d.updateComplete.then(() => (field ?? (o.danger ? no : yes)).focus());
  });
}

/** Ask before going on. Resolves true when the person confirms; Esc, × and the backdrop are "no". */
export function confirmDialog(o: ConfirmOptions): Promise<boolean> {
  return ask<boolean>(o, null, (yes) => yes);
}

/** Ask for a line of text. Resolves the text, or null when the person backs out. */
export function promptDialog(o: PromptOptions): Promise<string | null> {
  const f = document.createElement('mx-input') as HTMLElement & { label: string; value: string; placeholder: string; required: boolean; error: string; maxlength: number | null; select(): void };
  f.label = o.label ?? o.heading;
  f.value = o.value ?? '';
  f.placeholder = o.placeholder ?? '';
  f.required = !!o.required;
  f.maxlength = o.maxlength ?? null;
  f.addEventListener('mx-input', () => { f.error = ''; });
  const p = ask<string | null>(o, f, (yes) => {
    if (!yes) return null;
    if (o.required && !f.value.trim()) { f.error = kitStrings.valueMissing; f.focus(); return undefined; }
    return f.value;
  });
  requestAnimationFrame(() => f.select?.());
  return p;
}

/* ───────────── mx-tooltip ───────────── */

/** When the last tooltip closed: the next one along a toolbar opens at once. */
let lastTip = 0;

/**
 * Tooltip on hover / focus of the slotted trigger (not on touch screens). The text describes the trigger for
 * assistive tech: it is set as `aria-description` on the slotted element itself — an id reference
 * (`aria-describedby`) cannot cross the shadow boundary — and `mx-button` passes it on to its inner button.
 * The pointer can move onto it, and Escape dismisses it without moving focus (WCAG 1.4.13). A text that only repeats the
 * trigger's own name is not read twice.
 *
 * @tagname mx-tooltip
 * @slot - The trigger (one element).
 */
export class MxTooltip extends MxElement {
  static properties = { content: { type: String }, shortcut: { type: String }, placement: { type: String } };
  /** The text (also the trigger's `aria-description`). */
  declare content: string;
  /** Keys shown after the text, space-separated ("⌘ K"). */
  declare shortcut: string;
  /** Where it appears (default bottom-start). */
  declare placement: Placement;
  private timer?: number;
  private tipId = nextId('tip');
  private shown = false;
  /** The element we described, and its own aria-description before (restored when it leaves or we go). */
  private described: { el: Element; prev: string | null; ours: string } | null = null;

  constructor() {
    super();
    this.content = '';
    this.shortcut = '';
    this.placement = 'bottom-start';
  }

  static styles = [base, css`
    :host { display: inline-flex; }
    .tip {
      position: fixed; inset: auto; margin: 0; border: 0; padding: 4px 8px; display: none; align-items: center; gap: 6px;
      background: var(--mx-surface-overlay); color: var(--mx-text); font-size: var(--mx-text-sm); border-radius: var(--mx-radius-md);
      box-shadow: var(--mx-shadow-popover); max-width: min(280px, calc(100vw - 16px)); line-height: 1.4; text-wrap: pretty; overflow-wrap: break-word;
    }
    .tip:popover-open { display: inline-flex; }
  `];

  /** What the trigger is described as: the text and its shortcut ("Archive (E)"). */
  get description(): string {
    const c = this.content.trim();
    const el = this.renderRoot?.querySelector('slot')?.assignedElements({ flatten: true })[0];
    if (el && c && [el.getAttribute('aria-label'), (el as { label?: string }).label, el.textContent].some((n) => n?.trim() === c)) return this.shortcut;
    return c && this.shortcut ? `${c} (${this.shortcut})` : c;
  }

  private show = () => {
    if (typeof matchMedia === 'function' && matchMedia('(hover: none)').matches) return;
    if (!this.content) return;
    clearTimeout(this.timer);
    if (this.shown) return;
    this.timer = window.setTimeout(() => {
      const tip = this.renderRoot.querySelector('.tip') as HTMLElement | null;
      if (!tip || !this.isConnected) return;
      tip.showPopover?.();
      position(tip, this, this.placement, 6);
      this.shown = true;
      document.addEventListener('keydown', this.onKey, true);
    }, performance.now() - lastTip < 300 ? 0 : 450);
  };

  /** Leaving with the pointer: a moment to reach the tip itself. */
  private leave = () => {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(this.hide, 120);
  };

  private hide = () => {
    if (this.shown) lastTip = performance.now();
    clearTimeout(this.timer);
    document.removeEventListener('keydown', this.onKey, true);
    this.shown = false;
    const tip = this.renderRoot.querySelector('.tip') as HTMLElement | null;
    try { if (tip?.matches(':popover-open')) tip.hidePopover(); } catch { /* no popover support */ }
  };

  /** Escape closes the tip only (a dialog around it stays open: the key is not consumed unless the tip was shown). */
  private onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !this.shown) return;
    e.stopPropagation();
    this.hide();
  };

  /** Describe the slotted trigger (and stop describing one that left). */
  private describe = () => {
    const slot = this.renderRoot.querySelector('slot');
    const el = slot?.assignedElements({ flatten: true })[0] ?? null;
    const text = this.description;
    const d = this.described;
    if (d && (d.el !== el || !text)) {
      if (d.el.getAttribute('aria-description') === d.ours) {
        if (d.prev == null) d.el.removeAttribute('aria-description');
        else d.el.setAttribute('aria-description', d.prev);
      }
      this.described = null;
    }
    if (!el || !text) return;
    if (!this.described) this.described = { el, prev: el.getAttribute('aria-description'), ours: text };
    this.described.ours = text;
    el.setAttribute('aria-description', text);
  };

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener('pointerenter', this.show);
    this.addEventListener('pointerleave', this.leave);
    this.addEventListener('focusin', this.show);
    this.addEventListener('focusout', this.hide);
    this.addEventListener('pointerdown', this.hide);
    if (this.hasUpdated) this.describe();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.hide();
    const d = this.described;
    if (d && d.el.getAttribute('aria-description') === d.ours) {
      if (d.prev == null) d.el.removeAttribute('aria-description');
      else d.el.setAttribute('aria-description', d.prev);
    }
    this.described = null;
  }

  protected updated(changed: PropertyValues<this>) {
    if (changed.has('content') || changed.has('shortcut')) this.describe();
  }

  render() {
    return html`<slot @slotchange=${this.describe}></slot>
      <div class="tip" id=${this.tipId} role="tooltip" aria-hidden="true" popover="manual">${this.content}
        ${this.shortcut ? this.shortcut.split(' ').map((k) => html`<mx-kbd>${k}</mx-kbd>`) : nothing}</div>`;
  }
}
define('mx-tooltip', MxTooltip);

/* ───────────── mx-toast-region ───────────── */

export interface ToastView { id: number; message: string; tone: 'info' | 'success' | 'warning' | 'danger'; action?: { label: string } }
const TONE_ICON: Record<ToastView['tone'], string> = { info: 'info', success: 'check', warning: 'alert', danger: 'alert' };

/**
 * Where toasts appear (bottom, inline end; full width on phones), in the top layer, announced politely. The app keeps the
 * list (`toasts`) and removes entries on dismiss or after a timeout; `mx-toast-hold` says when to stop the clock, because the
 * pointer or the focus is on a toast. The newest four are shown.
 *
 * @tagname mx-toast-region
 * @fires mx-toast-action - A toast's action button; detail: the toast id.
 * @fires mx-toast-dismiss - A toast's × ; detail: the toast id.
 * @fires mx-toast-hold - The pointer or the focus is on the toasts (true) or has left (false); detail: the boolean.
 * @cssprop --mx-toast-offset - Extra distance from the bottom (above a bottom bar).
 */
export class MxToastRegion extends MxElement {
  static properties = { toasts: { attribute: false } };
  /** `{ id, message, tone: info | success | warning | danger, action?: { label } }[]`. */
  declare toasts: ToastView[];
  constructor() {
    super();
    this.toasts = [];
  }
  static styles = [base, css`
    :host { display: contents; }
    .list { position: fixed; inset: auto; inset-inline-end: var(--mx-space-4); bottom: calc(var(--mx-space-4) + var(--mx-toast-offset, 0px)); margin: 0; padding: 0; border: 0; background: none; color: inherit; overflow: visible; }
    .stack { display: flex; flex-direction: column; gap: var(--mx-space-2); }
    @media (max-width: 640px) { .list { inset-inline: var(--mx-space-3); bottom: calc(var(--mx-space-3) + var(--mx-toast-offset, 0px) + var(--mx-safe-bottom, 0px) + var(--mx-keyboard-inset, 0px)); } .toast { min-width: 0; max-width: none; } }
    .toast {
      display: flex; align-items: center; gap: var(--mx-space-3); min-width: 260px; max-width: 420px; padding: 10px var(--mx-space-3);
      background: var(--mx-surface-overlay); border-radius: var(--mx-radius-lg); box-shadow: var(--mx-shadow-popover);
      font-size: var(--mx-text-md); color: var(--mx-text); animation: in var(--mx-duration-slow) var(--mx-ease-out);
    }
    .tone { display: inline-flex; flex: none; color: var(--mx-accent-text); }
    .toast[data-tone='danger'] .tone { color: var(--mx-danger-text); }
    .toast[data-tone='success'] .tone { color: var(--mx-success-text); }
    .toast[data-tone='warning'] .tone { color: var(--mx-warning-text); }
    @media (forced-colors: active) { .toast { border: 1px solid; } }
    .msg { flex: 1; }
    button { cursor: pointer; color: var(--mx-accent-text); font-weight: var(--mx-weight-medium); font-size: var(--mx-text-sm); padding: 2px 4px; border-radius: var(--mx-radius-sm); }
    button:focus-visible { box-shadow: var(--mx-focus-ring); }
    .x { position: relative; color: var(--mx-text-muted); display: inline-grid; place-items: center; width: 24px; height: 24px; margin-inline-end: -6px; }
    .x:hover { color: var(--mx-text); }
    @media (pointer: coarse) { .x::after { content: ''; position: absolute; inset: -10px; } }
    @keyframes in { from { opacity: 0; transform: translateY(6px); } }
  `];
  private held = false;
  private cameFrom: HTMLElement | null = null;
  private hold(on: boolean) {
    if (on === this.held) return;
    this.held = on;
    this.emit('mx-toast-hold', on);
  }
  private get list(): HTMLElement | null { return this.renderRoot.querySelector('.list'); }

  protected updated(changed: Map<string, unknown>) {
    const l = this.list;
    if (!l?.showPopover || !changed.has('toasts')) return;
    const had = (changed.get('toasts') as ToastView[] | undefined)?.length ?? 0;
    const open = l.matches(':popover-open');
    /* a newer toast goes over a dialog opened since the last one */
    if (open && (!this.toasts.length || (dialogStack.length && this.toasts.length > had))) l.hidePopover();
    if (this.toasts.length && !l.matches(':popover-open')) l.showPopover();
    if (!this.toasts.length) this.hold(false);
  }

  /** Closed from the keyboard: the focus goes back to where it was before it came to the toasts. */
  private dismiss(id: number) {
    const back = this.list?.contains((this.renderRoot as ShadowRoot).activeElement) ? this.cameFrom : null;
    this.emit('mx-toast-dismiss', id);
    if (back?.isConnected) back.focus({ preventScroll: true });
    this.hold(false);
  }

  render() {
    return html`<div class="list" popover="manual" role="region" aria-label=${kitStrings.notifications}
      @pointerenter=${() => this.hold(true)} @pointerleave=${() => this.hold(false)}
      @focusin=${(e: FocusEvent) => { const from = e.relatedTarget as HTMLElement | null; if (from && !this.list?.contains(from)) this.cameFrom = from; this.hold(true); }}
      @focusout=${(e: FocusEvent) => { if (!this.list?.contains(e.relatedTarget as Node | null)) this.hold(false); }}
      ><div class="stack" role="status" aria-live="polite">${repeat(this.toasts.slice(-4), (t) => t.id, (t) => html`
      <div class="toast" data-tone=${t.tone}>
        <mx-icon class="tone" name=${TONE_ICON[t.tone] ?? 'info'}></mx-icon><span class="msg">${t.message}</span>
        ${t.action ? html`<button @click=${() => this.emit('mx-toast-action', t.id)}>${t.action.label}</button>` : nothing}
        <button class="x" aria-label=${kitStrings.dismiss} @click=${() => this.dismiss(t.id)}><mx-icon name="x" size="12"></mx-icon></button>
      </div>`)}</div></div>`;
  }
}
define('mx-toast-region', MxToastRegion);

declare global {
  interface HTMLElementTagNameMap {
    'mx-popover': MxPopover; 'mx-command-list': MxCommandList; 'mx-dialog': MxDialog; 'mx-drawer': MxDrawer; 'mx-tooltip': MxTooltip; 'mx-toast-region': MxToastRegion;
  }
}
