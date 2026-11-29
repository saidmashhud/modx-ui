import { css, html, nothing, type PropertyDeclarations, type PropertyValues } from 'lit';
import { base, define, kitStrings, MxElement, nextId, spinner } from './base.js';
import { FormControl, formDataOf } from './form-control.js';
import { isPhone, position, type CommandItem, type MxCommandList, type MxPopover } from './overlay.js';
import './overlay.js';
import './icons.js';

export interface ComboOption { value: string; label: string; hint?: string; icon?: string; keywords?: string; disabled?: boolean }

/**
 * The options that match `query`: every word of it starts a word of the label, keywords or hint (or appears in the
 * label), case-insensitive; options whose label starts with the query come first, otherwise the order is kept.
 */
export function matchOptions(options: readonly ComboOption[], query: string): ComboOption[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return [...options];
  const words = q.split(/\s+/);
  const hits: { o: ComboOption; rank: number; i: number }[] = [];
  options.forEach((o, i) => {
    const label = o.label.toLocaleLowerCase();
    const hay = `${label} ${o.keywords ?? ''} ${o.hint ?? ''}`.toLocaleLowerCase();
    const starts = hay.split(/[\s\-_/.,()]+/);
    if (!words.every((w) => label.includes(w) || starts.some((s) => s.startsWith(w)))) return;
    hits.push({ o, i, rank: label.startsWith(q) ? 0 : 1 });
  });
  return hits.sort((a, b) => a.rank - b.rank || a.i - b.i).map((h) => h.o);
}

/** The focused element, looking into shadow roots. */
function deepActive(): Element | null {
  let a = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return a;
}

