import { css, html, nothing, type PropertyDeclarations, type PropertyValues } from 'lit';
import { base, define, directionOf, inlineStep, kitFormat, kitStrings, mayReturnFocus, MxElement, validationAnchor, nextId } from './base.js';
import { FormControl, formDataOf } from './form-control.js';
import type { CommandItem, MxCommandList, MxPopover } from './overlay.js';
import './overlay.js';
import { fieldCss, FieldNote, requiredMark } from './field.js';
import './icons.js';

/* Shared field look (label above, bordered control at the token height). */
const triggerCss = css`
  :host { display: inline-block; min-width: 0; vertical-align: middle; }
  :host([block]) { display: block; }
  .trigger {
    box-sizing: border-box; position: relative; display: flex; align-items: center; gap: var(--mx-space-2); width: 100%; min-width: 0;
    height: var(--mx-control-md); padding-block: 0; padding-inline: var(--mx-space-3) var(--mx-space-2);
    color: var(--mx-text); font-size: var(--mx-field-size); cursor: pointer;
  }
  :host([size='sm']) .trigger { height: var(--mx-control-sm); font-size: var(--mx-text-sm); padding-inline-start: var(--mx-space-2); }
  :host([size='lg']) .trigger { height: var(--mx-control-lg); }
  :host([disabled]) .trigger, .trigger:disabled { opacity: 0.5; cursor: default; pointer-events: none; }
  :host([bare]) .trigger:hover { background: var(--mx-surface-hover); }
  .val { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ph { color: var(--mx-text-muted); }
  .ic { color: var(--mx-text-muted); flex: none; display: inline-flex; }
  .count { flex: none; font-size: var(--mx-text-xs); color: var(--mx-text-muted); background: var(--mx-surface-active); border-radius: var(--mx-radius-full); padding: 1px 6px; }
`;

/* ───────────── mx-select ───────────── */

export interface SelectOption { value: string; label: string; hint?: string; icon?: string; group?: string; disabled?: boolean }

/**
 * Custom select: a field-styled trigger that opens a listbox (mx-command-list in an mx-popover; bottom sheet on phones).
 * Search appears automatically for long lists (> 7 options) or with `searchable`. Keyboard: ↓/↑/Enter/Space/Alt+↓ open,
 * typing opens and filters, ↑/↓ + Enter choose, Esc closes and returns focus. `multiple` keeps it open and toggles.
 * Emits `mx-change` with the value (single) or the array of values (multiple).
 * Form-associated: submits the value (or each of `values`) under `name`, `required` blocks submission while
 * nothing is picked, a disabled <fieldset> disables it, reset returns to the `value` attribute.
 *
 * @tagname mx-select
 * @fires mx-change - The value changed; detail: the value (single) or the array of values (`multiple`).
 * @csspart trigger - The field-styled button.
 */
