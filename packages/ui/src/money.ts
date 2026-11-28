import { css, html, nothing, type PropertyValues } from 'lit';
import { base, define, kitFormat, kitStrings, MxElement, nextId } from './base.js';
import { FormControl } from './form-control.js';
import './icons.js';

/* ───────────── money helpers ───────────── */

/** The currencies mx-money-input offers by default (ISO 4217). */
export const MONEY_CURRENCIES: readonly string[] = ['TJS', 'USD', 'RUB', 'UZS', 'EUR'];

const digitsCache = new Map<string, number>();
/** Minor-unit digits of an ISO 4217 currency (2 for TJS, USD, RUB, UZS, EUR; 0 for JPY), from Intl. */
export function currencyDigits(code: string): number {
  let d = digitsCache.get(code);
  if (d !== undefined) return d;
  try { d = new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits ?? 2; } catch { d = 2; }
  digitsCache.set(code, d);
  return d;
}

const sepCache = new Map<string, { group: string; decimal: string }>();
/** The group and decimal separators of `locale` ("," / "." for en-US, a narrow no-break space / "," for ru-RU). */
export function numberSeparators(locale: string = kitStrings.locale): { group: string; decimal: string } {
  let s = sepCache.get(locale);
  if (s) return s;
  let group = ',', decimal = '.';
  try {
    const ps = new Intl.NumberFormat(locale, { useGrouping: true }).formatToParts(1234567.5);
    group = ps.find((p) => p.type === 'group')?.value ?? group;
    decimal = ps.find((p) => p.type === 'decimal')?.value ?? decimal;
  } catch { /* unknown locale */ }
  s = { group, decimal };
  sepCache.set(locale, s);
  return s;
}

interface Typed { neg: boolean; int: string; frac: string | null }

/** What a person typed, read in `locale`: digits, one decimal separator (the locale's, or "." / "," where that is
 * not the locale's group separator), an optional leading "-" when `signed`. The fraction is cut at `digits`. */
function readTyped(text: string, locale: string, digits: number, signed: boolean): Typed {
  const { group, decimal } = numberSeparators(locale);
  const decimals = new Set([decimal, '.', ','].filter((c) => c !== group || c === decimal));
  const neg = signed && /^\s*[-−]/.test(text);
  let int = '', frac: string | null = null;
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') {
      if (frac === null) int += ch;
      else if (frac.length < digits) frac += ch;
    } else if (decimals.has(ch) && frac === null && digits > 0) frac = '';
  }
  int = int.replace(/^0+(?=\d)/, '');
  if (frac !== null && !int) int = '0';
  return { neg, int, frac };
}

/** "1234.5" → "1234.50" (the currency's digits); '' stays ''. */
const padded = (v: string, digits: number): string => {
  if (!v) return '';
  const [i, f = ''] = v.split('.');
  return digits ? `${i}.${f.padEnd(digits, '0').slice(0, digits)}` : i!;
};

const canonical = (t: Typed): string => (t.int || t.frac ? `${t.neg ? '-' : ''}${t.int || '0'}${t.frac ? `.${t.frac}` : ''}` : '');

/**
 * A money amount as typed (any grouping, the locale's decimal separator, "." or ",") → the value format:
 * a decimal string with "." and no grouping ("1234.5"), '' when empty, null when it has no digits at all.
 */
export function parseMoney(text: string, locale: string = kitStrings.locale, digits = 2, signed = false): string | null {
  const t = readTyped(text, locale, digits, signed);
  if (!t.int && t.frac === null) return text.trim() ? null : '';
  return canonical(t);
}

