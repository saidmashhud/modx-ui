import { css, html, nothing } from 'lit';
import { autofocusAllowed, base, define, directionOf, inlineStep, MxElement, validationAnchor, nextId, kitStrings } from './base.js';
import { FormControl } from './form-control.js';
import { fieldCss, FieldNote, requiredMark } from './field.js';
import { position } from './overlay.js';
import './icons.js';

const textCss = css`
  .control { display: flex; align-items: center; gap: var(--mx-space-2); padding: 0 var(--mx-space-4); color: var(--mx-text-muted); }
  :host([bare]) .control { padding: 0; }
  :host([disabled]) .control, .control.off { opacity: 0.5; }
  .control.ro { background: transparent; border-color: var(--mx-border); }
  input, textarea {
    flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--mx-text); caret-color: var(--mx-focus);
    font: inherit; font-size: var(--mx-field-size);
  }
  input { height: calc(var(--mx-control-md) - 2px); }
  :host([size='sm']) input { height: calc(var(--mx-control-sm) - 2px); }
  :host([size='lg']) input { height: calc(var(--mx-control-lg) - 2px); }
  input::placeholder, textarea::placeholder { color: var(--mx-text-faint); }
  input::-webkit-search-cancel-button { display: none; }
  /* The .control wrapper draws the focus state; the inner element must not add a second ring. */
  input:focus-visible, textarea:focus-visible { box-shadow: none; }
  .unit { flex: none; font-size: var(--mx-text-sm); color: var(--mx-text-muted); }
  .tool { position: relative; flex: none; display: inline-grid; place-items: center; width: 24px; height: 24px; margin-inline-end: -5px;
    border-radius: var(--mx-radius-sm); color: var(--mx-text-muted); cursor: pointer; }
  .tool:hover { background: var(--mx-surface-hover); color: var(--mx-text); }
  @media (pointer: coarse) { .tool::after { content: ''; position: absolute; inset: -11px -6px; } }
`;

/* ───────────── mx-input ───────────── */
export { autofocusAllowed };

/**
 * Text field. Form-associated: inside a <form> it submits `value` under `name`, blocks submission while `required`
 * and empty, follows a disabled <fieldset>, and resets to its `value` attribute.
 *
 * @tagname mx-input
 * @fires mx-input - Every keystroke; detail: the value.
 * @fires mx-change - Committed (native change); detail: the value.
 * @slot start - Before the text.
 * @slot end - After the text.
 * @csspart control - The bordered box.
 * @csspart input - The native <input>.
 */