const comboCss = css`
  :host { display: inline-block; min-width: 0; vertical-align: middle; }
  :host([block]) { display: block; }
  .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  label { font-size: var(--mx-text-sm); color: var(--mx-text-muted); font-weight: var(--mx-weight-medium); }
  .control {
    box-sizing: border-box; display: flex; align-items: center; flex-wrap: wrap; gap: var(--mx-space-1); min-height: var(--mx-control-md);
    padding-block: 2px; padding-inline: var(--mx-space-3) var(--mx-space-2); border: 1px solid var(--mx-border-strong);
    border-radius: var(--mx-radius-md); background: var(--mx-surface); color: var(--mx-text-muted); cursor: text;
    transition: border-color var(--mx-duration-fast) var(--mx-ease-out), box-shadow var(--mx-duration-fast) var(--mx-ease-out);
  }
  :host([size='sm']) .control { min-height: var(--mx-control-sm); padding-inline-start: var(--mx-space-2); }
  :host([size='lg']) .control { min-height: var(--mx-control-lg); }
  .control:hover { border-color: var(--mx-text-faint); }
  .control:focus-within, .control.open { border-color: var(--mx-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--mx-accent) 25%, transparent); }
  :host([disabled]) .control, .control.off { opacity: 0.5; pointer-events: none; }
  input {
    flex: 1 1 6ch; min-width: 4ch; height: calc(var(--mx-control-md) - 6px); border: 0; outline: 0; padding: 0; background: transparent;
    color: var(--mx-text); font: inherit; font-size: var(--mx-field-size); text-overflow: ellipsis;
  }
  :host([size='sm']) input { height: calc(var(--mx-control-sm) - 6px); font-size: var(--mx-text-sm); }
  input::placeholder { color: var(--mx-text-muted); }
  input:focus-visible { box-shadow: none; }
  input[readonly] { cursor: pointer; }
  .ic { flex: none; display: inline-flex; color: var(--mx-text-muted); }
  .x, .chev { all: unset; flex: none; display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: var(--mx-radius-sm);
    color: var(--mx-text-muted); cursor: pointer; }
  .x:hover, .chev:hover { color: var(--mx-text); background: var(--mx-surface-hover); }
  .x:focus-visible, .chev:focus-visible { box-shadow: var(--mx-focus-ring); }
  .spin { width: 12px; height: 12px; flex: none; color: var(--mx-text-muted); }

  /* the anchored list (popover="manual": the input keeps focus) */
  .pop {
    position: fixed; inset: auto; margin: 0; padding: 0; border: 0; min-width: 200px; max-width: min(420px, calc(100vw - 16px));
    background: var(--mx-surface-overlay); color: var(--mx-text); border-radius: var(--mx-radius-lg); box-shadow: var(--mx-shadow-popover);
    overflow: hidden; display: none; flex-direction: column;
  }
  .pop:popover-open { display: flex; }
  ul { list-style: none; margin: 0; padding: 4px; overflow-y: auto; max-height: var(--mx-list-max-height, 320px); overscroll-behavior: contain; }
  li[role='option'] {
    display: flex; align-items: center; gap: var(--mx-space-2); min-height: var(--mx-control-md); padding: 0 var(--mx-space-2);
    border-radius: var(--mx-radius-md); font-size: var(--mx-text-md); color: var(--mx-text-secondary); cursor: pointer; user-select: none;
  }
  li.active { background: var(--mx-surface-active); color: var(--mx-text); }
  li.active .hint { color: var(--mx-text-secondary); }
  li[aria-disabled='true'] { opacity: 0.4; cursor: default; }
  @media (pointer: coarse) { li[role='option'] { min-height: var(--mx-control-lg); } }
  .opt-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hint { color: var(--mx-text-muted); font-size: var(--mx-text-sm); }
  .tick { color: var(--mx-accent-text); display: inline-flex; }
  .check { flex: none; width: 14px; height: 14px; border-radius: 3px; border: 1px solid var(--mx-border-strong); display: inline-grid; place-items: center; color: var(--mx-on-accent); }
  .check.on { background: var(--mx-accent); border-color: var(--mx-accent); }
  .empty { display: flex; align-items: center; justify-content: center; gap: var(--mx-space-2); padding: var(--mx-space-4) var(--mx-space-3);
    color: var(--mx-text-muted); font-size: var(--mx-text-md); }
  .empty:empty { display: none; }
  .bar { display: flex; justify-content: space-between; gap: var(--mx-space-2); padding: 4px var(--mx-space-2); border-bottom: 1px solid var(--mx-border); }
  .link { all: unset; cursor: pointer; font-size: var(--mx-text-sm); color: var(--mx-accent-text); padding: 4px 6px; border-radius: var(--mx-radius-sm); }
  .link:hover { background: var(--mx-surface-hover); }
  .link:focus-visible { box-shadow: var(--mx-focus-ring); }
  /* aria-disabled, not disabled: a focused button that turns disabled drops focus (and would close the list) */
  .link[aria-disabled='true'] { color: var(--mx-text-muted); cursor: default; }
`;

/**
 * The shared half of mx-combobox and mx-multiselect: an editable field (`role="combobox"`) with a listbox popup
 * (WAI-ARIA APG "combobox with listbox popup", list autocomplete). Focus stays in the text box; ↓ / ↑ open the list and
 * move the active option (`aria-activedescendant`), Enter chooses it, Esc closes, Tab leaves. On phones the field is
 * read-only and opens a bottom sheet with a search box and the list (mx-command-list), as mx-select does.
 * Options are filtered locally (`matchOptions`); with `manual` they are shown as given — the app answers `mx-filter`
 * (debounced by `debounce` ms) by setting `options`, and `loading` while it waits.
 */