/** A decimal string → the field's text in `locale` ("1234.5" → "1,234.50" with `pad`; "1 234,5" in ru-RU without). */
export function formatMoney(value: string, locale: string = kitStrings.locale, digits = 2, pad = true): string {
  const m = /^(-?)(\d*)(?:\.(\d*))?$/.exec(value.trim());
  if (!m || (!m[2] && m[3] === undefined)) return '';
  const { group, decimal } = numberSeparators(locale);
  const int = (m[2] || '0').replace(/^0+(?=\d)/, '');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, group);
  let frac = (m[3] ?? '').slice(0, digits);
  if (pad && digits > 0) frac = frac.padEnd(digits, '0');
  return `${m[1] ? '-' : ''}${grouped}${frac ? decimal + frac : m[3] !== undefined && !pad && digits > 0 ? decimal : ''}`;
}

/** "12.34" → 1234 minor units (`digits` 2); null for '' or not a decimal. Exact for amounts below 2^53 minor units. */
export function toMinor(value: string, digits = 2): number | null {
  const m = /^(-?)(\d+)(?:\.(\d*))?$/.exec(value.trim());
  if (!m) return null;
  const n = Number(m[2]! + (m[3] ?? '').padEnd(digits, '0').slice(0, digits));
  return m[1] && n ? -n : n;
}

/** 1234 minor units → "12.34" (`digits` 2). */
export function fromMinor(minor: number, digits = 2): string {
  if (!Number.isFinite(minor)) return '';
  const neg = minor < 0;
  const s = String(Math.trunc(Math.abs(minor))).padStart(digits + 1, '0');
  return `${neg ? '-' : ''}${digits ? `${s.slice(0, -digits)}.${s.slice(-digits)}` : s}`;
}

export interface MoneyChange { value: string; currency: string; minor: number | null }

/* ───────────── mx-money-input ───────────── */

/**
 * An amount with its currency. **Value format: a decimal string** — "1234.50", "." as the separator, no grouping,
 * as many fraction digits as the currency has (TJS, USD, RUB, UZS, EUR: 2), '' when empty — exactly what the form
 * submits and what a JSON API takes without float rounding. `minor` reads and writes the same amount in minor units
 * (dirams, cents, tiyin: 123450). The text box groups digits as you type, in the locale (`kitStrings.locale`, or
 * `locale`): "1,234.5" (en-US), "1 234,5" (ru-RU); "." and "," both start the fraction where they are not the
 * locale's group separator; on blur the fraction is padded ("1 234,50"). `currencies` lists the choices (default
 * TJS, USD, RUB, UZS, EUR); with one, it is shown as text.
 * Form-associated: submits `value` under `name` (and `currency` under `currency-name` when set), `required` blocks
 * submission while empty, `min` / `max` (decimal strings) report a range error, reset returns to the `value` and
 * `currency` attributes, a disabled <fieldset> disables it.
 *
 * @tagname mx-money-input
 * @fires mx-input - Every keystroke; detail: `{ value, currency, minor }`.
 * @fires mx-change - Committed (blur after an edit, or another currency); detail: `{ value, currency, minor }`.
 * @csspart control - The bordered box.
 * @csspart input - The native <input>.
 * @csspart currency - The currency <select> (or the code, with one currency).
 */