export class MxSelect extends MxElement {
  static formAssociated = true;
  static properties = {
    value: { type: String },
    name: { type: String, reflect: true },
    required: { type: Boolean, reflect: true },
    formDisabled: { state: true },
    values: { attribute: false },
    options: { attribute: false },
    multiple: { type: Boolean, reflect: true },
    clearable: { type: Boolean },
    error: { type: String },
    hint: { type: String },
    searchable: { type: Boolean },
    placeholder: { type: String },
    label: { type: String },
    size: { type: String, reflect: true },
    disabled: { type: Boolean, reflect: true },
    icon: { type: String },
    open: { state: true },
    hostLabel: { type: String, attribute: 'aria-label' },
  };
  /** The host's `aria-label`: names the trigger (with the chosen value) and the list. */
  declare hostLabel: string | null;
  /** The chosen value (single). */
  declare value: string;
  /** The chosen values (`multiple`). */
  declare values: string[];
  /** `{ value, label, hint?, icon?, group?, disabled? }[]`. */
  declare options: SelectOption[];
  /** Pick several; the list stays open. */
  declare multiple: boolean;
  /** Show × while something is chosen. */
  declare clearable: boolean;
  /** Error text under the field (`role="alert"`, `aria-invalid`). */
  declare error: string;
  /** A quiet line under the field (an error takes its place). */
  declare hint: string;
  /** Always show the search box (it appears by itself for more than 7 options). */
  declare searchable: boolean;
  /** Shown when nothing is chosen (default `kitStrings.select`). */
  declare placeholder: string;
  /** Visible label above the trigger. */
  declare label: string;
  /** sm, md (default) or lg. */
  declare size: 'sm' | 'md' | 'lg';
  /** Cannot be opened. */
  declare disabled: boolean;
  /** Leading icon in the trigger. */
  declare icon: string;
  declare open: boolean;
  /** Name the value (or each value) is submitted under. */
  declare name: string;
  /** Something must be chosen (form validity). */
  declare required: boolean;
  declare formDisabled: boolean;
  private uid = nextId('sel');
  private fc = new FormControl(this);
  private note = new FieldNote(this, () => (this.required && !this.selected.length ? kitStrings.valueMissing : ''));

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.value = '';
    this.values = [];
    this.options = [];
    this.multiple = false;
    this.clearable = false;
    this.error = '';
    this.hint = '';
    this.searchable = false;
    this.placeholder = '';
    this.label = '';
    this.size = 'md';
    this.disabled = false;
    this.icon = '';
    this.open = false;
    this.name = '';
    this.required = false;
    this.formDisabled = false;
  }

  static styles = [base, fieldCss, triggerCss, css`
    .box { position: relative; display: grid; min-width: 0; }
    .box.x .trigger { padding-inline-end: 52px; }
    .box.x .chev { position: absolute; inset-inline-end: var(--mx-space-2); }
    .clear { position: absolute; inset-block: 0; inset-inline-end: 28px; margin-block: auto; display: inline-grid; place-items: center; width: 24px; height: 24px;
      border-radius: var(--mx-radius-sm); color: var(--mx-text-muted); cursor: pointer; }
    .clear:hover { background: var(--mx-surface-hover); color: var(--mx-text); }
    @media (pointer: coarse) { .clear::after { content: ''; position: absolute; inset: -11px -4px; } }
  `];

  /* ── form participation ── */
  get form(): HTMLFormElement | null { return this.fc.form; }
  /** Validity state (`valueMissing` while required and empty). */
  get validity(): ValidityState | undefined { return this.fc.validity; }
  /** The message the browser would show (`kitStrings.valueMissing`). */
  get validationMessage(): string { return this.fc.validationMessage; }
  /** True when valid; fires `invalid` otherwise, like native fields. */
  checkValidity(): boolean { return this.fc.checkValidity(); }
  /** As checkValidity(), and shows the browser's message at the field. */
  reportValidity(): boolean { return this.fc.reportValidity(); }
  formResetCallback() { this.value = this.getAttribute('value') ?? ''; this.values = []; this.note.reset(); }
  formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; }
  formStateRestoreCallback(state: unknown) {
    if (typeof state === 'string') this.value = state;
    else if (typeof FormData !== 'undefined' && state instanceof FormData) this.values = state.getAll(this.name).filter((v): v is string => typeof v === 'string');
  }
  protected updated() {
    const sel = this.selected;
    this.fc.sync({
      value: this.multiple ? formDataOf(this.name, sel) : sel[0] ?? '',
      missing: this.required && !sel.length, message: kitStrings.valueMissing, anchor: this.renderRoot.querySelector<HTMLElement>('.mx-vanchor'),
    });
  }
  private get off(): boolean { return this.disabled || this.formDisabled; }

  private get pop(): MxPopover | null { return this.renderRoot.querySelector('mx-popover'); }
  private get list(): MxCommandList | null { return this.renderRoot.querySelector('mx-command-list'); }
  private get trigger(): HTMLElement | null { return this.renderRoot.querySelector('.trigger'); }

  private get selected(): string[] {
    if (this.multiple) return this.values ?? [];
    // '' is a real choice when an option carries it (e.g. "Not linked to a plan"), otherwise it means "nothing picked".
    return this.value != null && (this.value !== '' || this.options.some((o) => o.value === '')) ? [this.value] : [];
  }

  /** Open the list (optionally with a search query). */
  show(query = '') {
    if (this.off || this.open) return;
    this.open = true;
    this.updateComplete.then(() => {
      const list = this.list, pop = this.pop, tr = this.trigger;
      if (!list || !pop || !tr) return;
      list.query = query;
      pop.style.setProperty('--mx-popover-min-width', `${Math.round(tr.getBoundingClientRect().width)}px`);
      pop.show(tr, 'bottom-start');
      const cur = this.selected[0];
      if (cur !== undefined && !query) list.activate(cur);
      void pop.updateComplete.then(() => list.focusInput());
    });
  }

  /** Close it. */
  hide() { this.pop?.hide(); }

  private onPick(e: CustomEvent<{ value: string; selected: string[] }>) {
    e.stopPropagation();
    if (this.multiple) {
      this.values = e.detail.selected;
      this.emit('mx-change', this.values);
    } else {
      const changed = this.value !== e.detail.value;
      this.value = e.detail.value;
      this.hide();
      if (changed) this.emit('mx-change', this.value);
    }
  }

  /** Nothing chosen again (the × of `clearable`). */
  private clear() {
    this.value = '';
    this.values = [];
    this.emit('mx-change', this.multiple ? this.values : this.value);
    this.trigger?.focus();
  }

  private onKey(e: KeyboardEvent) {
    if (this.open) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.show(); return; }
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && /\S/.test(e.key)) { e.preventDefault(); this.show(e.key); }
  }

  private display() {
    const sel = this.selected;
    const opt = (v: string) => this.options.find((o) => o.value === v);
    if (!sel.length) return html`<span class="val ph">${this.placeholder || kitStrings.select}</span>`;
    if (!this.multiple) {
      const o = opt(sel[0]!);
      return html`${o?.icon ? html`<span class="ic"><mx-icon name=${o.icon} size="14"></mx-icon></span>` : nothing}<span class="val">${o?.label ?? sel[0]}</span>`;
    }
    const labels = sel.map((v) => opt(v)?.label ?? v);
    return html`<span class="val">${labels.join(', ')}</span>${sel.length > 1 ? html`<span class="count">${sel.length}</span>` : nothing}`;
  }

  render() {
    const items: CommandItem[] = this.options.map((o) => ({ value: o.value, label: o.label, hint: o.hint, icon: o.icon, group: o.group, disabled: o.disabled }));
    const search = this.searchable || this.options.length > 7;
    const clear = this.clearable && !this.off && this.selected.some((v) => v !== '');
    /* no label: the placeholder names it, together with what is chosen */
    const named = !!(this.label || this.hostLabel || this.placeholder);
    return html`<div class="field">
      ${this.label ? html`<label id="${this.uid}-l" @click=${() => this.trigger?.focus()}>${this.label}${requiredMark(this.required)}</label>`
        : named ? html`<span id="${this.uid}-l" hidden>${this.hostLabel || this.placeholder}</span>` : nothing}
      <div class="box ${clear ? 'x' : ''}"><button class="trigger ${this.note.error ? 'bad' : ''}" part="trigger" type="button" aria-haspopup="listbox" aria-expanded=${this.open ? 'true' : 'false'}
        aria-labelledby=${!named ? nothing : this.selected.length || this.label || this.hostLabel ? `${this.uid}-l ${this.uid}-v` : `${this.uid}-l`}
        aria-description=${this.note.error || this.hint || nothing}
        ?disabled=${this.off} @click=${() => (this.open ? this.hide() : this.show())} @keydown=${this.onKey}>${validationAnchor}
        ${this.icon ? html`<span class="ic"><mx-icon name=${this.icon} size="14"></mx-icon></span>` : nothing}
        <span id="${this.uid}-v" class="vwrap" style="display:contents">${this.display()}</span>
        <span class="ic chev"><mx-icon name="chevron-down" size="14"></mx-icon></span>
      </button>${clear ? html`<button class="clear" part="clear" type="button" aria-label=${kitStrings.clear} @click=${this.clear}><mx-icon name="x" size="13"></mx-icon></button>` : nothing}</div>
      ${this.note.line()}
      <mx-popover @mx-open=${(e: Event) => e.stopPropagation()}
        @mx-close=${(e: Event) => { e.stopPropagation(); const back = mayReturnFocus(this); this.open = false; if (back) this.trigger?.focus(); }}>
        ${this.open ? html`<mx-command-list .items=${items} .selected=${this.selected} ?multiple=${this.multiple} ?nosearch=${!search}
          aria-label=${this.label || this.hostLabel || this.placeholder || nothing}
          @mx-select=${this.onPick} @mx-dismiss=${(e: Event) => { e.stopPropagation(); this.hide(); }}></mx-command-list>` : nothing}
      </mx-popover>
    </div>`;
  }
}
define('mx-select', MxSelect);

/* ───────────── dates ───────────── */

/** "YYYY-MM-DD" ↔ epoch ms at 00:00 UTC of that calendar day (the API's day convention). */
export const dayToMs = (day: string): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  return m ? Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!) : null;
};
export const msToDay = (ms: number | null | undefined): string => {
  if (ms == null || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};
const pad = (n: number) => String(n).padStart(2, '0');
const mkDay = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m, d)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
const parts = (day: string) => { const [y, m, d] = day.split('-').map(Number) as [number, number, number]; return { y, m: m - 1, d }; };
const addDaysD = (day: string, n: number) => { const p = parts(day); return mkDay(p.y, p.m, p.d + n); };
const addMonthsD = (day: string, n: number) => {
  const p = parts(day);
  const last = new Date(Date.UTC(p.y, p.m + n + 1, 0)).getUTCDate();
  return mkDay(p.y, p.m + n, Math.min(p.d, last));
};
const todayD = () => { const t = new Date(); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };

type DatePart = 'd' | 'm' | 'y';
const orderCache = new Map<string, { order: DatePart[]; sep: string }>();

/** The order of day, month and year in `locale`'s numeric dates, and the separator between them
 * (en-US → m/d/y, ru-RU and de-DE → d.m.y, ja-JP → y/m/d), read from Intl.DateTimeFormat#formatToParts. */
