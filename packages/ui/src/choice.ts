import { css, html, nothing } from 'lit';
import { base, define, directionOf, inlineStep, kitStrings, MxElement, validationAnchor, nextId } from './base.js';
import { FormControl } from './form-control.js';
import './icons.js';

/* The box and dot share one look: 16 px, the field border, the accent when on. */
const choiceCss = css`
  :host { display: inline-flex; width: fit-content; max-width: 100%; vertical-align: middle; }
  .row { display: inline-flex; align-items: flex-start; gap: var(--mx-space-2); cursor: pointer; font-size: var(--mx-text-md);
    color: var(--mx-text-secondary); line-height: var(--mx-leading-normal); -webkit-tap-highlight-color: transparent; border-radius: var(--mx-radius-sm); }
  .row:focus-visible { outline: none; box-shadow: none; }
  .row:focus-visible .mark { outline: 2px solid transparent; outline-offset: 2px; box-shadow: var(--mx-focus-ring); }
  .mark { position: relative; flex: none; display: inline-grid; place-items: center; width: 16px; height: 16px; margin-block-start: calc((1lh - 16px) / 2);
    border: 1px solid var(--mx-border-control); background: var(--mx-surface-control); color: var(--mx-on-accent);
    transition: background-color var(--mx-duration-color) var(--mx-ease-out), border-color var(--mx-duration-color) var(--mx-ease-out); }
  .row:hover .mark { border-color: var(--mx-text-muted); }
  .label:empty, .label[hidden] { display: none; }
  :host([disabled]) .row, .row[aria-disabled='true'] { cursor: not-allowed; opacity: 0.55; }
  /* touch: the whole row is at least 44 px tall without changing the look */
  @media (pointer: coarse) { .row { min-height: 44px; align-items: center; } .mark { margin-block-start: 0; } }
`;

/* ───────────── mx-checkbox ───────────── */

/**
 * Checkbox (`role="checkbox"`, WAI-ARIA APG): Space toggles, the label in the default slot is part of the hit area.
 * `indeterminate` shows a dash and `aria-checked="mixed"` (a "select all" over a partly chosen list); a click then
 * checks it and clears `indeterminate`, as a native checkbox does.
 * Form-associated: submits `value` (default "on") under `name` while checked, nothing otherwise; `required` means it
 * must be checked; reset returns to the `checked` attribute as first rendered; a disabled <fieldset> disables it.
 *
 * @tagname mx-checkbox
 * @fires mx-change - Toggled by the person; detail: the new `checked`.
 * @slot - The label.
 * @csspart box - The square mark.
 */
export class MxCheckbox extends MxElement {
  static formAssociated = true;
  static properties = {
    checked: { type: Boolean, reflect: true },
    label: { type: String },
    indeterminate: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    name: { type: String, reflect: true },
    value: { type: String },
    required: { type: Boolean, reflect: true },
    formDisabled: { state: true },
  };
  /** Checked. */
  declare checked: boolean;
  /** Accessible name of a box with no visible text (a table's "select row"). */
  declare label: string;
  /** Partly checked: a dash, `aria-checked="mixed"` (wins over `checked` for display). */
  declare indeterminate: boolean;
  /** Cannot be toggled. */
  declare disabled: boolean;
  /** Name the value is submitted under. */
  declare name: string;
  /** Submitted while checked (default "on"). */
  declare value: string;
  /** Must be checked (form validity). */
  declare required: boolean;
  declare formDisabled: boolean;
  private fc = new FormControl(this);
  private defaultChecked: boolean | null = null;

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.checked = false;
    this.label = '';
    this.indeterminate = false;
    this.disabled = false;
    this.name = '';
    this.value = 'on';
    this.required = false;
    this.formDisabled = false;
  }

  connectedCallback() {
    super.connectedCallback();
    this.defaultChecked ??= this.hasAttribute('checked');
  }

  /* ── form participation ── */
  /** The form the control belongs to (its `form` attribute or nearest <form>). */
  get form(): HTMLFormElement | null { return this.fc.form; }
  /** Validity state (`valueMissing` while required and unchecked). */
  get validity(): ValidityState | undefined { return this.fc.validity; }
  /** The message the browser would show (`kitStrings.valueMissing`). */
  get validationMessage(): string { return this.fc.validationMessage; }
  /** True when valid; fires `invalid` otherwise, like native fields. */
  checkValidity(): boolean { return this.fc.checkValidity(); }
  /** As checkValidity(), and shows the browser's message at the field. */
  reportValidity(): boolean { return this.fc.reportValidity(); }
  formResetCallback() { this.checked = this.defaultChecked ?? false; }
  formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; }
  formStateRestoreCallback(state: unknown) { if (state === 'on' || state === 'off') this.checked = state === 'on'; }
  protected updated() {
    this.fc.sync({
      value: this.checked ? this.value || 'on' : null, state: this.checked ? 'on' : 'off',
      missing: this.required && !this.checked, message: kitStrings.valueMissing, anchor: this.renderRoot.querySelector<HTMLElement>('.mx-vanchor'),
    });
  }
  private get off(): boolean { return this.disabled || this.formDisabled; }

  static styles = [base, choiceCss, css`
    .mark { border-radius: var(--mx-radius-sm); }
    :host([checked]) .mark, :host([indeterminate]) .mark { background: var(--mx-accent); border-color: var(--mx-accent); }
  `];

  /** Toggle as a click would (checks an indeterminate box). */
  toggle() {
    if (this.off) return;
    this.checked = this.indeterminate ? true : !this.checked;
    this.indeterminate = false;
    this.emit('mx-change', this.checked);
  }

  private onKey(e: KeyboardEvent) {
    if (e.key !== ' ') return;
    e.preventDefault();
    this.toggle();
  }

  render() {
    const state = this.indeterminate ? 'mixed' : this.checked ? 'true' : 'false';
    return html`<span class="row" role="checkbox" aria-label=${this.label || nothing} tabindex=${this.off ? -1 : 0} aria-checked=${state}
      aria-disabled=${this.off ? 'true' : 'false'} aria-required=${this.required ? 'true' : nothing}
      @click=${() => this.toggle()} @keydown=${this.onKey}>
      <span class="mark" part="box">${validationAnchor}${this.indeterminate ? html`<mx-icon name="minus" size="12"></mx-icon>`
        : this.checked ? html`<mx-icon name="check" size="12"></mx-icon>` : nothing}</span><span class="label" ?hidden=${!!this.label}><slot></slot></span></span>`;
  }
}
define('mx-checkbox', MxCheckbox);