export abstract class MxComboField extends MxElement {
  static formAssociated = true;
  static properties: PropertyDeclarations = {
    options: { attribute: false },
    name: { type: String, reflect: true },
    label: { type: String },
    placeholder: { type: String },
    required: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    size: { type: String, reflect: true },
    manual: { type: Boolean },
    loading: { type: Boolean, reflect: true },
    debounce: { type: Number },
    emptyText: { type: String, attribute: 'empty-text' },
    open: { state: true },
    query: { state: true },
    editing: { state: true },
    active: { state: true },
    sheet: { state: true },
    formDisabled: { state: true },
  };
  /** `{ value, label, hint?, icon?, keywords?, disabled? }[]`. With `manual`, the current results. */
  declare options: ComboOption[];
  /** Name the value (or each value) is submitted under. */
  declare name: string;
  /** Visible label above the field (also its accessible name). */
  declare label: string;
  /** Shown in the empty field. */
  declare placeholder: string;
  /** Something must be chosen (form validity). */
  declare required: boolean;
  /** Cannot be used. */
  declare disabled: boolean;
  /** sm, md (default) or lg. */
  declare size: 'sm' | 'md' | 'lg';
  /** The app filters: `options` are shown as given, the query arrives on `mx-filter`. */
  declare manual: boolean;
  /** Results are on their way (a spinner in the field and the list). */
  declare loading: boolean;
  /** Milliseconds between the last keystroke and `mx-filter` (default 0: at once). */
  declare debounce: number;
  /** Shown when nothing matches (default `kitStrings.noResults`). */
  declare emptyText: string;
  declare open: boolean;
  declare query: string;
  declare editing: boolean;
  declare active: number;
  declare sheet: boolean;
  declare formDisabled: boolean;
  protected uid = nextId('cb');
  protected fc = new FormControl(this);
  /** Labels of options chosen earlier (async results come and go; a chosen value keeps its label). */
  protected known = new Map<string, ComboOption>();
  private filterTimer?: ReturnType<typeof setTimeout>;
  private ro?: ResizeObserver;

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.options = [];
    this.name = '';
    this.label = '';
    this.placeholder = '';
    this.required = false;
    this.disabled = false;
    this.size = 'md';
    this.manual = false;
    this.loading = false;
    this.debounce = 0;
    this.emptyText = '';
    this.open = false;
    this.query = '';
    this.editing = false;
    this.active = 0;
    this.sheet = false;
    this.formDisabled = false;
  }

  static styles = [base, spinner, comboCss];

  /** Several values (mx-multiselect). */
  protected abstract readonly multi: boolean;
  /** The chosen values. */
  protected abstract get chosen(): string[];
  /** The person chose `o` (toggle it in a multiselect). */
  protected abstract choose(o: ComboOption): void;

  /* ── form participation ── */
  /** The form the control belongs to (its `form` attribute or nearest <form>). */
  get form(): HTMLFormElement | null { return this.fc.form; }
  /** Validity state (`valueMissing` while required and empty). */
  get validity(): ValidityState | undefined { return this.fc.validity; }
  /** The message the browser would show (`kitStrings.valueMissing`). */
  get validationMessage(): string { return this.fc.validationMessage; }
  /** True when valid; fires `invalid` otherwise, like native fields. */
  checkValidity(): boolean { return this.fc.checkValidity(); }
  /** As checkValidity(), and shows the browser's message at the field. */
  reportValidity(): boolean { return this.fc.reportValidity(); }
  formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; }
  protected updated(changed: PropertyValues<this>) {
    const sel = this.chosen;
    this.fc.sync({
      value: this.multi ? formDataOf(this.name, sel) : sel[0] ?? '',
      missing: this.required && !sel.length, message: kitStrings.valueMissing, anchor: this.input,
    });
    if (changed.has('open') || changed.has('options') || changed.has('query') || changed.has('loading')) this.reposition();
  }
  protected get off(): boolean { return this.disabled || this.formDisabled; }

  protected get input(): HTMLInputElement | null { return this.renderRoot.querySelector('input'); }
  private get control(): HTMLElement | null { return this.renderRoot.querySelector('.control'); }
  private get pop(): HTMLElement | null { return this.renderRoot.querySelector('.pop'); }
  private get sheetPop(): MxPopover | null { return this.renderRoot.querySelector('mx-popover'); }
  private get sheetList(): MxCommandList | null { return this.renderRoot.querySelector('mx-command-list'); }

  /** The option with this value: current options first, then ones seen before. */
  protected optionOf(v: string): ComboOption | undefined {
    return this.options.find((o) => o.value === v) ?? this.known.get(v);
  }

  /** What the list shows: the options matching the query (or, with `manual`, the options as given). */
  get shown(): ComboOption[] {
    return this.manual ? this.options : matchOptions(this.options, this.editing ? this.query : '');
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (!changed.has('options')) return;
    for (const v of this.chosen) { const o = this.options.find((x) => x.value === v); if (o) this.known.set(v, o); }
    const list = this.shown;
    if (this.active >= list.length || list[this.active]?.disabled) this.active = this.firstEnabled(list, 0, 1);
  }

  /** Open the list. */
  show() {
    if (this.off || this.open) return;
    this.sheet = isPhone();
    this.open = true;
    const list = this.shown;
    const cur = this.chosen[0];
    const i = cur === undefined ? -1 : list.findIndex((o) => o.value === cur);
    this.active = i >= 0 ? i : this.firstEnabled(list, 0, 1);
    this.updateComplete.then(() => {
      if (!this.open) return;
      if (this.sheet) {
        const pop = this.sheetPop, ctl = this.control;
        if (pop && ctl) pop.show(ctl, 'bottom-start');
        requestAnimationFrame(() => this.sheetList?.focusInput());
        return;
      }
      const pop = this.pop;
      if (!pop) return;
      try { if (!pop.matches(':popover-open')) pop.showPopover(); } catch { /* no popover support */ }
      this.reposition();
      this.ro ??= new ResizeObserver(() => this.reposition());
      this.ro.observe(pop);
      this.scrollActive();
    });
  }

  /** Close the list (the text returns to the chosen label). */
  hide() {
    if (!this.open) return;
    if (this.sheet) { this.sheetPop?.hide(); return; }
    this.closed();
  }

  private closed() {
    this.ro?.disconnect();
    const pop = this.pop;
    try { if (pop?.matches(':popover-open')) pop.hidePopover(); } catch { /* no popover support */ }
    this.open = false;
    this.editing = false;
    if (this.query) { this.query = ''; this.filter(); }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.ro?.disconnect();
    clearTimeout(this.filterTimer);
  }

  /** Place the anchored list under the field again. */
  reposition() {
    const pop = this.pop, ctl = this.control;
    if (!this.open || this.sheet || !pop || !ctl || !pop.matches(':popover-open')) return;
    pop.style.minWidth = `${Math.round(ctl.getBoundingClientRect().width)}px`;
    position(pop, ctl, 'bottom-start');
  }

  /** Tell the app the query changed (after `debounce` ms). */
  private filter() {
    clearTimeout(this.filterTimer);
    const q = this.query;
    const fire = () => this.emit('mx-filter', q);
    if (this.debounce > 0) this.filterTimer = setTimeout(fire, this.debounce);
    else fire();
  }

  private firstEnabled(list: ComboOption[], from: number, d: 1 | -1): number {
    for (let k = 0, i = from; k < list.length; k++, i = (i + d + list.length) % list.length) if (!list[i]?.disabled) return i;
    return -1;
  }

  private move(d: 1 | -1) {
    const list = this.shown;
    if (!list.length) return;
    const from = this.active < 0 ? (d > 0 ? 0 : list.length - 1) : (this.active + d + list.length) % list.length;
    this.active = this.firstEnabled(list, from, d);
    this.scrollActive();
  }

  private scrollActive() {
    this.updateComplete.then(() => this.renderRoot.querySelector('li.active')?.scrollIntoView({ block: 'nearest' }));
  }

  protected setQuery(q: string) {
    this.query = q;
    this.editing = true;
    this.active = this.manual ? 0 : this.firstEnabled(this.shown, 0, 1);
    this.filter();
  }

  protected onKey(e: KeyboardEvent) {
    if (this.sheet || (this.input?.readOnly && !this.open)) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.show(); }
      return;
    }
    switch (e.key) {
      case 'ArrowDown': case 'ArrowUp':
        e.preventDefault();
        if (!this.open) { this.show(); return; }
        if (e.altKey) return;
        this.move(e.key === 'ArrowDown' ? 1 : -1);
        return;
      case 'Enter': {
        if (!this.open) return;
        e.preventDefault();
        const o = this.shown[this.active];
        if (o && !o.disabled) this.choose(o);
        return;
      }
      case 'Escape':
        if (!this.open) return;
        e.preventDefault();
        e.stopPropagation();
        this.hide();
        return;
      case 'Tab':
        if (this.open) this.hide();
        return;
      default:
    }
  }

  /** Focus left the field and its list: close. */
  private onFocusOut() {
    if (this.sheet) return;
    requestAnimationFrame(() => {
      const a = deepActive();
      if (a && (this.contains(a) || this.renderRoot.contains(a))) return;
      this.hide();
    });
  }

  /** The person picked from the list: keep its label, report it. */
  protected remember(o: ComboOption) { this.known.set(o.value, o); }

  protected abstract fieldContent(): unknown;
  /** Above the list (mx-multiselect: select all / clear). */
  protected listHeader(): unknown { return nothing; }

  private optionsTemplate(list: ComboOption[]) {
    const sel = this.chosen;
    return list.map((o, i) => {
      const on = sel.includes(o.value);
      return html`<li id="${this.uid}-o${i}" role="option" class=${i === this.active ? 'active' : ''}
        aria-selected=${i === this.active ? 'true' : 'false'} aria-checked=${this.multi ? (on ? 'true' : 'false') : on ? 'true' : nothing}
        aria-disabled=${o.disabled ? 'true' : 'false'}
        @mousemove=${() => { if (this.active !== i) this.active = i; }} @click=${() => { if (!o.disabled) this.choose(o); }}>
        ${this.multi ? html`<span class="check ${on ? 'on' : ''}">${on ? html`<mx-icon name="check" size="10"></mx-icon>` : nothing}</span>` : nothing}
        ${o.icon ? html`<span class="ic"><mx-icon name=${o.icon} size="14"></mx-icon></span>` : nothing}
        <span class="opt-label">${o.label}</span>${o.hint ? html`<span class="hint">${o.hint}</span>` : nothing}
        ${!this.multi && on ? html`<span class="tick"><mx-icon name="check" size="14"></mx-icon></span>` : nothing}
      </li>`;
    });
  }

  private emptyMessage(list: ComboOption[]): string {
    if (this.loading) return kitStrings.loading;
    return list.length ? '' : this.emptyText || kitStrings.noResults;
  }

  /** The combobox ARIA on the text box. */
  protected comboAttrs() {
    const list = this.shown;
    const live = this.open && !this.sheet;
    return {
      expanded: this.open ? 'true' : 'false',
      controls: live ? `${this.uid}-list` : this.open ? `${this.uid}-sheet` : undefined,
      activedescendant: live && list[this.active] ? `${this.uid}-o${this.active}` : undefined,
    };
  }

  render() {
    const list = this.shown;
    const items: CommandItem[] = list.map((o) => ({ value: o.value, label: o.label, hint: o.hint, icon: o.icon, disabled: o.disabled }));
    return html`<div class="field" @focusout=${this.onFocusOut}>
      ${this.label ? html`<label id="${this.uid}-l" for="${this.uid}-in">${this.label}</label>` : nothing}
      <div class="control ${this.open ? 'open' : ''} ${this.off ? 'off' : ''}" part="control"
        @click=${(e: Event) => { if ((e.target as Element).closest('button')) return; this.input?.focus(); this.show(); }}>
        ${this.fieldContent()}
        ${this.loading ? html`<span class="spinner spin" aria-hidden="true"></span>` : nothing}
        <button class="chev" type="button" tabindex="-1" aria-hidden="true" @mousedown=${(e: Event) => e.preventDefault()}
          @click=${() => { if (this.open) this.hide(); else { this.input?.focus(); this.show(); } }}><mx-icon name="chevron-down" size="14"></mx-icon></button>
      </div>
      ${this.sheet ? html`<mx-popover @mx-open=${(e: Event) => e.stopPropagation()}
        @mx-close=${(e: Event) => { e.stopPropagation(); this.closed(); this.sheet = false; this.input?.focus(); }}>
        ${this.open ? html`${this.listHeader()}<mx-command-list id="${this.uid}-sheet" nofilter .items=${items} .selected=${this.chosen} ?multiple=${this.multi}
          .query=${this.query} aria-label=${this.label || this.placeholder || nothing} empty-text=${this.loading ? kitStrings.loading : this.emptyText || kitStrings.noResults}
          @mx-query=${(e: CustomEvent<string>) => { e.stopPropagation(); this.setQuery(e.detail); }}
          @mx-select=${(e: CustomEvent<{ value: string }>) => { e.stopPropagation(); const o = list.find((x) => x.value === e.detail.value); if (o) this.choose(o); }}
          @mx-dismiss=${(e: Event) => { e.stopPropagation(); this.hide(); }}></mx-command-list>` : nothing}
      </mx-popover>` : html`<div class="pop" popover="manual" part="listbox" @mousedown=${(e: Event) => { if (!(e.target as Element).closest('button')) e.preventDefault(); }}
        @keydown=${(e: KeyboardEvent) => { if (e.key === 'Escape' && this.open) { e.preventDefault(); e.stopPropagation(); this.hide(); this.input?.focus(); } }}>
        ${this.open ? html`${this.listHeader()}
          <ul id="${this.uid}-list" role="listbox" aria-labelledby=${this.label ? `${this.uid}-l` : nothing} aria-label=${this.label ? nothing : this.placeholder || nothing}
            aria-multiselectable=${this.multi ? 'true' : 'false'} aria-busy=${this.loading ? 'true' : 'false'}>${this.optionsTemplate(list)}</ul>
          <div class="empty" role="status">${this.emptyMessage(list)}</div>` : nothing}
      </div>`}
    </div>`;
  }
}