export function dateOrder(locale: string = kitStrings.locale): { order: DatePart[]; sep: string } {
  let o = orderCache.get(locale);
  if (o) return o;
  let order: DatePart[] = ['d', 'm', 'y'];
  let sep = '.';
  try {
    const ps = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).formatToParts(Date.UTC(2026, 10, 21));
    const got = ps.filter((p) => p.type === 'day' || p.type === 'month' || p.type === 'year').map((p) => p.type[0] as DatePart);
    if (got.length === 3 && new Set(got).size === 3) order = got;
    const lit = ps.find((p, i) => p.type === 'literal' && i > 0 && i < ps.length - 1)?.value.trim();
    if (lit) sep = lit;
  } catch { /* unknown locale: day first */ }
  o = { order, sep };
  orderCache.set(locale, o);
  return o;
}

/** The typed-date hint in the locale's order: "mm/dd/yyyy" (en-US), "dd.mm.yyyy" (ru-RU, de-DE). */
export function dateHint(locale: string = kitStrings.locale): string {
  const { order, sep } = dateOrder(locale);
  return order.map((p) => (p === 'y' ? 'yyyy' : p + p)).join(sep);
}

/** Parse what a person types, in the locale's order (en-US 11/21/2026, ru-RU 21.11.2026, de-DE 21.11.26), with or
 * without the year (this year), plus ISO 2026-11-21 in every locale. */
export function parseTypedDay(s: string, locale: string = kitStrings.locale): string | null {
  const t = s.trim().replace(/[./\s-]+$/, ''); /* "2026. 11. 21." (ko, hu) */
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (m) return valid(+m[1]!, +m[2]!, +m[3]!);
  const nums = t.split(/[./\s-]+/);
  if (nums.length < 2 || nums.length > 3 || !nums.every((n) => /^\d{1,4}$/.test(n))) return null;
  const { order } = dateOrder(locale);
  /* a four-digit first number is a year whatever the locale (2026/11/21) */
  const seq: DatePart[] = nums.length === 3 && nums[0]!.length === 4 ? ['y', 'm', 'd'] : nums.length === 3 ? order : order.filter((p) => p !== 'y');
  const v: Partial<Record<DatePart, string>> = {};
  seq.forEach((p, i) => { v[p] = nums[i]; });
  if (v.d!.length > 2 || v.m!.length > 2) return null;
  let y = new Date().getFullYear();
  if (v.y !== undefined) {
    if (v.y.length === 2) y = 2000 + +v.y;
    else if (v.y.length === 4) y = +v.y;
    else return null;
  }
  return valid(y, +v.m!, +v.d!);
}
function valid(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1) return null;
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return d > last ? null : `${y}-${pad(mo)}-${pad(d)}`;
}


/* ───────────── months ("YYYY-MM", the native month input's value) ───────────── */