export class MxInput extends MxElement {
  static formAssociated = true;
  static properties = {
    value: { type: String },
    name: { type: String, reflect: true },
    disabled: { type: Boolean, reflect: true },
    formDisabled: { state: true },
    label: { type: String },
    placeholder: { type: String },
    icon: { type: String },
    type: { type: String },
    error: { type: String },
    hint: { type: String },
    size: { type: String, reflect: true },
    required: { type: Boolean },
    readonly: { type: Boolean, reflect: true },
    maxlength: { type: Number },
    clearable: { type: Boolean },
    unit: { type: String },
    revealed: { state: true },
    bare: { type: Boolean, reflect: true },
    autofocus: { type: Boolean },
    autocomplete: { type: String },
    inputmode: { type: String },
    hostLabel: { type: String, attribute: 'aria-label' },
  };
  /** The host's `aria-label`, passed on to the native input. */
  declare hostLabel: string | null;
  /** Native autocomplete (default off). */
  declare autocomplete: string;
  /** Virtual keyboard hint (`decimal`, `numeric`, `email`…), forwarded to the native input. */
  declare inputmode: string;
  /** The text. */
  declare value: string;
  /** Visible label above the field (also its accessible name). */
  declare label: string;
  /** Placeholder (the accessible name when there is no label). */
  declare placeholder: string;
  /** Leading icon. */
  declare icon: string;
  /** Native input type (text, email, search, number…). */
  declare type: string;
  /** Error text under the field (`role="alert"`, `aria-invalid`). */
  declare error: string;
  /** A quiet line under the field (an error takes its place). */
  declare hint: string;
  /** sm, md (default) or lg. */
  declare size: 'sm' | 'md' | 'lg';
  /** Must not be empty (form validity); said under the field once the person has changed and left it, or tried to submit. */
  declare required: boolean;
  /** Shown and selectable, not editable. */
  declare readonly: boolean;
  /** Longest text the person can type. */
  declare maxlength: number | null;
  /** Show × while there is text (fires `mx-input` and `mx-change` with ''). */
  declare clearable: boolean;
  /** A unit after the text ("kg", "%"), read as part of the description. */
  declare unit: string;
  /** `type="password"` has a button that shows the text; this is its state. */
  declare revealed: boolean;
  /** No border or background (inline editing). */
  declare bare: boolean;
  /** Focus on first render (skipped on touch-only devices). */
  declare autofocus: boolean;
  /** Name the value is submitted under. */
  declare name: string;
  declare disabled: boolean;
  declare formDisabled: boolean;
  private inputId = nextId('in');
  private fc = new FormControl(this);
  private note = new FieldNote(this, () => (this.required && !this.value ? kitStrings.valueMissing : ''));

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.value = '';
    this.label = '';
    this.placeholder = '';
    this.icon = '';
    this.type = 'text';
    this.error = '';
    this.hint = '';
    this.size = 'md';
    this.required = false;
    this.readonly = false;
    this.maxlength = null;
    this.clearable = false;
    this.unit = '';
    this.revealed = false;
    this.bare = false;
    this.autofocus = false;
    this.autocomplete = 'off';
    this.name = '';
    this.disabled = false;
    this.formDisabled = false;
  }

  static styles = [base, fieldCss, textCss, css`:host { display: block; }`];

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
  formResetCallback() { this.value = this.getAttribute('value') ?? ''; this.note.reset(); }
  formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; }
  formStateRestoreCallback(state: unknown) { if (typeof state === 'string') this.value = state; }
  protected updated() {
    this.fc.sync({ value: this.value ?? '', missing: this.required && !this.value, message: kitStrings.valueMissing, anchor: this.renderRoot.querySelector('input') });
  }

  firstUpdated() {
    if (this.autofocus && autofocusAllowed()) requestAnimationFrame(() => this.focus());
  }

  /** Select the text. */
  select() {
    this.renderRoot.querySelector('input')?.select();
  }

  private set(v: string) {
    this.value = v;
    this.emit('mx-input', v);
    this.emit('mx-change', v);
    this.updateComplete.then(() => this.focus());
  }

  render() {
    const off = this.disabled || this.formDisabled;
    const password = this.type === 'password';
    const described = [this.unit ? `${this.inputId}-u` : '', this.note.describedBy === nothing ? '' : this.note.id].filter(Boolean).join(' ');
    return html`<div class="field">
      ${this.label ? html`<label for=${this.inputId}>${this.label}${requiredMark(this.required)}</label>` : nothing}
      <div class="control ${this.note.error ? 'bad' : ''} ${off ? 'off' : ''} ${this.readonly ? 'ro' : ''}" part="control">
        <slot name="start"></slot>${this.icon ? html`<mx-icon name=${this.icon}></mx-icon>` : nothing}
        <input id=${this.inputId} part="input" .value=${this.value} type=${password && this.revealed ? 'text' : this.type} placeholder=${this.placeholder} autocomplete=${this.autocomplete} inputmode=${this.inputmode || nothing}
          ?required=${this.required} ?disabled=${off} ?readonly=${this.readonly} maxlength=${this.maxlength ?? nothing} aria-invalid=${this.note.invalid}
          aria-describedby=${described || nothing} aria-label=${this.label || this.hostLabel || this.placeholder || nothing}
          @input=${(e: Event) => { this.value = (e.target as HTMLInputElement).value; this.emit('mx-input', this.value); }}
          @change=${() => this.emit('mx-change', this.value)} />
        ${this.unit ? html`<span class="unit" id="${this.inputId}-u">${this.unit}</span>` : nothing}
        ${this.clearable && this.value && !off && !this.readonly ? html`<button class="tool" part="clear" type="button" aria-label=${kitStrings.clear}
          @click=${() => this.set('')}><mx-icon name="x" size="13"></mx-icon></button>` : nothing}
        ${password && !off ? html`<button class="tool" part="reveal" type="button" aria-label=${kitStrings.showPassword} aria-pressed=${this.revealed ? 'true' : 'false'}
          @click=${() => { this.revealed = !this.revealed; }}><mx-icon name=${this.revealed ? 'eye-off' : 'eye'} size="14"></mx-icon></button>` : nothing}
        <slot name="end"></slot>
      </div>
      ${this.note.line()}
    </div>`;
  }
}
define('mx-input', MxInput);

