import { css, html, nothing, type PropertyValues } from 'lit';
import { base, define, directionOf, inlineStep, MxElement, nextId } from './base.js';
import './icons.js';

/* ───────────── mx-tabs / mx-tab / mx-tab-panel ───────────── */

/**
 * One tab of an `mx-tabs` (`role="tab"` on the element itself). `panel` names the `mx-tab-panel` it shows (by its
 * `name`); without it, tabs and panels pair up in order.
 *
 * @tagname mx-tab
 * @slot - The tab's label (text, an icon, an mx-badge).
 */
export class MxTab extends MxElement {
  static properties = {
    panel: { type: String, reflect: true },
    disabled: { type: Boolean, reflect: true },
    selected: { type: Boolean, reflect: true },
  };
  /** The `name` of the panel this tab shows. */
  declare panel: string;
  /** Cannot be selected; skipped by the arrow keys. */
  declare disabled: boolean;
  /** The current tab (set by mx-tabs). */
  declare selected: boolean;

  constructor() {
    super();
    this.panel = '';
    this.disabled = false;
    this.selected = false;
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute('role', 'tab');
    if (!this.id) this.id = nextId('tab');
    if (this.parentElement?.localName === 'mx-tabs' && !this.slot) this.slot = 'tab';
  }

  protected updated() {
    this.setAttribute('aria-selected', this.selected ? 'true' : 'false');
    this.tabIndex = this.selected && !this.disabled ? 0 : -1;
    if (this.disabled) this.setAttribute('aria-disabled', 'true');
    else this.removeAttribute('aria-disabled');
  }

  static styles = [base, css`
    :host { display: inline-flex; align-items: center; gap: 6px; flex: none; height: var(--mx-control-md); padding: 0 var(--mx-space-3);
      position: relative; color: var(--mx-text-muted); font-size: var(--mx-text-md); font-weight: var(--mx-weight-medium); white-space: nowrap;
      cursor: pointer; user-select: none; border-radius: var(--mx-radius-md) var(--mx-radius-md) 0 0; -webkit-tap-highlight-color: transparent;
      transition: color var(--mx-duration-color) var(--mx-ease-out); }
    :host(:hover) { color: var(--mx-text); }
    :host([selected]) { color: var(--mx-text); }
    .ind { position: absolute; inset-inline: var(--mx-space-2); bottom: 0; height: 2px; border-radius: 2px; background: transparent; }
    :host([selected]) .ind { background: var(--mx-accent); }
    :host([data-vertical]) .ind { inset-inline: auto -1px; inset-block: var(--mx-space-1); bottom: auto; width: 2px; height: auto; }
    :host(:focus-visible) { outline: 2px solid transparent; outline-offset: 2px; box-shadow: var(--mx-focus-ring); }
    :host([disabled]) { opacity: 0.45; cursor: default; }
    @media (pointer: coarse) { :host { height: 44px; } }
  `];

  render() { return html`<slot></slot><span class="ind" aria-hidden="true"></span>`; }
}
define('mx-tab', MxTab);

/**
 * A panel of an `mx-tabs` (`role="tabpanel"`, labelled by its tab, reachable with Tab). Hidden while its tab is not
 * selected.
 *
 * @tagname mx-tab-panel
 * @slot - The panel's content.
 */
export class MxTabPanel extends MxElement {
  static properties = { name: { type: String, reflect: true } };
  /** Matches a tab's `panel`. */
  declare name: string;

  constructor() {
    super();
    this.name = '';
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute('role', 'tabpanel');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    if (!this.id) this.id = nextId('tabpanel');
  }

  static styles = [base, css`
    :host { display: block; padding-block: var(--mx-space-4); border-radius: var(--mx-radius-md); }
    :host([hidden]) { display: none; }
    :host(:focus-visible) { outline: 2px solid transparent; outline-offset: 2px; box-shadow: var(--mx-focus-ring); }
  `];

  render() { return html`<slot></slot>`; }
}
define('mx-tab-panel', MxTabPanel);