/* ───────────── mx-radio / mx-radio-group ───────────── */

/**
 * One option of an `mx-radio-group` (`role="radio"`). The group owns the value, the keyboard and the form; a radio
 * outside a group does nothing on its own.
 *
 * @tagname mx-radio
 * @slot - The label.
 * @csspart dot - The round mark.
 */
export class MxRadio extends MxElement {
  static properties = {
    value: { type: String, reflect: true },
    checked: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    tabStop: { state: true },
    groupDisabled: { state: true },
  };
  /** The value the group takes when this radio is chosen. */
  declare value: string;
  /** Chosen (set by the group from its `value`). */
  declare checked: boolean;
  /** Cannot be chosen; skipped by the arrow keys. */
  declare disabled: boolean;
  declare tabStop: boolean;
  declare groupDisabled: boolean;

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.value = '';
    this.checked = false;
    this.disabled = false;
    this.tabStop = false;
    this.groupDisabled = false;
  }

  static styles = [base, choiceCss, css`
    .mark { border-radius: 50%; }
    .mark::after { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--mx-on-accent); transform: scale(0);
      transition: transform var(--mx-duration-fast) var(--mx-ease-out); }
    :host([checked]) .mark { background: var(--mx-accent); border-color: var(--mx-accent); box-shadow: inset 0 0 0 1px var(--mx-accent-edge); }
    :host([checked]) .mark::after { transform: none; }
  `];

  /** Disabled itself or through its group. */
  get off(): boolean { return this.disabled || this.groupDisabled; }

  /** Focus the radio. */
  focus(opts?: FocusOptions) { this.renderRoot.querySelector<HTMLElement>('.row')?.focus(opts); }

  render() {
    return html`<span class="row" role="radio" tabindex=${this.tabStop && !this.off ? 0 : -1} aria-checked=${this.checked ? 'true' : 'false'}
      aria-disabled=${this.off ? 'true' : 'false'}><span class="mark" part="dot"></span><span class="label"><slot></slot></span></span>`;
  }
}
define('mx-radio', MxRadio);

/**
 * A group of `mx-radio` children (`role="radiogroup"`, WAI-ARIA APG radio group): one Tab stop — the checked radio,
 * or the first enabled one while none is; ↑ / ↓ and ← / → (mirrored in RTL) move to the next enabled radio and
 * check it, wrapping; Space checks the focused one. Click a radio or its label to choose it.
 * Form-associated: submits `value` under `name` (nothing while none is chosen), `required` blocks submission until
 * one is chosen, reset returns to the `value` attribute, a disabled <fieldset> disables it.
 *
 * @tagname mx-radio-group
 * @fires mx-change - The person chose a radio; detail: its value.
 * @slot - The `mx-radio` elements (other content is laid out with them).
 * @csspart group - The element with `role="radiogroup"`.
 */
export class MxRadioGroup extends MxElement {
  static formAssociated = true;
  static properties = {
    value: { type: String },
    name: { type: String, reflect: true },
    label: { type: String },
    required: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    orientation: { type: String, reflect: true },
    formDisabled: { state: true },
  };
  /** The checked radio's value ('' when none is). */
  declare value: string;
  /** Name the value is submitted under. */
  declare name: string;
  /** Visible label above the radios (also the group's accessible name). */
  declare label: string;
  /** A radio must be chosen (form validity). */
  declare required: boolean;
  /** Every radio is disabled. */
  declare disabled: boolean;
  /** vertical (default) or horizontal layout; the arrow keys work both ways in either. */
  declare orientation: 'vertical' | 'horizontal';
  declare formDisabled: boolean;
  private fc = new FormControl(this);
  private uid = nextId('rg');
  private seeded = false;