/* ───────────── mx-textarea (auto-growing) ───────────── */
export interface MentionCandidate { id: string; label: string; hint?: string; color?: string }

/**
 * Auto-growing textarea. With `mentions` set, typing `@name` shows an inline suggestion list (focus stays in the
 * textarea; ↑/↓, Enter/Tab, Esc) and inserts the token `<@id>` that mx-markdown renders as a mention chip. The list is
 * drawn in the top layer, so a dialog does not cut it off. Form-associated, like mx-input.
 *
 * @tagname mx-textarea
 * @fires mx-input - Every keystroke and inserted mention; detail: the value.
 * @fires mx-change - Committed (native change); detail: the value.
 * @fires mx-blur - Focus left; detail: the value.
 * @csspart control - The bordered box.
 * @csspart textarea - The native <textarea>.
 */
export class MxTextarea extends MxElement {
  static formAssociated = true;
  static properties = {
    name: { type: String, reflect: true },
    disabled: { type: Boolean, reflect: true },
    required: { type: Boolean },
    error: { type: String },
    hint: { type: String },
    maxlength: { type: Number },
    maxRows: { type: Number, attribute: 'max-rows' },
    formDisabled: { state: true },
    value: { type: String },
    label: { type: String },
    placeholder: { type: String },
    bare: { type: Boolean, reflect: true },
    minRows: { type: Number, attribute: 'min-rows' },
    autofocus: { type: Boolean },
    mentions: { attribute: false },
    readonly: { type: Boolean, reflect: true },
    suggest: { state: true },
    hostLabel: { type: String, attribute: 'aria-label' },
  };
  /** Name the text is submitted under. */
  declare name: string;
  declare disabled: boolean;
  /** Must not be empty (form validity). */
  declare required: boolean;
  /** Error text under the field (`role="alert"`, `aria-invalid`). */
  declare error: string;
  /** A quiet line under the field (an error takes its place). */
  declare hint: string;
  /** Longest text the person can type. */
  declare maxlength: number | null;
  /** Rows after which it scrolls instead of growing (0: grows without end). */
  declare maxRows: number;
  declare formDisabled: boolean;
  /** The host's `aria-label`, passed on to the native textarea. */
  declare hostLabel: string | null;
  /** The text. */
  declare value: string;
  /** Shown but not editable (e.g. view-only access). */
  declare readonly: boolean;
  /** Visible label (also the accessible name). */
  declare label: string;
  /** Placeholder. */
  declare placeholder: string;
  /** No border or background. */
  declare bare: boolean;
  /** Rows before it starts growing. */
  declare minRows: number;
  /** Focus on first render (skipped on touch-only devices). */
  declare autofocus: boolean;
  /** `@` suggestions: `{ id, label, hint?, color? }[]`; null turns mentions off. */
  declare mentions: MentionCandidate[] | null;
  declare suggest: { query: string; start: number; active: number } | null;
  private inputId = nextId('ta');
  private listId = nextId('ml');
  private fc = new FormControl(this);
  private note = new FieldNote(this, () => (this.required && !this.value ? kitStrings.valueMissing : ''));

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.value = '';
    this.label = '';
    this.placeholder = '';
    this.bare = false;
    this.name = '';
    this.disabled = false;
    this.required = false;
    this.error = '';
    this.hint = '';
    this.maxlength = null;
    this.maxRows = 0;
    this.formDisabled = false;
    this.minRows = 3;
    this.autofocus = false;
    this.mentions = null;
    this.suggest = null;
  }

  static styles = [base, fieldCss, textCss, css`
    :host { display: block; }
    .control { padding: var(--mx-space-2) var(--mx-space-3); align-items: stretch; }
    textarea { resize: none; line-height: var(--mx-leading-normal); overflow: hidden; }
    .suggest {
      position: fixed; inset: auto; min-width: 220px; max-width: min(320px, calc(100vw - 16px)); border: 0; color: var(--mx-text);
      margin: 0; padding: 4px; list-style: none; background: var(--mx-surface-overlay); border-radius: var(--mx-radius-lg); box-shadow: var(--mx-shadow-popover);
    }
    .suggest li { display: flex; align-items: center; gap: var(--mx-space-2); height: var(--mx-control-md); padding: 0 var(--mx-space-2); border-radius: var(--mx-radius-md);
      font-size: var(--mx-text-md); color: var(--mx-text-secondary); cursor: pointer; }
    .suggest li[aria-selected='true'] { background: var(--mx-surface-active); color: var(--mx-text); }
    .suggest .dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
    .suggest .hint { margin-inline-start: auto; color: var(--mx-text-muted); font-size: var(--mx-text-sm); }
  `];

  private get ta(): HTMLTextAreaElement | null {
    return this.renderRoot.querySelector('textarea');
  }

  private grow(ta: HTMLTextAreaElement) {
    ta.style.height = 'auto';
    // a field in a closed dialog has no layout: it measures 0 and must not be pinned to that
    if (!ta.scrollHeight) return;
    let h = ta.scrollHeight;
    if (this.maxRows > 0) {
      const line = parseFloat(getComputedStyle(ta).lineHeight) || 20;
      h = Math.min(h, Math.ceil(line * Math.max(this.maxRows, this.minRows)));
    }
    ta.style.overflowY = h < ta.scrollHeight ? 'auto' : '';
    ta.style.height = `${h}px`;
  }

  /** Grow again when the width changes, which includes "was hidden, is shown now". */
  private sized?: ResizeObserver;
  private width = 0;
  private watchWidth() {
    const ta = this.ta;
    if (!ta || typeof ResizeObserver === 'undefined') return;
    this.sized ??= new ResizeObserver(([e]) => {
      const w = e!.contentRect.width;
      if (w !== this.width) { this.width = w; this.grow(e!.target as HTMLTextAreaElement); }
    });
    this.sized.observe(ta);
  }

  connectedCallback() {
    super.connectedCallback();
    this.watchWidth(); // moved in the document: observe again (the first time there is no textarea yet)
  }

  disconnectedCallback() {
    this.sized?.disconnect();
    super.disconnectedCallback();
  }

  firstUpdated() {
    if (this.autofocus && autofocusAllowed()) requestAnimationFrame(() => this.ta?.focus());
    this.watchWidth();
  }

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
  formResetCallback() { this.value = this.getAttribute('value') ?? ''; this.note.reset(); }
  formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; }
  formStateRestoreCallback(state: unknown) { if (typeof state === 'string') this.value = state; }

  updated() {
    const ta = this.ta;
    if (ta) this.grow(ta);
    this.fc.sync({ value: this.value ?? '', missing: this.required && !this.value, message: kitStrings.valueMissing, anchor: ta });
    const list = this.renderRoot.querySelector<HTMLElement>('.suggest');
    if (!list || !ta) return;
    if (!list.matches(':popover-open')) list.showPopover();
    position(list, this.renderRoot.querySelector<HTMLElement>('.control')!.getBoundingClientRect(), 'bottom-start');
  }

  private get candidates(): MentionCandidate[] {
    if (!this.suggest || !this.mentions) return [];
    const q = this.suggest.query.toLowerCase();
    return this.mentions.filter((m) => m.label.toLowerCase().split(/\s+/).some((w) => w.startsWith(q)) || m.label.toLowerCase().startsWith(q)).slice(0, 6);
  }

  private detect(ta: HTMLTextAreaElement) {
    if (!this.mentions) return;
    const before = ta.value.slice(0, ta.selectionStart);
    const m = /(^|\s)@([\p{L}\p{N}_.-]{0,24})$/u.exec(before);
    this.suggest = m ? { query: m[2]!, start: before.length - m[2]!.length - 1, active: 0 } : null;
  }

  private insert(c: MentionCandidate) {
    const ta = this.ta;
    if (!ta || !this.suggest) return;
    const end = ta.selectionStart;
    const token = `<@${c.id}> `;
    ta.setRangeText(token, this.suggest.start, end, 'end');
    this.value = ta.value;
    this.suggest = null;
    this.grow(ta);
    this.emit('mx-input', this.value);
  }

  private onKey(e: KeyboardEvent) {
    const list = this.candidates;
    if (!this.suggest || !list.length) return;
    const s = this.suggest;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : -1;
      this.suggest = { ...s, active: (s.active + d + list.length) % list.length };
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      this.insert(list[s.active]!);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.suggest = null;
    }
  }

  render() {
    const list = this.candidates;
    const open = !!this.suggest && list.length > 0;
    const off = this.disabled || this.formDisabled;
    return html`<div class="field">
      ${this.label ? html`<label for=${this.inputId}>${this.label}${requiredMark(this.required)}</label>` : nothing}
      <div class="control ${this.note.error ? 'bad' : ''} ${off ? 'off' : ''}" part="control">
        <textarea id=${this.inputId} part="textarea" ?readonly=${this.readonly} ?disabled=${off} ?required=${this.required} maxlength=${this.maxlength ?? nothing} rows=${this.minRows} .value=${this.value} placeholder=${this.placeholder}
          aria-label=${this.label || this.hostLabel || this.placeholder || nothing}
          aria-invalid=${this.note.invalid} aria-describedby=${this.note.describedBy}
          aria-autocomplete=${this.mentions ? 'list' : nothing}
          aria-controls=${open ? this.listId : nothing} aria-activedescendant=${open ? `${this.listId}-${this.suggest!.active}` : nothing}
          @keydown=${this.onKey}
          @input=${(e: Event) => {
            const ta = e.target as HTMLTextAreaElement;
            this.value = ta.value;
            this.grow(ta);
            this.detect(ta);
            this.emit('mx-input', this.value);
          }}
          @change=${() => this.emit('mx-change', this.value)}
          @blur=${() => { this.suggest = null; this.emit('mx-blur', this.value); }}></textarea>
      </div>
      ${this.note.line()}
      ${open ? html`<ul class="suggest" popover="manual" id=${this.listId} role="listbox" aria-label=${kitStrings.mention}>
        ${list.map((c, i) => html`<li role="option" id=${`${this.listId}-${i}`} aria-selected=${i === this.suggest!.active ? 'true' : 'false'}
          @mousedown=${(e: Event) => { e.preventDefault(); this.insert(c); }}>
          ${c.color ? html`<span class="dot" style="background:${c.color}"></span>` : nothing}${c.label}
          ${c.hint ? html`<span class="hint">${c.hint}</span>` : nothing}</li>`)}
      </ul>` : nothing}
    </div>`;
  }
}
define('mx-textarea', MxTextarea);