/**
 * Tabs (WAI-ARIA APG): `mx-tab` children form the tab list, `mx-tab-panel` children the panels. One Tab stop in the
 * list — the selected tab; ← / → (mirrored in RTL; ↑ / ↓ with `orientation="vertical"`), Home and End move between
 * tabs, skipping disabled ones. `activation="auto"` (default) selects the tab focus lands on; `manual` waits for
 * Enter or Space. The panel follows; Tab moves from the list into it. On narrow screens the list scrolls sideways and
 * keeps the selected tab in view.
 *
 * @tagname mx-tabs
 * @fires mx-change - The person selected a tab; detail: its key (the tab's `panel`, or its index as a string).
 * @slot tab - The `mx-tab` elements (assigned automatically).
 * @slot - The `mx-tab-panel` elements.
 * @csspart tablist - The row (or column) of tabs.
 */
export class MxTabs extends MxElement {
  static properties = {
    value: { type: String, reflect: true },
    activation: { type: String },
    label: { type: String },
    orientation: { type: String, reflect: true },
  };
  /** Key of the selected tab: its `panel`, or its index ("0", "1"…) for tabs without one. Default: the first tab. */
  declare value: string;
  /** auto (default): arrows select; manual: arrows move focus, Enter / Space select. */
  declare activation: 'auto' | 'manual';
  /** Accessible name of the tab list. */
  declare label: string;
  /** horizontal (default) or vertical (tabs in a column, ↑ / ↓). */
  declare orientation: 'horizontal' | 'vertical';

  constructor() {
    super();
    this.value = '';
    this.activation = 'auto';
    this.label = '';
    this.orientation = 'horizontal';
  }

  /** The tabs, in order. */
  get tabs(): MxTab[] { return [...this.children].filter((c): c is MxTab => c.localName === 'mx-tab'); }
  /** The panels, in order. */
  get panels(): MxTabPanel[] { return [...this.children].filter((c): c is MxTabPanel => c.localName === 'mx-tab-panel'); }
  private keyOf(t: MxTab, i: number): string { return t.panel || t.getAttribute('panel') || String(i); }

  /** The selected key (`value`, or the first enabled tab's). */
  get selectedKey(): string {
    const tabs = this.tabs;
    if (tabs.some((t, i) => this.keyOf(t, i) === this.value && !t.disabled)) return this.value;
    const i = tabs.findIndex((t) => !t.disabled);
    return i < 0 ? '' : this.keyOf(tabs[i]!, i);
  }

  private sync() {
    const tabs = this.tabs, panels = this.panels;
    const key = this.selectedKey;
    tabs.forEach((t, i) => {
      if (!t.slot) t.slot = 'tab';
      t.toggleAttribute('data-vertical', this.orientation === 'vertical');
      const k = this.keyOf(t, i);
      const p = panels.find((x) => x.name === k || x.getAttribute('name') === k) ?? (t.panel ? undefined : panels[i]);
      t.selected = k === key;
      if (p) {
        if (!p.id) p.id = nextId('tabpanel');
        if (!t.id) t.id = nextId('tab');
        t.setAttribute('aria-controls', p.id);
        p.setAttribute('aria-labelledby', t.id);
        p.hidden = k !== key;
      }
    });
  }

  protected updated() { this.sync(); }

  private select(t: MxTab, user: boolean) {
    const i = this.tabs.indexOf(t);
    if (i < 0 || t.disabled) return;
    const k = this.keyOf(t, i);
    const changed = k !== this.selectedKey;
    this.value = k;
    this.sync();
    t.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    if (changed && user) this.emit('mx-change', k);
  }

  private tabOf(e: Event): MxTab | undefined {
    return e.composedPath().find((n): n is MxTab => n instanceof MxTab && n.parentElement === this);
  }