  constructor() {
    super();
    this.value = '';
    this.name = '';
    this.label = '';
    this.required = false;
    this.disabled = false;
    this.orientation = 'vertical';
    this.formDisabled = false;
  }

  static styles = [base, css`
    :host { display: block; }
    .group { display: flex; flex-direction: column; gap: var(--mx-space-2); }
    :host([orientation='horizontal']) .group { flex-direction: row; flex-wrap: wrap; column-gap: var(--mx-space-4); }
    .lbl { display: block; margin-block-end: var(--mx-space-2); font-size: var(--mx-text-sm); color: var(--mx-text-muted); font-weight: var(--mx-weight-medium); }
  `];

  /* ── form participation ── */
  /** The form the control belongs to (its `form` attribute or nearest <form>). */
  get form(): HTMLFormElement | null { return this.fc.form; }
  /** Validity state (`valueMissing` while required and nothing is chosen). */
  get validity(): ValidityState | undefined { return this.fc.validity; }
  /** The message the browser would show (`kitStrings.valueMissing`). */
  get validationMessage(): string { return this.fc.validationMessage; }
  /** True when valid; fires `invalid` otherwise, like native fields. */
  checkValidity(): boolean { return this.fc.checkValidity(); }
  /** As checkValidity(), and shows the browser's message at the field. */
  reportValidity(): boolean { return this.fc.reportValidity(); }
  formResetCallback() { this.value = this.getAttribute('value') ?? ''; }
  formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; }
  formStateRestoreCallback(state: unknown) { if (typeof state === 'string') this.value = state; }

  /** The `mx-radio` children, in order. */
  get radios(): MxRadio[] {
    return [...this.querySelectorAll<MxRadio>('mx-radio')].filter((r) => r.closest('mx-radio-group') === this);
  }

  /** Checked state, the roving tab stop and the group's disabled state onto the radios. */
  private syncRadios() {
    const radios = this.radios;
    /* <mx-radio checked> in the markup picks the value while the group has none */
    if (!this.seeded && radios.length) {
      this.seeded = true;
      const pre = radios.find((r) => r.hasAttribute('checked'));
      if (!this.value && pre) { this.value = pre.value; if (!this.hasAttribute('value')) this.setAttribute('value', pre.value); }
    }
    const off = this.disabled || this.formDisabled;
    const chosen = radios.find((r) => r.value === this.value && !r.disabled);
    const stop = chosen ?? radios.find((r) => !r.disabled);
    for (const r of radios) {
      r.checked = r === chosen;
      r.tabStop = r === stop;
      r.groupDisabled = off;
    }
  }

  protected updated() {
    this.syncRadios();
    const has = this.radios.some((r) => r.value === this.value);
    this.fc.sync({
      value: has ? this.value : null, missing: this.required && !has, message: kitStrings.valueMissing, anchor: this.radios[0] ?? null,
    });
  }

  private choose(r: MxRadio, focus: boolean) {
    if (r.off) return;
    if (focus) r.focus();
    if (r.value === this.value) return;
    this.value = r.value;
    this.emit('mx-change', this.value);
  }

  private radioOf(e: Event): MxRadio | undefined {
    return e.composedPath().find((n): n is MxRadio => n instanceof MxRadio && this.radios.includes(n));
  }

  private onClick(e: MouseEvent) {
    const r = this.radioOf(e);
    if (r) this.choose(r, true);
  }

  private onKey(e: KeyboardEvent) {
    const r = this.radioOf(e);
    if (!r) return;
    if (e.key === ' ') { e.preventDefault(); this.choose(r, false); return; }
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : inlineStep(e.key, directionOf(this));
    if (!d) return;
    e.preventDefault();
    const list = this.radios.filter((x) => !x.off);
    const i = list.indexOf(r);
    const next = list[(i + d + list.length) % list.length];
    if (next) this.choose(next, true);
  }

  render() {
    return html`${this.label ? html`<span class="lbl" id="${this.uid}-l">${this.label}</span>` : nothing}
      <div class="group" part="group" role="radiogroup" aria-labelledby=${this.label ? `${this.uid}-l` : nothing}
        aria-required=${this.required ? 'true' : nothing} aria-disabled=${this.disabled || this.formDisabled ? 'true' : nothing}
        @click=${this.onClick} @keydown=${this.onKey}><slot @slotchange=${() => this.syncRadios()}></slot></div>`;
  }
}
define('mx-radio-group', MxRadioGroup);

declare global {
  interface HTMLElementTagNameMap { 'mx-checkbox': MxCheckbox; 'mx-radio': MxRadio; 'mx-radio-group': MxRadioGroup }
}