/* ───────────── mx-segmented ───────────── */
export interface SegmentOption { value: string; label: string; icon?: string }

/**
 * A segmented control: a radio group of options (`role="radiogroup"`), the kit's tabs-like switcher. ← / → (mirrored in RTL),
 * ↑ / ↓, Home / End move and pick; the checked option is the one Tab stop.
 *
 * @tagname mx-segmented
 * @fires mx-change - An option was picked; detail: its value.
 */
export class MxSegmented extends MxElement {
  static properties = { value: { type: String }, options: { attribute: false }, label: { type: String }, size: { type: String, reflect: true } };
  /** The checked option's value. */
  declare value: string;
  /** `{ value, label, icon? }[]`; with an icon the label becomes the accessible name (and hides with `collapse` on phones). */
  declare options: SegmentOption[];
  /** Accessible name of the group. */
  declare label: string;
  constructor() {
    super();
    this.value = '';
    this.options = [];
    this.label = '';
  }
  static styles = [base, css`
    :host { display: inline-flex; max-width: 100%; min-width: 0; }
    .group { display: inline-flex; padding: 2px; gap: 2px; border-radius: var(--mx-radius-full); background: var(--mx-fill);
      box-sizing: border-box; height: var(--mx-control-md); max-width: 100%; overflow-x: auto; scrollbar-width: none; position: relative; scroll-snap-type: inline proximity;
      --l: 0px; --r: 0px; mask-image: linear-gradient(to right, transparent, #000 var(--l), #000 calc(100% - var(--r)), transparent); }
    :host([size='sm']) .group { height: var(--mx-control-sm); }
    /* Touch: the strip scrolls, so it would clip a larger hit area drawn around an option; the control itself is one step taller. */
    @media (pointer: coarse) { .group { height: var(--mx-control-lg); } :host([size='sm']) .group { height: var(--mx-control-md); } button { min-width: 40px; justify-content: center; } }
    /* collapse: icon-only options on phones (label stays the accessible name) */
    @media (max-width: 720px) { :host([collapse]) .lbl { display: none; } }
    button {
      display: inline-flex; align-items: center; gap: 6px; height: 100%; padding: 0 var(--mx-space-3); box-sizing: border-box;
      border-radius: var(--mx-radius-full); color: var(--mx-text-muted); font-size: var(--mx-text-md); font-weight: var(--mx-weight-medium); cursor: pointer; white-space: nowrap;
      flex: none; -webkit-tap-highlight-color: transparent; scroll-snap-align: center;
      transition: background-color var(--mx-duration-color) var(--mx-ease-out), color var(--mx-duration-color) var(--mx-ease-out);
    }
    button:hover { color: var(--mx-text); }
    button[aria-checked='true'] { background: var(--mx-brand); color: var(--mx-on-brand); }
    /* inside the button: the strip scrolls and would cut a ring drawn around it */
    button:focus-visible { outline: 2px solid var(--mx-focus); outline-offset: -2px; box-shadow: none; }
    button[aria-checked='true']:focus-visible { outline-color: var(--mx-on-brand); outline-offset: -4px; }
    @media (forced-colors: active) { button[aria-checked='true'] { border: 1px solid Highlight; } }
  `];
  private pick(v: string) {
    this.value = v;
    this.emit('mx-change', v);
  }
  /** Radio-group keys: ←/→ (mirrored in RTL) and ↑/↓ move to the previous / next option and pick it, Home / End the first / last. */
  private onKey(e: KeyboardEvent) {
    const n = this.options.length;
    if (!n) return;
    const i = this.options.findIndex((o) => o.value === this.value);
    let to: number;
    if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = n - 1;
    else {
      const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : inlineStep(e.key, directionOf(this));
      if (!d) return;
      to = i < 0 ? (d > 0 ? 0 : n - 1) : (i + d + n) % n;
    }
    e.preventDefault();
    const next = this.options[to];
    if (next && next.value !== this.value) this.pick(next.value);
    this.updateComplete.then(() => (this.renderRoot.querySelector('[tabindex="0"]') as HTMLElement | null)?.focus());
  }
  /** When the options don't fit (a scrolling strip on phones), keep the chosen one in view (either direction). */
  protected updated(changed: Map<string, unknown>) {
    this.fade();
    if (!changed.has('value') && !changed.has('options')) return;
    const g = this.renderRoot.querySelector<HTMLElement>('.group');
    const b = g?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!g || !b || g.scrollWidth <= g.clientWidth) return;
    const pad = 16;
    const gr = g.getBoundingClientRect(), br = b.getBoundingClientRect();
    if (br.left < gr.left + pad) g.scrollLeft -= gr.left + pad - br.left;
    else if (br.right > gr.right - pad) g.scrollLeft += br.right - (gr.right - pad);
  }

  /** Fade the ends that have more to scroll to. */
  private fade = () => {
    const g = this.renderRoot.querySelector<HTMLElement>('.group');
    if (!g) return;
    const more = g.scrollWidth - g.clientWidth, at = Math.abs(g.scrollLeft), rtl = directionOf(this) === 'rtl';
    const start = at > 1 ? '20px' : '0px', end = more - at > 1 ? '20px' : '0px';
    g.style.setProperty('--l', rtl ? end : start);
    g.style.setProperty('--r', rtl ? start : end);
  };
  private sized?: ResizeObserver;
  connectedCallback() {
    super.connectedCallback();
    if (typeof ResizeObserver !== 'undefined') (this.sized ??= new ResizeObserver(() => this.fade())).observe(this);
  }
  disconnectedCallback() {
    this.sized?.disconnect();
    super.disconnectedCallback();
  }

  render() {
    /* roving tabindex: the checked option, or the first one while none is (else the group is unreachable by Tab) */
    const tabbable = this.options.some((o) => o.value === this.value) ? this.value : this.options[0]?.value;
    return html`<div class="group" role="radiogroup" aria-label=${this.label || nothing} @keydown=${this.onKey} @scroll=${this.fade}>
      ${this.options.map((o) => html`<button role="radio" aria-checked=${o.value === this.value ? 'true' : 'false'}
        tabindex=${o.value === tabbable ? 0 : -1} @click=${() => this.pick(o.value)} aria-label=${o.icon ? o.label : nothing} title=${o.icon ? o.label : nothing}>
        ${o.icon ? html`<mx-icon name=${o.icon} size="14"></mx-icon>` : nothing}<span class="lbl">${o.label}</span></button>`)}
    </div>`;
  }
}
define('mx-segmented', MxSegmented);