export class MxMoneyInput extends MxElement {
  static formAssociated = true;
  static properties = {
    value: { type: String },
    currency: { type: String, reflect: true },
    currencies: { converter: { fromAttribute: (v: string | null) => (v ? v.split(/[\s,]+/).filter(Boolean) : [...MONEY_CURRENCIES]) } },
    name: { type: String, reflect: true },
    currencyName: { type: String, attribute: 'currency-name' },
    label: { type: String },
    placeholder: { type: String },
    error: { type: String },
    required: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    signed: { type: Boolean },
    min: { type: String },
    max: { type: String },
    locale: { type: String },
    size: { type: String, reflect: true },
    text: { state: true },
    formDisabled: { state: true },
  };
  /** The amount: a decimal string with "." ("1234.50"), '' when empty. */
  declare value: string;
  /** ISO 4217 code (default: the first of `currencies`). */
  declare currency: string;
  /** Currency codes to choose from (attribute: "TJS USD"); default TJS, USD, RUB, UZS, EUR. */
  declare currencies: string[];
  /** Name the amount is submitted under. */
  declare name: string;
  /** Also submit the currency, under this name. */
  declare currencyName: string;
  /** Visible label above the field (also its accessible name). */
  declare label: string;
  /** Placeholder (default: zero in the currency's format, "0.00"). */
  declare placeholder: string;
  /** Error text under the field (`role="alert"`, `aria-invalid`). */
  declare error: string;
  /** Must not be empty (form validity). */
  declare required: boolean;
  declare disabled: boolean;
  /** Allow negative amounts (a leading "-"). */
  declare signed: boolean;
  /** Smallest amount allowed (decimal string). */
  declare min: string;
  /** Largest amount allowed (decimal string). */
  declare max: string;
  /** BCP-47 locale for grouping and the decimal separator (default `kitStrings.locale`). */
  declare locale: string;
  /** sm, md (default) or lg. */
  declare size: 'sm' | 'md' | 'lg';
  declare text: string;
  declare formDisabled: boolean;
  private uid = nextId('money');
  private fc = new FormControl(this);
  private committed = '';
  /** The value changed by typing (not from outside): keep the text as typed. */
  private typed = false;

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.value = '';
    this.currency = '';
    this.currencies = [...MONEY_CURRENCIES];
    this.name = '';
    this.currencyName = '';
    this.label = '';
    this.placeholder = '';
    this.error = '';
    this.required = false;
    this.disabled = false;
    this.signed = false;
    this.min = '';
    this.max = '';
    this.locale = '';
    this.size = 'md';
    this.text = '';
    this.formDisabled = false;
  }

  /** The currency in use (`currency`, or the first of `currencies`). */
  get code(): string { return this.currency || this.currencies[0] || 'TJS'; }
  /** Fraction digits of the currency. */
  get digits(): number { return currencyDigits(this.code); }
  private get loc(): string { return this.locale || kitStrings.locale; }

  /** The amount in minor units (123450 for "1234.50"), null when empty. */
  get minor(): number | null { return this.value ? toMinor(this.value, this.digits) : null; }
  set minor(n: number | null) { this.value = n == null ? '' : fromMinor(n, this.digits); }

  /* ── form participation ── */
  /** The form the control belongs to (its `form` attribute or nearest <form>). */
  get form(): HTMLFormElement | null { return this.fc.form; }
  /** Validity state (`valueMissing`, `rangeUnderflow`, `rangeOverflow`). */
  get validity(): ValidityState | undefined { return this.fc.validity; }
  /** The message the browser would show. */
  get validationMessage(): string { return this.fc.validationMessage; }
  /** True when valid; fires `invalid` otherwise, like native fields. */
  checkValidity(): boolean { return this.fc.checkValidity(); }
  /** As checkValidity(), and shows the browser's message at the field. */
  reportValidity(): boolean { return this.fc.reportValidity(); }
  formResetCallback() {
    this.value = this.getAttribute('value') ?? '';
    this.currency = this.getAttribute('currency') ?? '';
  }
  formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; }
  formStateRestoreCallback(state: unknown) {
    if (typeof state !== 'string') return;
    const [v, c] = state.split('|');
    this.value = v ?? '';
    if (c) this.currency = c;
  }

  private range(): { flags: ValidityStateFlags; message: string } | null {
    const v = this.value ? Number(this.value) : NaN;
    if (Number.isNaN(v)) return null;
    const fmt = (x: string) => `${formatMoney(x, this.loc, this.digits)} ${this.code}`;
    if (this.min && v < Number(this.min)) return { flags: { rangeUnderflow: true }, message: kitFormat(kitStrings.rangeUnderflow, { min: fmt(this.min) }) };
    if (this.max && v > Number(this.max)) return { flags: { rangeOverflow: true }, message: kitFormat(kitStrings.rangeOverflow, { max: fmt(this.max) }) };
    return null;
  }

  protected willUpdate(changed: PropertyValues<this>) {
    /* a value set from outside: normalise it and show it formatted (unless the person is typing) */
    const typed = this.typed;
    this.typed = false;
    if (typed && !changed.has('currency') && !changed.has('locale')) return;
    if (changed.has('value') || changed.has('currency') || changed.has('locale')) {
      const v = this.value == null ? '' : String(this.value);
      const parsed = v === '' ? '' : parseMoney(v.replace(/,/g, ''), 'en-US', this.digits, true) ?? '';
      /* set from outside: the full format, "1234.50" */
      const norm = padded(parsed, this.digits);
      if (norm !== v) this.value = norm;
      this.text = this.value ? formatMoney(this.value, this.loc, this.digits, true) : '';
      this.committed = this.value;
    }
  }

  protected updated() {
    const input = this.renderRoot.querySelector('input');
    const value = this.value ?? '';
    let submit: string | FormData | null = value;
    if (this.currencyName && typeof FormData !== 'undefined') {
      const fd = new FormData();
      if (this.name) fd.append(this.name, value);
      fd.append(this.currencyName, this.code);
      submit = fd;
    }
    this.fc.sync({
      value: submit, state: `${value}|${this.code}`, missing: this.required && !value, message: kitStrings.valueMissing,
      invalid: this.range(), anchor: input,
    });
  }

  private detail(): MoneyChange { return { value: this.value, currency: this.code, minor: this.minor }; }

  private onInput(e: Event) {
    const input = e.target as HTMLInputElement;
    const raw = input.value;
    const caret = input.selectionStart ?? raw.length;
    const { group, decimal } = numberSeparators(this.loc);
    const t = readTyped(raw, this.loc, this.digits, this.signed);
    /* digits and the decimal separator before the caret: the caret goes back after as many of them */
    const decimals = new Set([decimal, '.', ','].filter((c) => c !== group || c === decimal));
    let marks = 0, sawDec = false;
    for (const ch of raw.slice(0, caret)) {
      if (ch >= '0' && ch <= '9') marks++;
      else if (decimals.has(ch) && !sawDec && this.digits > 0) { marks++; sawDec = true; }
    }
    const lead = /^0+(?=\d)/.exec(raw.replace(/[^\d]/g, ''))?.[0].length ?? 0;
    marks = Math.max(0, marks - lead);
    const value = canonical(t);
    const shown = t.int || t.frac !== null
      ? `${t.neg ? '-' : ''}${formatMoney(`${t.int || '0'}${t.frac !== null ? `.${t.frac}` : ''}`, this.loc, this.digits, false)}`
      : t.neg ? '-' : '';
    this.typed = true;
    this.text = shown;
    this.value = value;
    input.value = shown;
    let pos = 0, seen = 0;
    while (pos < shown.length && seen < marks) {
      const ch = shown[pos]!;
      if ((ch >= '0' && ch <= '9') || ch === decimal) seen++;
      pos++;
    }
    input.setSelectionRange(pos, pos);
    this.emit<MoneyChange>('mx-input', this.detail());
  }

  private commit() {
    this.text = this.value ? formatMoney(this.value, this.loc, this.digits, true) : '';
    const full = padded(this.value, this.digits);
    if (full !== this.value) this.value = full;
    if (this.value !== this.committed) {
      this.committed = this.value;
      this.emit<MoneyChange>('mx-change', this.detail());
    }
  }

  private onCurrency(e: Event) {
    this.currency = (e.target as HTMLSelectElement).value;
    const digits = currencyDigits(this.currency);
    if (this.value) this.value = padded(parseMoney(this.value, 'en-US', digits, true) ?? '', digits);
    this.committed = this.value;
    this.emit<MoneyChange>('mx-change', this.detail());
  }

  static styles = [base, css`
    :host { display: block; }
    .field { display: flex; flex-direction: column; gap: 6px; }
    label { font-size: var(--mx-text-sm); color: var(--mx-text-muted); font-weight: var(--mx-weight-medium); }
    .control {
      display: flex; align-items: center; gap: var(--mx-space-2); padding-inline: var(--mx-space-3) var(--mx-space-1);
      border: 1px solid var(--mx-border-strong); border-radius: var(--mx-radius-md); background: var(--mx-surface); color: var(--mx-text-muted);
      transition: border-color var(--mx-duration-fast) var(--mx-ease-out), box-shadow var(--mx-duration-fast) var(--mx-ease-out);
    }
    .control:focus-within { border-color: var(--mx-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--mx-accent) 25%, transparent); }
    :host([disabled]) .control, .control.off { opacity: 0.5; }
    input { flex: 1; min-width: 0; height: calc(var(--mx-control-md) - 2px); border: 0; outline: 0; padding: 0; background: transparent;
      color: var(--mx-text); font: inherit; font-size: var(--mx-field-size); font-variant-numeric: tabular-nums; text-align: end; }
    :host([size='sm']) input { height: calc(var(--mx-control-sm) - 2px); }
    :host([size='lg']) input { height: calc(var(--mx-control-lg) - 2px); }
    input::placeholder { color: var(--mx-text-faint); }
    input:focus-visible { box-shadow: none; }
    .cur { position: relative; display: inline-flex; align-items: center; flex: none; }
    select { appearance: none; border: 0; margin: 0; height: calc(var(--mx-control-md) - 8px); padding-block: 0; padding-inline: var(--mx-space-2) 20px;
      border-radius: var(--mx-radius-sm); background: var(--mx-surface-active); color: var(--mx-text-secondary); font: inherit;
      font-size: var(--mx-text-sm); font-weight: var(--mx-weight-medium); cursor: pointer; }
    select:hover { color: var(--mx-text); }
    select:focus-visible { outline: none; box-shadow: var(--mx-focus-ring); }
    .cur mx-icon { position: absolute; inset-inline-end: 4px; pointer-events: none; color: var(--mx-text-muted); }
    .code { padding-inline: var(--mx-space-2); font-size: var(--mx-text-sm); font-weight: var(--mx-weight-medium); color: var(--mx-text-secondary); }
    .error { color: var(--mx-danger); font-size: var(--mx-text-sm); }
  `];

  render() {
    const off = this.disabled || this.formDisabled;
    const names = (() => { try { return new Intl.DisplayNames(this.loc, { type: 'currency' }); } catch { return null; } })();
    const zero = formatMoney('0', this.loc, this.digits, true);
    return html`<div class="field">
      ${this.label ? html`<label id="${this.uid}-l" for="${this.uid}-in">${this.label}</label>` : nothing}
      <div class="control ${off ? 'off' : ''}" part="control">
        <input id="${this.uid}-in" part="input" inputmode="decimal" autocomplete="off" spellcheck="false" .value=${this.text}
          placeholder=${this.placeholder || zero} ?disabled=${off} ?required=${this.required}
          aria-invalid=${this.error || this.range() ? 'true' : 'false'} aria-label=${this.label ? nothing : this.placeholder || kitStrings.currency}
          aria-describedby="${this.uid}-c"
          @input=${this.onInput} @blur=${this.commit}
          @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') this.commit(); }} />
        ${this.currencies.length > 1
          ? html`<span class="cur"><select part="currency" id="${this.uid}-c" aria-label=${kitStrings.currency} .value=${this.code} ?disabled=${off} @change=${this.onCurrency}>
              ${this.currencies.map((c) => html`<option value=${c} ?selected=${c === this.code} title=${names?.of(c) ?? c}>${c}</option>`)}
            </select><mx-icon name="chevron-down" size="12"></mx-icon></span>`
          : html`<span class="code" part="currency" id="${this.uid}-c" title=${names?.of(this.code) ?? this.code}>${this.code}</span>`}
      </div>
      ${this.error ? html`<span class="error" role="alert">${this.error}</span>` : nothing}
    </div>`;
  }
}
define('mx-money-input', MxMoneyInput);

declare global {
  interface HTMLElementTagNameMap { 'mx-money-input': MxMoneyInput }
}