  private onKey(e: KeyboardEvent) {
    const t = this.tabOf(e);
    if (!t) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.select(t, true); return; }
    const enabled = this.tabs.filter((x) => !x.disabled);
    const i = enabled.indexOf(t);
    let to = -1;
    if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = enabled.length - 1;
    else {
      const d = this.orientation === 'vertical'
        ? (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0)
        : inlineStep(e.key, directionOf(this));
      if (!d) return;
      to = (i + d + enabled.length) % enabled.length;
    }
    e.preventDefault();
    const next = enabled[to];
    if (!next) return;
    next.focus();
    next.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    if (this.activation !== 'manual') this.select(next, true);
  }

  static styles = [base, css`
    :host { display: block; }
    .list { display: flex; gap: 2px; border-bottom: 1px solid var(--mx-border); overflow-x: auto; scrollbar-width: none; overscroll-behavior-x: contain; }
    .list::-webkit-scrollbar { display: none; }
    :host([orientation='vertical']) { display: grid; grid-template-columns: auto 1fr; gap: var(--mx-space-4); }
    :host([orientation='vertical']) .list { flex-direction: column; border-bottom: 0; border-inline-end: 1px solid var(--mx-border); overflow: visible; }
    :host([orientation='vertical']) ::slotted(mx-tab) { border-radius: var(--mx-radius-md) 0 0 var(--mx-radius-md); }
    :host([orientation='vertical']) .panels ::slotted(mx-tab-panel) { padding-block: 0; }
  `];

  render() {
    return html`<div class="list" part="tablist" role="tablist" aria-label=${this.label || nothing}
        aria-orientation=${this.orientation === 'vertical' ? 'vertical' : nothing}
        @keydown=${this.onKey} @click=${(e: Event) => { const t = this.tabOf(e); if (t) { t.focus(); this.select(t, true); } }}>
        <slot name="tab" @slotchange=${() => this.sync()}></slot></div>
      <div class="panels"><slot @slotchange=${() => this.sync()}></slot></div>`;
  }
}
define('mx-tabs', MxTabs);

/* ───────────── mx-accordion / mx-accordion-item ───────────── */

/**
 * One section of an accordion: a heading with a button (`aria-expanded`, `aria-controls`) and a region it opens.
 * Works alone too (a disclosure).
 *
 * @tagname mx-accordion-item
 * @fires mx-toggle - Opened or closed by the person; detail: `{ open }`.
 * @slot - The content.
 * @slot heading - Rich heading content (instead of `heading`).
 * @csspart header - The heading's button.
 * @csspart content - The region.
 */
export class MxAccordionItem extends MxElement {
  static properties = {
    heading: { type: String },
    open: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    level: { type: Number },
  };
  /** The heading text. */
  declare heading: string;
  /** Expanded. */
  declare open: boolean;
  /** Cannot be toggled. */
  declare disabled: boolean;
  /** Heading level for assistive tech (`aria-level`, default 3). */
  declare level: number;
  private uid = nextId('acc');

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.heading = '';
    this.open = false;
    this.disabled = false;
    this.level = 3;
  }

  /** Open or close (as a click would; `force` sets it). */
  toggle(force?: boolean) {
    if (this.disabled) return;
    const next = force ?? !this.open;
    if (next === this.open) return;
    this.open = next;
    this.emit('mx-toggle', { open: this.open });
  }

  /** Focus the heading's button. */
  focus(opts?: FocusOptions) { this.renderRoot.querySelector<HTMLElement>('.h')?.focus(opts); }

  static styles = [base, css`
    :host { display: block; border-bottom: 1px solid var(--mx-border); }
    .hd { margin: 0; }
    .h { box-sizing: border-box; display: flex; align-items: center; gap: var(--mx-space-2); width: 100%; min-height: var(--mx-control-lg);
      padding: var(--mx-space-2) var(--mx-space-1); font-size: var(--mx-text-base); font-weight: var(--mx-weight-medium); color: var(--mx-text);
      cursor: pointer; border-radius: var(--mx-radius-md); text-align: start; -webkit-tap-highlight-color: transparent; }
    .h:hover { background: var(--mx-surface-hover); }
    .h:focus-visible { box-shadow: var(--mx-focus-ring); }
    .h[aria-disabled='true'] { opacity: 0.5; cursor: default; }
    .t { flex: 1; min-width: 0; }
    .chev { flex: none; display: inline-flex; color: var(--mx-text-muted); transition: transform var(--mx-duration-base) var(--mx-ease-out); }
    :host([open]) .chev { transform: rotate(180deg); }
    @media (pointer: coarse) { .h { min-height: 48px; } }
    /* height animates through grid rows; closed content is inert (out of the tab order and the accessibility tree) */
    .panel { display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--mx-duration-slow) var(--mx-ease-out); }
    :host([open]) .panel { grid-template-rows: 1fr; }
    .inner { overflow: hidden; min-height: 0; }
    .pad { padding: 0 var(--mx-space-1) var(--mx-space-4); color: var(--mx-text-secondary); font-size: var(--mx-text-md); line-height: var(--mx-leading-normal); }
  `];

  render() {
    return html`<div class="hd" role="heading" aria-level=${this.level || 3}>
        <button class="h" part="header" type="button" id="${this.uid}-h" aria-expanded=${this.open ? 'true' : 'false'} aria-controls="${this.uid}-p"
          aria-disabled=${this.disabled ? 'true' : 'false'} @click=${() => this.toggle()}>
          <span class="t"><slot name="heading">${this.heading}</slot></span>
          <span class="chev"><mx-icon name="chevron-down" size="14"></mx-icon></span>
        </button>
      </div>
      <div class="panel" part="content" id="${this.uid}-p" role="region" aria-labelledby="${this.uid}-h" ?inert=${!this.open}>
        <div class="inner"><div class="pad"><slot></slot></div></div>
      </div>`;
  }
}
define('mx-accordion-item', MxAccordionItem);