/* ───────────── mx-combobox ───────────── */

/**
 * Searchable single select: type in the field to filter the options, ↓ / ↑ and Enter to choose (WAI-ARIA APG combobox
 * with a listbox popup; focus stays in the text box). Esc closes and puts the chosen label back; leaving the field does
 * the same — the value is always one of the options (or empty). Bottom sheet with a search box on phones.
 * Async: set `manual`, answer `mx-filter` (detail: the query; `debounce` ms after the last keystroke) by setting
 * `options` to the results, `loading` while they come. A chosen value keeps its label when the results change.
 * Form-associated: submits `value` under `name`, `required` blocks submission while empty, reset returns to the
 * `value` attribute, a disabled <fieldset> disables it.
 *
 * @tagname mx-combobox
 * @fires mx-change - An option was chosen (or the field cleared); detail: the value ('' when cleared).
 * @fires mx-filter - The query changed (debounced by `debounce`); detail: the query. Filter `options` with it in `manual` mode.
 * @csspart control - The bordered field.
 * @csspart listbox - The anchored list (desktop).
 */
export class MxCombobox extends MxComboField {
  static properties = { value: { type: String }, clearable: { type: Boolean } };
  /** The chosen option's value ('' for none). */
  declare value: string;
  /** Show × to clear the value (not while `required`). */
  declare clearable: boolean;
  protected readonly multi = false;