const YM = /^(\d{4})-(\d{2})$/;
/** "YYYY-MM" when `s` is one (month 01–12), else null. */
export function parseMonth(s: string | null | undefined): string | null {
  const m = YM.exec((s ?? '').trim());
  return m && +m[2]! >= 1 && +m[2]! <= 12 ? `${m[1]}-${m[2]}` : null;
}
/** The month `n` months after "YYYY-MM". */
export function addMonthsYm(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}`;
}
const thisMonth = () => todayD().slice(0, 7);
/** A value given as "YYYY-MM", "YYYY-MM-DD" or epoch ms, as "YYYY-MM" ('' when none). */
const toYm = (v: unknown): string =>
  typeof v === 'number' ? msToDay(v).slice(0, 7) : typeof v === 'string' ? parseMonth(v.slice(0, 7)) ?? '' : '';
/** A value given as epoch ms, "YYYY-MM-DD" or "YYYY-MM" (its first day), as epoch ms. */
const toMs = (v: unknown): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string' || !v) return null;
  return dayToMs(v) ?? (parseMonth(v) ? dayToMs(`${v}-01`) : null);
};
/** Attribute ↔ property for values that are epoch ms (day mode) or "YYYY-MM" strings (month mode). */
const msOrMonth = {
  fromAttribute: (v: string | null): number | string | null =>
    v == null || v === '' ? null : /^\d{4}-\d{2}(-\d{2})?$/.test(v) ? v : Number.isFinite(+v) ? +v : null,
  toAttribute: (v: unknown) => (v == null ? null : String(v)),
};

/** "ноябрь 2026", "November 2026", "2026年11月": the month as a heading — the nominative (standalone) name where
 * the language inflects it, without the trailing year word ("г.", "р."). */
export function formatMonth(ym: string, locale: string = kitStrings.locale, month: 'long' | 'short' = 'long'): string {
  const m = parseMonth(ym);
  if (!m) return '';
  const [y, mo] = m.split('-').map(Number) as [number, number];
  const at = Date.UTC(y, mo - 1, 1);
  const ps = new Intl.DateTimeFormat(locale, { month, year: 'numeric', timeZone: 'UTC' }).formatToParts(at);
  const alone = new Intl.DateTimeFormat(locale, { month, timeZone: 'UTC' }).format(at);
  const yi = ps.findIndex((p) => p.type === 'year');
  return ps
    .filter((p, i) => !(i === ps.length - 1 && i === yi + 1 && p.type === 'literal' && /^\s+\p{L}{1,3}\.?$/u.test(p.value)))
    .map((p) => (p.type === 'month' && /\p{L}/u.test(p.value) && !/\d/.test(alone) ? alone : p.value))
    .join('');
}
/** `text` with its first letter capital, by the locale's rules ("декабрь 2026" → "Декабрь 2026"; the rest stays). */
export function capitalizeFirst(text: string, locale: string = kitStrings.locale): string {
  const c = [...text][0] ?? '';
  return c.toLocaleUpperCase(locale) + text.slice(c.length);
}
/** Short standalone month name for the month grid ("нояб", "Nov", "11月"). */
export function shortMonth(mo: number, locale: string = kitStrings.locale): string {
  return new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(Date.UTC(2026, mo - 1, 1)).replace(/\.$/, '');
}

/** Where a key moves the focus in a month grid of `cols` columns (4 × 3, or 3 × 4 on phones); null: not a move.
 * In a right-to-left grid (`dir`) ← and → are mirrored: → goes to the previous month. */
export function monthKeyMove(ym: string, key: string, cols: number, dir: 'ltr' | 'rtl' = 'ltr'): string | null {
  const i = +ym.slice(5, 7) - 1;
  switch (key) {
    case 'ArrowLeft': case 'ArrowRight': return addMonthsYm(ym, inlineStep(key, dir));
    case 'ArrowUp': return addMonthsYm(ym, -cols);
    case 'ArrowDown': return addMonthsYm(ym, cols);
    case 'PageUp': return addMonthsYm(ym, -12);
    case 'PageDown': return addMonthsYm(ym, 12);
    case 'Home': return addMonthsYm(ym, -(i % cols));
    case 'End': return addMonthsYm(ym, Math.min(cols - 1 - (i % cols), 11 - i));
    default: return null;
  }
}

/** "YYYY-MM" outside [min, max] (each "YYYY-MM", or a day / epoch ms whose month counts). */
export function monthDisabled(ym: string, min: unknown, max: unknown): boolean {
  const lo = toYm(min), hi = toYm(max);
  return (!!lo && ym < lo) || (!!hi && ym > hi);
}

export interface DateChange { value: number | null; day: string }
/** `mode="month"`: the picked month, "YYYY-MM" ('' when cleared). */
export interface MonthChange { value: string; month: string }
export interface DateRangeChange { start: number | null; end: number | null; startDay: string; endDay: string }

/**
 * Date picker: field-styled trigger + calendar popover (bottom sheet on phones), localized via kitStrings.locale/weekStart.
 * Values are epoch ms at 00:00 UTC of the day (API convention); `.day` / `detail.day` give "YYYY-MM-DD" for local-day data.
 * `range`: pick start then end (`.start` / `.end`), emits `{start, end, startDay, endDay}`.
 * Keyboard in the grid: arrows ±1 day / ±1 week, PageUp/PageDown ±1 month (+Shift: year), Home/End week, Enter picks, Esc closes.
 * `mode="month"`: a month picker instead (the native month input's job): `value` is "YYYY-MM" ('' / null: none),
 * `min` / `max` too; the trigger reads "ноябрь 2026" / "November 2026"; the popover shows the year with
 * previous / next year buttons over a 4 × 3 grid of months (3 × 4 on phones). Keys: arrows ±1 month / ±1 row,
 * PageUp / PageDown ±1 year, Home / End row start / end, Enter picks, Esc closes. Emits `{ value, month }`
 * ("YYYY-MM" both). No range in month mode.
 * Form-associated: submits "YYYY-MM-DD" (month mode: "YYYY-MM") under `name` (a range: start and end, both under `name`), `required`
 * blocks submission while empty (a range: until both ends are set), reset returns to the `value` / `start` / `end`
 * attributes, a disabled <fieldset> disables it.
 * A text box on top accepts typed dates in the locale's order (the one the box shows: mm/dd/yyyy for en-US,
 * dd.mm.yyyy for ru-RU) and ISO yyyy-mm-dd; its hint is `kitStrings.dateFormatHint`, or derived from the locale when empty.
 *
 * @tagname mx-date-picker
 * @fires mx-change - Day: `{ value, day }`; range: `{ start, end, startDay, endDay }`; month: `{ value, month }`.
 * @csspart trigger - The field-styled button.
 */
export class MxDatePicker extends MxElement {
  static formAssociated = true;
  static properties: PropertyDeclarations = {
    value: { converter: msOrMonth },
    mode: { type: String, reflect: true },
    name: { type: String, reflect: true },
    required: { type: Boolean, reflect: true },
    formDisabled: { state: true },
    focusMonth: { state: true },
    start: { type: Number },
    end: { type: Number },
    range: { type: Boolean, reflect: true },
    label: { type: String },
    placeholder: { type: String },
    size: { type: String, reflect: true },
    disabled: { type: Boolean, reflect: true },
    clearable: { type: Boolean },
    error: { type: String },
    hint: { type: String },
    min: { converter: msOrMonth },
    max: { converter: msOrMonth },
    open: { state: true },
    focusDay: { state: true },
    pending: { state: true },
    hoverDay: { state: true },
    typedBad: { state: true },
    choosing: { state: true },
    hostLabel: { type: String, attribute: 'aria-label' },
  };
  /** The host's `aria-label`: names the trigger (with the chosen date) and the calendar. */
  declare hostLabel: string | null;
  /** Epoch ms of the day (00:00 UTC); in month mode "YYYY-MM". */
  declare value: number | string | null;
  /** `day` (default) or `month`. */
  declare mode: 'day' | 'month';
  declare focusMonth: string;
  /** Range start (epoch ms, 00:00 UTC). */
  declare start: number | null;
  /** Range end (epoch ms, 00:00 UTC). */
  declare end: number | null;
  /** Pick a start and an end. */
  declare range: boolean;
  /** Visible label above the trigger. */
  declare label: string;
  /** Shown when empty (default `kitStrings.pickDate` / `pickMonth`). */
  declare placeholder: string;
  /** sm, md (default) or lg. */
  declare size: 'sm' | 'md' | 'lg';
  /** Cannot be opened. */
  declare disabled: boolean;
  /** Offer "Clear" in the footer (default true). */
  declare clearable: boolean;
  /** Error text under the field (`role="alert"`). */
  declare error: string;
  /** A quiet line under the field (an error takes its place). */
  declare hint: string;
  /** Earliest day (epoch ms or "YYYY-MM-DD"; month mode "YYYY-MM"). */
  declare min: number | string | null;
  /** Latest day (as `min`). */
  declare max: number | string | null;
  declare open: boolean;
  declare focusDay: string;
  declare pending: string | null;
  declare hoverDay: string | null;
  /** The typed date cannot be read. */
  declare typedBad: boolean;
  /** Day mode: the month grid is shown to jump to another month. */
  declare choosing: boolean;
  /** Name the value is submitted under ("YYYY-MM-DD", "YYYY-MM"; a range submits both ends). */
  declare name: string;
  /** Must have a value (a range: both ends). */
  declare required: boolean;
  declare formDisabled: boolean;
  private uid = nextId('dp');
  protected fc = new FormControl(this);
  private note = new FieldNote(this, () => (this.required && this.empty ? kitStrings.valueMissing : ''));
  /** Nothing picked (a range: an end is missing). */
  private get empty(): boolean { return this.range && !this.isMonth ? this.start == null || this.end == null : this.isMonth ? !this.ym : this.ms == null; }

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.value = null;
    this.start = null;
    this.end = null;
    this.range = false;
    this.label = '';
    this.placeholder = '';
    this.size = 'md';
    this.disabled = false;
    this.clearable = true;
    this.error = '';
    this.hint = '';
    this.min = null;
    this.max = null;
    this.open = false;
    this.focusDay = todayD();
    this.pending = null;
    this.hoverDay = null;
    this.typedBad = false;
    this.choosing = false;
    this.name = '';
    this.required = false;
    this.formDisabled = false;
    this.mode = 'day';
    this.focusMonth = thisMonth();
  }

  private get isMonth(): boolean { return this.mode === 'month'; }
  /** The day value as epoch ms (whatever form `value` was given in). */
  private get ms(): number | null { return toMs(this.value); }
  /** The month value, "YYYY-MM" or ''. */
  private get ym(): string { return toYm(this.value); }

  /* ── form participation ── */
  get form(): HTMLFormElement | null { return this.fc.form; }
  /** Validity state (`valueMissing` while required and empty). */
  get validity(): ValidityState | undefined { return this.fc.validity; }
  /** The message the browser would show (`kitStrings.valueMissing`). */
  get validationMessage(): string { return this.fc.validationMessage; }
  /** True when valid; fires `invalid` otherwise, like native fields. */
  checkValidity(): boolean { return this.fc.checkValidity(); }
  /** As checkValidity(), and shows the browser's message at the field. */
  reportValidity(): boolean { return this.fc.reportValidity(); }
  formResetCallback() {
    const attr = (a: string) => msOrMonth.fromAttribute(this.getAttribute(a));
    this.value = attr('value');
    this.start = toMs(attr('start'));
    this.end = toMs(attr('end'));
    this.note.reset();
  }
  formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; }
  formStateRestoreCallback(state: unknown) {
    if (typeof state === 'string') this.value = !state ? null : this.isMonth ? parseMonth(state) : dayToMs(state);
    else if (typeof FormData !== 'undefined' && state instanceof FormData) {
      const [s, e] = state.getAll(this.name).map((v) => (typeof v === 'string' && v ? dayToMs(v) : null));
      this.start = s ?? null;
      this.end = e ?? null;
    }
  }
  protected updated() {
    const range = this.range && !this.isMonth;
    const missing = this.required && this.empty;
    this.fc.sync({
      value: range ? formDataOf(this.name, [msToDay(this.start), msToDay(this.end)]) : this.isMonth ? this.ym : msToDay(this.ms),
      missing, message: kitStrings.valueMissing, anchor: this.renderRoot.querySelector<HTMLElement>('.mx-vanchor'),
    });
  }
  private get off(): boolean { return this.disabled || this.formDisabled; }

  /** Convenience for local-day data ("YYYY-MM-DD"). */
  get day(): string { return msToDay(this.ms); }
  set day(d: string) { this.value = d ? dayToMs(d) : null; }

  static styles = [base, fieldCss, triggerCss, css`
    .cal { padding: var(--mx-space-3); display: grid; gap: var(--mx-space-2); width: 280px; max-width: 100%; box-sizing: border-box; }
    /* phones: the popover is a bottom sheet — use its width (capped) */
    @media (max-width: 640px) { .cal { width: min(100%, 420px); margin: 0 auto; } .d, .mo { height: 44px; } .nav { width: 44px; height: 44px; } .link, .quick button { min-height: 44px; } }
    .top { display: flex; align-items: center; gap: var(--mx-space-1); }
    .top b { flex: 1; text-align: center; font-weight: var(--mx-weight-medium); font-size: var(--mx-text-md); }
    .top b button { cursor: pointer; padding: 4px 8px; border-radius: var(--mx-radius-md); font: inherit; color: inherit; }
    .top b button:hover { background: var(--mx-surface-hover); }
    .nav { display: grid; place-items: center; width: var(--mx-control-sm); height: var(--mx-control-sm); border-radius: var(--mx-radius-md); color: var(--mx-text-muted); cursor: pointer; }
    .nav:hover { background: var(--mx-surface-hover); color: var(--mx-text); }
    .typed { box-sizing: border-box; width: 100%; height: var(--mx-control-md); padding: 0 var(--mx-space-2); border: 1px solid var(--mx-border-control);
      border-radius: var(--mx-radius-md); background: var(--mx-surface-control); color: var(--mx-text); font: inherit; font-size: var(--mx-field-size); }
    .typed:focus { outline: 2px solid transparent; box-shadow: none; border-color: var(--mx-focus); }
    .typed[aria-invalid='true'] { border-color: var(--mx-danger-text); }
    .bad-date { margin: -4px 0 0; font-size: var(--mx-text-sm); color: var(--mx-danger-text); }
    .quick { display: none; gap: var(--mx-space-1); }
    @media (max-width: 640px) { .quick { display: flex; } .quick button { flex: 1; } }
    .quick button { cursor: pointer; padding: 0 var(--mx-space-2); border: 1px solid var(--mx-border); border-radius: var(--mx-radius-md); font-size: var(--mx-text-sm); color: var(--mx-text-secondary); }
    table { border-collapse: collapse; width: 100%; table-layout: fixed; }
    th { font: var(--mx-weight-semibold) var(--mx-text-xs)/1 var(--mx-font-sans); letter-spacing: var(--mx-tracking-eyebrow); color: var(--mx-text-muted); text-transform: uppercase; padding: 4px 0; }
    td { padding: 1px; text-align: center; }
    .d { box-sizing: border-box; width: 100%; height: var(--mx-control-sm); display: grid; place-items: center; border-radius: var(--mx-radius-md);
      font-size: var(--mx-text-md); font-variant-numeric: tabular-nums; color: var(--mx-text); cursor: pointer; }
    .d:hover { background: var(--mx-surface-hover); color: var(--mx-text); }
    .d.out { color: var(--mx-text-muted); }
    /* today: a dot under the number, so it does not look like a focus ring or a selection */
    .d, .mo { position: relative; }
    .d.today, .mo.today { font-weight: var(--mx-weight-semibold); color: var(--mx-text); }
    .d.today::after, .mo.today::after { content: ''; position: absolute; bottom: 3px; left: calc(50% - 2px); width: 4px; height: 4px; border-radius: 50%; background: currentColor; }
    .d.in { background: color-mix(in oklab, var(--mx-accent) 16%, transparent); color: var(--mx-text); border-radius: 0; }
    .d[aria-selected='true'] { background: var(--mx-accent); color: var(--mx-on-accent); }
    .d[aria-disabled='true'] { color: var(--mx-text-faint); text-decoration: line-through; cursor: default; pointer-events: none; }
    .d:focus-visible { box-shadow: var(--mx-focus-ring); }
    .foot { display: flex; justify-content: space-between; }
    .months { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; }
    .months .row { display: contents; }
    @media (max-width: 640px) { .months { grid-template-columns: repeat(3, 1fr); } }
    .mo { box-sizing: border-box; height: var(--mx-control-md); display: grid; place-items: center; border-radius: var(--mx-radius-md);
      font-size: var(--mx-text-md); color: var(--mx-text-secondary); cursor: pointer; }
    .mo:hover { background: var(--mx-surface-hover); color: var(--mx-text); }
    .mo[aria-selected='true'] { background: var(--mx-accent); color: var(--mx-on-accent); }
    .mo[aria-disabled='true'] { color: var(--mx-text-faint); text-decoration: line-through; cursor: default; pointer-events: none; }
    .mo:focus-visible { box-shadow: var(--mx-focus-ring); }
    .link { cursor: pointer; font-size: var(--mx-text-sm); color: var(--mx-accent-text); padding: 4px 6px; border-radius: var(--mx-radius-sm); }
    .link:hover { background: var(--mx-surface-hover); }
    .link:focus-visible { box-shadow: var(--mx-focus-ring); }
  `];

  private get pop(): MxPopover | null { return this.renderRoot.querySelector('mx-popover'); }
  private get trigger(): HTMLElement | null { return this.renderRoot.querySelector('.trigger'); }

  private fmt(day: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
    const ms = dayToMs(day);
    return ms == null ? '' : new Intl.DateTimeFormat(kitStrings.locale, { ...opts, timeZone: 'UTC' }).format(ms);
  }

  private disabledDay(day: string): boolean {
    const ms = dayToMs(day)!;
    const lo = toMs(this.min), hi = toMs(this.max);
    return (lo != null && ms < lo) || (hi != null && ms > hi);
  }

  /** Open the calendar. */
  show() {
    if (this.off || this.open) return;
    if (this.isMonth) this.focusMonth = this.ym || thisMonth();
    const cur = this.range ? msToDay(this.start) : msToDay(this.ms);
    this.focusDay = cur || todayD();
    this.pending = null;
    this.typedBad = false;
    this.choosing = false;
    this.open = true;
    this.updateComplete.then(() => {
      const tr = this.trigger;
      if (!tr) return;
      this.pop?.show(tr, 'bottom-start');
      requestAnimationFrame(() => this.focusGrid());
    });
  }

  /** Close it. */
  hide() { this.pop?.hide(); }

  private focusGrid() {
    const sel = this.isMonth || this.choosing ? `.mo[data-month="${this.focusMonth}"]` : `.d[data-day="${this.focusDay}"]`;
    (this.renderRoot.querySelector(sel) as HTMLElement | null)?.focus();
  }

  private commitMonth(ym: string) {
    if (ym && monthDisabled(ym, this.min, this.max)) return;
    this.value = ym || null;
    this.emit<MonthChange>('mx-change', { value: ym, month: ym });
    this.hide();
  }

  /** Day mode: the month heading opens the months of the year, and a month there comes back to its days. */
  private chooseMonth() {
    this.focusMonth = this.focusDay.slice(0, 7);
    this.choosing = true;
    this.updateComplete.then(() => this.focusGrid());
  }
  private takeMonth(ym: string) {
    if (!this.choosing) return this.commitMonth(ym);
    if (monthDisabled(ym, this.min, this.max)) return;
    const day = parts(this.focusDay).d, last = parts(addDaysD(addMonthsD(`${ym}-01`, 1), -1)).d;
    this.focusDay = `${ym}-${pad(Math.min(day, last))}`;
    this.choosing = false;
    this.updateComplete.then(() => this.focusGrid());
  }

  private onMonthKey(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.takeMonth(this.focusMonth); return; }
    const narrow = typeof matchMedia === 'function' && matchMedia('(max-width: 640px)').matches;
    const next = monthKeyMove(this.focusMonth, e.key, narrow ? 3 : 4, directionOf(this));
    if (!next) return;
    e.preventDefault();
    this.focusMonth = next;
    this.updateComplete.then(() => this.focusGrid());
  }

  private monthGrid() {
    const y = this.focusMonth.slice(0, 4);
    const cur = this.choosing ? this.focusDay.slice(0, 7) : this.ym, now = thisMonth();
    /* rows as laid out: 4 × 3, or 3 × 4 on phones (the rows are display: contents; the CSS grid places the cells) */
    const cols = typeof matchMedia === 'function' && matchMedia('(max-width: 640px)').matches ? 3 : 4;
    const cell = (i: number) => {
      const ym = `${y}-${pad(i + 1)}`;
      const off = monthDisabled(ym, this.min, this.max);
      /* the name is the visible short month plus the year ("Jun 2026"), so it contains what is shown */
      return html`<button type="button" role="gridcell" class="mo ${ym === now ? 'today' : ''}" data-month=${ym}
        tabindex=${ym === this.focusMonth ? 0 : -1} aria-selected=${ym === cur ? 'true' : 'false'} aria-disabled=${off ? 'true' : 'false'}
        title=${capitalizeFirst(formatMonth(ym))} @click=${() => this.takeMonth(ym)}>${capitalizeFirst(shortMonth(i + 1))}<span class="sr-only"> ${y}</span></button>`;
    };
    return html`<div class="months" role="grid" aria-labelledby="${this.uid}-m" @keydown=${this.onMonthKey}>
      ${Array.from({ length: 12 / cols }, (_, r) => html`<div role="row" class="row">${Array.from({ length: cols }, (_, c) => cell(r * cols + c))}</div>`)}
    </div>`;
  }

  private commitSingle(day: string) {
    const value = day ? dayToMs(day) : null;
    this.value = value;
    this.emit<DateChange>('mx-change', { value, day });
    this.hide();
  }

  protected commitRange(a: string, b: string) {
    const [s, e] = a <= b ? [a, b] : [b, a];
    this.start = s ? dayToMs(s) : null;
    this.end = e ? dayToMs(e) : null;
    this.emit<DateRangeChange>('mx-change', { start: this.start, end: this.end, startDay: s, endDay: e });
    this.hide();
  }

  private pick(day: string) {
    if (this.disabledDay(day)) return;
    if (!this.range) return this.commitSingle(day);
    if (!this.pending) { this.pending = day; this.focusDay = day; return; }
    const a = this.pending;
    this.pending = null;
    this.commitRange(a, day);
  }

  private onGridKey(e: KeyboardEvent) {
    const wd = new Date(dayToMs(this.focusDay)!).getUTCDay();
    const ws = kitStrings.weekStart;
    let next: string | null = null;
    switch (e.key) {
      /* ← / → follow the grid: mirrored in a right-to-left context */
      case 'ArrowLeft': case 'ArrowRight': next = addDaysD(this.focusDay, inlineStep(e.key, directionOf(this))); break;
      case 'ArrowUp': next = addDaysD(this.focusDay, -7); break;
      case 'ArrowDown': next = addDaysD(this.focusDay, 7); break;
      case 'PageUp': next = addMonthsD(this.focusDay, e.shiftKey ? -12 : -1); break;
      case 'PageDown': next = addMonthsD(this.focusDay, e.shiftKey ? 12 : 1); break;
      case 'Home': next = addDaysD(this.focusDay, -((wd - ws + 7) % 7)); break;
      case 'End': next = addDaysD(this.focusDay, 6 - ((wd - ws + 7) % 7)); break;
      case 'Enter': case ' ': e.preventDefault(); this.pick(this.focusDay); return;
      default: return;
    }
    e.preventDefault();
    this.focusDay = next;
    if (this.range && this.pending) this.hoverDay = next;
    this.updateComplete.then(() => this.focusGrid());
  }

  private onTyped(e: Event) {
    const d = parseTypedDay((e.target as HTMLInputElement).value);
    this.typedBad = false;
    if (d) this.focusDay = d;
  }

  private onTypedKey(e: KeyboardEvent) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const text = (e.target as HTMLInputElement).value.trim();
    const d = parseTypedDay(text);
    this.typedBad = !!text && !d;
    if (d) this.pick(d);
  }

  /** Leaving the box keeps what was typed: a whole date is taken (the calendar stays open), an unreadable one is named. */
  private onTypedBlur(e: Event) {
    if (!this.open || this.range) return;
    const text = (e.target as HTMLInputElement).value.trim();
    const d = parseTypedDay(text);
    this.typedBad = !!text && !d;
    if (!d || d === msToDay(this.ms) || this.disabledDay(d)) return;
    this.value = dayToMs(d);
    this.emit<DateChange>('mx-change', { value: dayToMs(d), day: d });
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('open') && !this.open) { this.hoverDay = null; this.choosing = false; }
  }

  private grid() {
    const f = parts(this.focusDay);
    const first = mkDay(f.y, f.m, 1);
    const firstWd = new Date(dayToMs(first)!).getUTCDay();
    const lead = (firstWd - kitStrings.weekStart + 7) % 7;
    const startDay = addDaysD(first, -lead);
    const sel = this.range ? [msToDay(this.start), msToDay(this.end)] : [msToDay(this.ms)];
    let lo = '', hi = '';
    if (this.range) {
      if (this.pending) { const h = this.hoverDay ?? this.pending; [lo, hi] = this.pending <= h ? [this.pending, h] : [h, this.pending]; }
      else { lo = sel[0] ?? ''; hi = sel[1] ?? ''; }
    }
    const today = todayD();
    const wdFmt = new Intl.DateTimeFormat(kitStrings.locale, { weekday: 'short', timeZone: 'UTC' });
    const heads = Array.from({ length: 7 }, (_, i) => wdFmt.format(dayToMs(addDaysD(startDay, i))!));
    const rows = Array.from({ length: 6 }, (_, r) => Array.from({ length: 7 }, (_, c) => addDaysD(startDay, r * 7 + c)));
    return html`<table role="grid" aria-labelledby="${this.uid}-m" @keydown=${this.onGridKey}>
      <thead><tr>${heads.map((h) => html`<th scope="col" abbr=${h}>${h.replace('.', '')}</th>`)}</tr></thead>
      <tbody>${rows.map((row) => html`<tr>${row.map((d) => {
        const on = this.range ? (this.pending ? d === this.pending : d === lo || d === hi) : sel.includes(d);
        const inRange = this.range && lo && hi && d > lo && d < hi;
        /* the button is the grid cell (focus, selection); the <td> is only layout */
        return html`<td role="presentation"><button type="button" role="gridcell" class="d ${parts(d).m !== f.m ? 'out' : ''} ${d === today ? 'today' : ''} ${inRange ? 'in' : ''}"
          data-day=${d} tabindex=${d === this.focusDay ? 0 : -1} aria-selected=${on ? 'true' : 'false'} aria-disabled=${this.disabledDay(d) ? 'true' : 'false'}
          aria-label=${this.fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          @click=${() => this.pick(d)} @mouseenter=${() => { if (this.pending) this.hoverDay = d; }}>${parts(d).d}</button></td>`;
      })}</tr>`)}</tbody></table>`;
  }

  /** Extra content at the top of the day calendar (mx-date-range-picker: presets). */
  protected extras(): unknown { return nothing; }

  private display() {
    if (this.range) {
      const s = msToDay(this.start), e = msToDay(this.end);
      if (!s && !e) return html`<span class="val ph">${this.placeholder || kitStrings.pickDate}</span>`;
      return html`<span class="val">${this.fmt(s)} – ${this.fmt(e)}</span>`;
    }
    if (this.isMonth) {
      const m = this.ym;
      return m ? html`<span class="val">${formatMonth(m)}</span>` : html`<span class="val ph">${this.placeholder || kitStrings.pickMonth}</span>`;
    }
    const d = msToDay(this.ms);
    return d ? html`<span class="val">${this.fmt(d)}</span>` : html`<span class="val ph">${this.placeholder || kitStrings.pickDate}</span>`;
  }

  render() {
    const f = parts(this.focusDay);
    const monthLabel = capitalizeFirst(formatMonth(`${f.y}-${pad(f.m + 1)}`));
    const months = this.isMonth || this.choosing;
    const has = this.isMonth ? !!this.ym : this.range ? this.start != null : this.ms != null;
    const pickLabel = this.isMonth ? kitStrings.pickMonth : kitStrings.pickDate;
    const hint = kitStrings.dateFormatHint || dateHint(kitStrings.locale);
    return html`<div class="field">
      ${this.label ? html`<label id="${this.uid}-l" @click=${() => this.trigger?.focus()}>${this.label}${requiredMark(this.required)}</label>`
        : this.hostLabel ? html`<span id="${this.uid}-l" hidden>${this.hostLabel}</span>` : nothing}
      <button class="trigger ${this.note.error ? 'bad' : ''}" part="trigger" type="button" aria-haspopup="dialog" aria-description=${this.note.error || this.hint || nothing} aria-expanded=${this.open ? 'true' : 'false'}
        aria-labelledby=${this.label || this.hostLabel ? `${this.uid}-l ${this.uid}-v` : nothing} aria-label=${this.label || this.hostLabel ? nothing : this.placeholder || pickLabel}
        aria-controls=${this.open ? `${this.uid}-cal` : nothing}
        ?disabled=${this.off} @click=${() => (this.open ? this.hide() : this.show())}
        @keydown=${(e: KeyboardEvent) => { if (!this.open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.show(); } }}>${validationAnchor}
        <span class="ic"><mx-icon name="calendar" size="14"></mx-icon></span>
        <span id="${this.uid}-v" style="display:contents">${this.display()}</span>
      </button>
      ${this.note.line()}
      <mx-popover @mx-open=${(e: Event) => e.stopPropagation()}
        @mx-close=${(e: Event) => { e.stopPropagation(); const back = mayReturnFocus(this); this.open = false; if (back) this.trigger?.focus(); }}>
        ${this.open && months ? html`<div class="cal" id="${this.uid}-cal" role="dialog" aria-modal="false" aria-label=${this.label || this.hostLabel || pickLabel}
            @keydown=${(e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.hide(); } }}>
          <div class="top">
            <button class="nav" type="button" aria-label=${kitStrings.prevYear} @click=${() => { this.focusMonth = addMonthsYm(this.focusMonth, -12); }}><mx-icon name="chevron-left" size="14"></mx-icon></button>
            <b id="${this.uid}-m" aria-live="polite">${this.focusMonth.slice(0, 4)}</b>
            <button class="nav" type="button" aria-label=${kitStrings.nextYear} @click=${() => { this.focusMonth = addMonthsYm(this.focusMonth, 12); }}><mx-icon name="chevron-right" size="14"></mx-icon></button>
          </div>
          ${this.monthGrid()}
          <div class="foot" ?hidden=${this.choosing}>
            <button class="link" type="button" @click=${() => { const t = thisMonth(); this.focusMonth = t; this.commitMonth(t); }}>${kitStrings.thisMonth}</button>
            ${this.clearable && has ? html`<button class="link" type="button" @click=${() => this.commitMonth('')}>${kitStrings.clear}</button>` : nothing}
          </div>
        </div>` : this.open ? html`<div class="cal" id="${this.uid}-cal" role="dialog" aria-modal="false" aria-label=${this.label || this.hostLabel || pickLabel}
            @keydown=${(e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.hide(); } }}>
          <input class="typed" aria-label=${hint} placeholder=${hint} inputmode="numeric" autocomplete="off" aria-invalid=${this.typedBad ? 'true' : 'false'} aria-describedby=${this.typedBad ? `${this.uid}-bad` : nothing} @blur=${this.onTypedBlur}
            .value=${this.range ? '' : this.ms != null ? this.fmt(msToDay(this.ms), { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''}
            @input=${this.onTyped} @keydown=${this.onTypedKey} />
          ${this.typedBad ? html`<p class="bad-date" id="${this.uid}-bad" role="alert">${kitFormat(kitStrings.dateInvalid, { format: hint })}</p>` : nothing}
          ${this.extras()}
          ${this.range ? nothing : html`<div class="quick">${([[kitStrings.today, 0], [kitStrings.tomorrow, 1], [kitStrings.inAWeek, 7]] as const).map(([l, n]) => {
            const d = addDaysD(todayD(), n);
            return html`<button type="button" ?disabled=${this.disabledDay(d)} @click=${() => this.pick(d)}>${l}</button>`;
          })}</div>`}
          <div class="top">
            <button class="nav" type="button" aria-label=${kitStrings.prevMonth} @click=${() => { this.focusDay = addMonthsD(this.focusDay, -1); }}><mx-icon name="chevron-left" size="14"></mx-icon></button>
            <b id="${this.uid}-m" aria-live="polite"><button type="button" title=${kitStrings.chooseMonth} @click=${this.chooseMonth}>${monthLabel}</button></b>
            <button class="nav" type="button" aria-label=${kitStrings.nextMonth} @click=${() => { this.focusDay = addMonthsD(this.focusDay, 1); }}><mx-icon name="chevron-right" size="14"></mx-icon></button>
          </div>
          ${this.grid()}
          <div class="foot">
            <button class="link" type="button" @click=${() => { const t = todayD(); this.focusDay = t; this.pick(t); }}>${kitStrings.today}</button>
            ${this.clearable && has ? html`<button class="link" type="button" @click=${() => (this.range ? this.commitRange('', '') : this.commitSingle(''))}>${kitStrings.clear}</button>` : nothing}
          </div>
        </div>` : nothing}
      </mx-popover>
    </div>`;
  }
}
define('mx-date-picker', MxDatePicker);

/* ───────────── mx-date-range-picker ───────────── */

/** A ready-made range: its label and both ends ("YYYY-MM-DD" or epoch ms at 00:00 UTC). */
export interface RangePreset { label: string; start: string | number; end: string | number }

/** Common presets ending `today` ("YYYY-MM-DD", default: today): the last 7 and 30 days, this month (to today) and
 * last month, labelled with `kitStrings` (`last7Days`, `last30Days`, `thisMonth`, `lastMonth`). */
export function rangePresets(today: string = todayD()): RangePreset[] {
  const first = `${today.slice(0, 7)}-01`;
  const prevFirst = addMonthsD(first, -1);
  return [
    { label: kitStrings.last7Days, start: addDaysD(today, -6), end: today },
    { label: kitStrings.last30Days, start: addDaysD(today, -29), end: today },
    { label: kitStrings.thisMonth, start: first, end: today },
    { label: kitStrings.lastMonth, start: prevFirst, end: addDaysD(first, -1) },
  ];
}

const dayOf = (v: string | number | null | undefined): string => (typeof v === 'number' ? msToDay(v) : typeof v === 'string' && dayToMs(v) != null ? v : '');

/**
 * A start and an end day: mx-date-picker in `range` mode (the same calendar, keys, typed dates, bottom sheet on
 * phones) with optional `presets` — buttons over the calendar that pick a whole range at once ("Last 7 days"; see
 * `rangePresets()`). Pick the start, then the end (in either order); the days between are shaded as you move.
 * `start` / `end` are epoch ms at 00:00 UTC; `startDay` / `endDay` read and write "YYYY-MM-DD".
 * Form-associated: submits both ends under `name` ("YYYY-MM-DD", start then end), or each under its own name with
 * `start-name` / `end-name`; `required` needs both ends.
 *
 * @tagname mx-date-range-picker
 * @fires mx-change - A range was picked (or cleared); detail: `{ start, end, startDay, endDay }`.
 * @csspart trigger - The field-styled button.
 */
export class MxDateRangePicker extends MxDatePicker {
  static properties = {
    presets: { attribute: false },
    startName: { type: String, attribute: 'start-name' },
    endName: { type: String, attribute: 'end-name' },
  };
  /** Preset ranges shown over the calendar, `{ label, start, end }[]` (e.g. `rangePresets()`); none by default. */
  declare presets: RangePreset[] | null;
  /** Submit the start under this name (with `end-name`) instead of both ends under `name`. */
  declare startName: string;
  /** Submit the end under this name. */
  declare endName: string;

  constructor() {
    super();
    this.range = true;
    this.presets = null;
    this.startName = '';
    this.endName = '';
  }

  /** The start as "YYYY-MM-DD" ('' when not set). */
  get startDay(): string { return msToDay(this.start); }
  set startDay(d: string) { this.start = d ? dayToMs(d) : null; }
  /** The end as "YYYY-MM-DD" ('' when not set). */
  get endDay(): string { return msToDay(this.end); }
  set endDay(d: string) { this.end = d ? dayToMs(d) : null; }

  protected willUpdate(changed: PropertyValues<this>) {
    /* always a range (never a single day or a month) */
    this.range = true;
    this.mode = 'day';
    super.willUpdate(changed);
  }

  protected updated() {
    super.updated();
    if (!this.startName && !this.endName) return;
    const fd = typeof FormData === 'undefined' ? null : new FormData();
    if (fd && this.startName) fd.append(this.startName, msToDay(this.start));
    if (fd && this.endName) fd.append(this.endName, msToDay(this.end));
    this.fc.sync({
      value: fd, missing: this.required && (this.start == null || this.end == null), message: kitStrings.valueMissing,
      anchor: this.renderRoot.querySelector<HTMLElement>('.mx-vanchor'),
    });
  }

  formStateRestoreCallback(state: unknown) {
    if ((this.startName || this.endName) && typeof FormData !== 'undefined' && state instanceof FormData) {
      const s = this.startName ? state.get(this.startName) : null, e = this.endName ? state.get(this.endName) : null;
      this.start = typeof s === 'string' && s ? dayToMs(s) : null;
      this.end = typeof e === 'string' && e ? dayToMs(e) : null;
      return;
    }
    super.formStateRestoreCallback(state);
  }

  static styles = [...MxDatePicker.styles, css`
    .presets { display: flex; flex-wrap: wrap; gap: var(--mx-space-1); }
    .preset { box-sizing: border-box; height: var(--mx-control-xs); padding: 0 var(--mx-space-2); border-radius: var(--mx-radius-full);
      border: 1px solid var(--mx-border-strong); font-size: var(--mx-text-sm); color: var(--mx-text-secondary); cursor: pointer; white-space: nowrap; }
    .preset:hover { background: var(--mx-surface-hover); color: var(--mx-text); }
    .preset[aria-pressed='true'] { background: var(--mx-surface-selected); border-color: var(--mx-accent); color: var(--mx-text); }
    .preset:focus-visible { box-shadow: var(--mx-focus-ring); }
    @media (pointer: coarse) { .preset { height: var(--mx-control-sm); } }
  `];

  protected extras() {
    const list = this.presets ?? [];
    if (!list.length) return nothing;
    const s = this.startDay, e = this.endDay;
    return html`<div class="presets" role="group" aria-label=${this.label || kitStrings.pickDate}>
      ${list.map((p) => {
        const ps = dayOf(p.start), pe = dayOf(p.end);
        return html`<button type="button" class="preset" aria-pressed=${ps === s && pe === e ? 'true' : 'false'}
          @click=${() => { if (ps && pe) this.commitRange(ps, pe); }}>${p.label}</button>`;
      })}
    </div>`;
  }
}
define('mx-date-range-picker', MxDateRangePicker);

declare global {
  interface HTMLElementTagNameMap { 'mx-select': MxSelect; 'mx-date-picker': MxDatePicker; 'mx-date-range-picker': MxDateRangePicker }
}