declare global {
  interface HTMLElementTagNameMap { 'mx-input': MxInput; 'mx-textarea': MxTextarea; 'mx-segmented': MxSegmented; 'mx-switch': MxSwitch }
}

/**
 * On/off switch (`role="switch"`). Label goes in the default slot; emits `mx-change` with the new boolean.
 * Form-associated like a checkbox: submits `value` (default "on") under `name` while checked, nothing otherwise;
 * `required` means it must be on; resets to its `checked` attribute as first rendered.
 *
 * @tagname mx-switch
 * @fires mx-change - Toggled; detail: the new `checked`.
 * @slot - The label, after the switch.
 */
export class MxSwitch extends MxElement {
  static formAssociated = true;
  static properties = {
    checked: { type: Boolean, reflect: true }, disabled: { type: Boolean, reflect: true },
    name: { type: String, reflect: true }, value: { type: String }, required: { type: Boolean, reflect: true },
    formDisabled: { state: true },
    hostLabel: { type: String, attribute: 'aria-label' },
  };
  /** The host's `aria-label`, passed on to the inner switch. */
  declare hostLabel: string | null;
  /** On. */
  declare checked: boolean;
  /** Cannot be toggled. */
  declare disabled: boolean;
  /** Name the value is submitted under. */
  declare name: string;
  /** Submitted while on (default "on"). */
  declare value: string;
  /** Must be on (form validity). */
  declare required: boolean;
  declare formDisabled: boolean;
  private fc = new FormControl(this);
  private defaultChecked: boolean | null = null;
  constructor() {
    super();
    this.checked = false;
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
  formResetCallback() { this.checked = this.defaultChecked ?? false; }
  formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; }
  formStateRestoreCallback(state: unknown) { if (state === 'on' || state === 'off') this.checked = state === 'on'; }
  protected updated() {
    this.fc.sync({
      value: this.checked ? this.value || 'on' : null, state: this.checked ? 'on' : 'off',
      missing: this.required && !this.checked, message: kitStrings.valueMissing, anchor: this.renderRoot.querySelector<HTMLElement>('.mx-vanchor'),
    });
  }
  static styles = [base, css`
    /* Never stretch in grid/flex parents: the hit area must be exactly the visible control. */
    :host { display: inline-flex; width: fit-content; justify-self: start; align-self: center; }
    button { display: inline-flex; align-items: center; gap: var(--mx-space-2); cursor: pointer; font-size: var(--mx-text-md); color: var(--mx-text-secondary); }
    :host([disabled]) button, button[aria-disabled='true'] { cursor: not-allowed; opacity: 0.55; }
    .track { position: relative; width: 38px; height: 22px; flex: none; border-radius: 11px; background: var(--mx-fill-active);
      box-shadow: inset 0 0 0 1px transparent; transition: background-color var(--mx-duration-color) var(--mx-ease-out), box-shadow var(--mx-duration-color) var(--mx-ease-out); }
    .thumb { position: absolute; top: 2px; inset-inline-start: 2px; width: 18px; height: 18px; border-radius: 50%; background: var(--mx-text-muted);
      transition: transform var(--mx-duration-base) var(--mx-ease-out), background-color var(--mx-duration-color) var(--mx-ease-out); }
    button:not([aria-disabled='true']):hover .track { background: var(--mx-fill-active); }
    button:not([aria-disabled='true']):hover .thumb { background: var(--mx-text); }
    :host([checked]) .track { background: var(--mx-accent); box-shadow: inset 0 0 0 1px var(--mx-accent-edge); }
    :host([checked]) button:not([aria-disabled='true']):hover .track { background: var(--mx-accent-hover); box-shadow: inset 0 0 0 1px var(--mx-accent-edge); }
    :host([checked]) button .thumb, :host([checked]) button:not([aria-disabled='true']):hover .thumb { transform: translateX(16px); background: var(--mx-on-accent); }
    :host([checked]:dir(rtl)) button .thumb, :host([checked]:dir(rtl)) button:not([aria-disabled='true']):hover .thumb { transform: translateX(-16px); }
    /* touch: 44 px to hit, whatever the row looks like */
    @media (pointer: coarse) { button { position: relative; } button::after { content: ''; position: absolute; inset: -13px -4px; } }
    @media (forced-colors: active) { .track { border: 1px solid ButtonText; } .thumb { background: ButtonText; } :host([checked]) .track { background: Highlight; } }
    /* one ring, around the track (as mx-checkbox draws it around the box) */
    button:focus-visible { outline: none; box-shadow: none; }
    button:focus-visible .track { outline: 2px solid transparent; outline-offset: 2px; box-shadow: var(--mx-focus-ring); }
  `];
  private toggle() {
    if (this.disabled || this.formDisabled) return;
    this.checked = !this.checked;
    this.emit('mx-change', this.checked);
  }
  render() {
    return html`<button role="switch" aria-checked=${this.checked ? 'true' : 'false'} aria-disabled=${this.disabled || this.formDisabled ? 'true' : 'false'}
      aria-required=${this.required ? 'true' : nothing} aria-label=${this.hostLabel || nothing} @click=${this.toggle}>
      <span class="track">${validationAnchor}<span class="thumb"></span></span><slot></slot></button>`;
  }
}
define('mx-switch', MxSwitch);