  constructor() {
    super();
    this.value = '';
    this.clearable = false;
  }

  protected get chosen(): string[] { return this.value ? [this.value] : []; }
  formResetCallback() { this.value = this.getAttribute('value') ?? ''; }
  formStateRestoreCallback(state: unknown) { if (typeof state === 'string') this.value = state; }

  /** The chosen option (also when it is no longer among `options`). */
  get selectedOption(): ComboOption | undefined { return this.value ? this.optionOf(this.value) : undefined; }

  protected choose(o: ComboOption) {
    this.remember(o);
    const changed = o.value !== this.value;
    this.value = o.value;
    this.hide();
    if (changed) this.emit('mx-change', this.value);
  }

  /** Empty the field. */
  clear() {
    if (!this.value) return;
    this.value = '';
    this.emit('mx-change', '');
    this.input?.focus();
  }

  protected fieldContent() {
    const a = this.comboAttrs();
    const text = this.editing ? this.query : this.selectedOption?.label ?? this.value;
    const icon = !this.editing ? this.selectedOption?.icon : undefined;
    const ro = this.sheet || isPhone();
    return html`${icon ? html`<span class="ic"><mx-icon name=${icon} size="14"></mx-icon></span>` : nothing}
      <input id="${this.uid}-in" role="combobox" .value=${text} placeholder=${this.placeholder || (ro ? kitStrings.select : kitStrings.search)}
        autocomplete="off" spellcheck="false" ?readonly=${ro} ?disabled=${this.off}
        aria-autocomplete="list" aria-haspopup="listbox" aria-expanded=${a.expanded} aria-controls=${a.controls ?? nothing}
        aria-activedescendant=${a.activedescendant ?? nothing} aria-required=${this.required ? 'true' : nothing}
        aria-label=${this.label ? nothing : this.placeholder || kitStrings.search}
        @input=${(e: Event) => this.onInputEvent(e)} @keydown=${(e: KeyboardEvent) => this.onKey(e)} />
      ${this.clearable && this.value && !this.required ? html`<button class="x" type="button" aria-label=${kitStrings.clear}
        @click=${() => this.clear()}><mx-icon name="x" size="12"></mx-icon></button>` : nothing}`;
  }