/**
 * A stack of `mx-accordion-item` sections (WAI-ARIA APG accordion). One open at a time by default — opening one closes
 * the others; `multiple` lets several stay open. ↓ / ↑ move between the headings, Home / End to the first / last;
 * Enter or Space toggles.
 *
 * @tagname mx-accordion
 * @fires mx-change - The set of open items changed by the person; detail: the indices of the open items.
 * @slot - The `mx-accordion-item` elements.
 */
export class MxAccordion extends MxElement {
  static properties = { multiple: { type: Boolean, reflect: true } };
  /** Several sections may be open at once. */
  declare multiple: boolean;

  constructor() {
    super();
    this.multiple = false;
  }

  /** The items, in order. */
  get items(): MxAccordionItem[] { return [...this.children].filter((c): c is MxAccordionItem => c.localName === 'mx-accordion-item'); }

  protected updated(changed: PropertyValues<this>) {
    /* switching to single: keep only the first open item */
    if (changed.has('multiple') && !this.multiple) {
      let seen = false;
      for (const it of this.items) { if (it.open && seen) it.open = false; seen ||= it.open; }
    }
  }

  private onToggle(e: CustomEvent<{ open: boolean }>) {
    const item = e.target as MxAccordionItem;
    if (item.parentElement !== this) return;
    if (e.detail.open && !this.multiple) for (const it of this.items) if (it !== item && it.open) it.open = false;
    this.emit('mx-change', this.items.flatMap((it, i) => (it.open ? [i] : [])));
  }

  private onKey(e: KeyboardEvent) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const item = e.composedPath().find((n): n is MxAccordionItem => n instanceof MxAccordionItem && n.parentElement === this);
    /* only from a heading button (not from inside the content) */
    const fromHeader = e.composedPath().some((n) => n instanceof HTMLElement && n.classList.contains('h'));
    if (!item || !fromHeader) return;
    const list = this.items.filter((it) => !it.disabled);
    const i = list.indexOf(item);
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
    e.preventDefault();
    list[to]?.focus();
  }

  static styles = [base, css`:host { display: block; border-top: 1px solid var(--mx-border); }`];

  render() {
    return html`<div @mx-toggle=${this.onToggle} @keydown=${this.onKey}><slot></slot></div>`;
  }
}
define('mx-accordion', MxAccordion);

declare global {
  interface HTMLElementTagNameMap {
    'mx-tabs': MxTabs; 'mx-tab': MxTab; 'mx-tab-panel': MxTabPanel; 'mx-accordion': MxAccordion; 'mx-accordion-item': MxAccordionItem;
  }
}