  private onInputEvent(e: Event) {
    const v = (e.target as HTMLInputElement).value;
    this.setQuery(v);
    if (!this.open) this.show();
  }
}
define('mx-combobox', MxCombobox);

/* ───────────── mx-multiselect ───────────── */

/**
 * Pick several options: chips for the chosen ones inside the field (each with its own remove button; Backspace in the
 * empty text box removes the last), a text box to search, and a list with checkboxes that stays open while you pick
 * (WAI-ARIA APG combobox with a multi-select listbox). "Select all" chooses every option shown — the matching ones
 * while searching — and "Clear" empties the choice. Bottom sheet with a search box on phones. Async like mx-combobox
 * (`manual`, `mx-filter`, `loading`).
 * Form-associated: submits each of `values` under `name`, `required` blocks submission while none is chosen, reset
 * empties it, a disabled <fieldset> disables it.
 *
 * @tagname mx-multiselect
 * @fires mx-change - The choice changed; detail: the array of values.
 * @fires mx-filter - The query changed (debounced by `debounce`); detail: the query.
 * @csspart control - The bordered field with the chips.
 * @csspart chip - One chosen option.
 * @csspart listbox - The anchored list (desktop).
 */
export class MxMultiselect extends MxComboField {
  static properties = { values: { attribute: false }, noSelectAll: { type: Boolean, attribute: 'no-select-all' } };
  /** The chosen values, in the order they were chosen. */
  declare values: string[];
  /** Hide the "Select all" / "Clear" bar. */
  declare noSelectAll: boolean;
  protected readonly multi = true;

  constructor() {
    super();
    this.values = [];
    this.noSelectAll = false;
  }

  protected get chosen(): string[] { return this.values ?? []; }
  formResetCallback() { this.values = []; }
  formStateRestoreCallback(state: unknown) {
    if (typeof FormData !== 'undefined' && state instanceof FormData) this.values = state.getAll(this.name).filter((v): v is string => typeof v === 'string');
  }

  private set(values: string[]) {
    this.values = values;
    this.emit('mx-change', this.values);
  }

  protected choose(o: ComboOption) {
    this.remember(o);
    const has = this.chosen.includes(o.value);
    this.set(has ? this.chosen.filter((v) => v !== o.value) : [...this.chosen, o.value]);
  }

  /** Choose every option shown (the matching ones while searching), keeping the ones chosen before. */
  selectAll() {
    const add = this.shown.filter((o) => !o.disabled && !this.chosen.includes(o.value));
    if (!add.length) return;
    for (const o of add) this.remember(o);
    this.set([...this.chosen, ...add.map((o) => o.value)]);
  }

  /** Remove every chosen value. */
  clear() {
    if (!this.chosen.length) return;
    this.set([]);
  }

  private removeValue(v: string) {
    this.set(this.chosen.filter((x) => x !== v));
    this.input?.focus();
  }

  protected onKey(e: KeyboardEvent) {
    if (e.key === 'Backspace' && !this.input?.readOnly && !this.query && this.chosen.length) {
      e.preventDefault();
      this.set(this.chosen.slice(0, -1));
      return;
    }
    super.onKey(e);
  }

  protected listHeader() {
    if (this.noSelectAll) return nothing;
    const selectable = this.shown.some((o) => !o.disabled && !this.chosen.includes(o.value));
    return html`<div class="bar">
      <button class="link" type="button" aria-disabled=${selectable ? 'false' : 'true'} @click=${() => this.selectAll()}>${kitStrings.selectAll}</button>
      <button class="link" type="button" aria-disabled=${this.chosen.length ? 'false' : 'true'} @click=${() => this.clear()}>${kitStrings.clear}</button>
    </div>`;
  }

  protected fieldContent() {
    const a = this.comboAttrs();
    const ro = this.sheet || isPhone();
    return html`${this.chosen.map((v) => {
        const label = this.optionOf(v)?.label ?? v;
        return html`<span class="chip" part="chip">${label}<button type="button" class="chip-x" aria-label="${kitStrings.remove} ${label}"
          @click=${() => this.removeValue(v)}><mx-icon name="x" size="10"></mx-icon></button></span>`;
      })}
      <input id="${this.uid}-in" role="combobox" .value=${this.editing ? this.query : ''}
        placeholder=${this.chosen.length ? '' : this.placeholder || (ro ? kitStrings.select : kitStrings.search)}
        autocomplete="off" spellcheck="false" ?readonly=${ro} ?disabled=${this.off}
        aria-autocomplete="list" aria-haspopup="listbox" aria-expanded=${a.expanded} aria-controls=${a.controls ?? nothing}
        aria-activedescendant=${a.activedescendant ?? nothing} aria-required=${this.required ? 'true' : nothing}
        aria-label=${this.label ? nothing : this.placeholder || kitStrings.search}
        @input=${(e: Event) => { this.setQuery((e.target as HTMLInputElement).value); if (!this.open) this.show(); }}
        @keydown=${(e: KeyboardEvent) => this.onKey(e)} />`;
  }

  static styles = [...MxComboField.styles, css`
    .control { padding-inline-start: var(--mx-space-1); }
    .control input { padding-inline-start: var(--mx-space-2); }
    .chip { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; height: var(--mx-control-xs); padding-inline: 8px 4px; box-sizing: border-box;
      border: 1px solid var(--mx-border-strong); border-radius: var(--mx-radius-full); background: var(--mx-surface-active);
      color: var(--mx-text-secondary); font-size: var(--mx-text-sm); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    :host([size='sm']) .chip { height: 20px; }
    .chip-x { all: unset; display: inline-grid; place-items: center; width: 16px; height: 16px; border-radius: 50%; color: var(--mx-text-muted); cursor: pointer; flex: none; }
    .chip-x:hover { color: var(--mx-text); background: var(--mx-surface-hover); }
    .chip-x:focus-visible { box-shadow: var(--mx-focus-ring); }
  `];
}
define('mx-multiselect', MxMultiselect);

declare global {
  interface HTMLElementTagNameMap { 'mx-combobox': MxCombobox; 'mx-multiselect': MxMultiselect }
}
