import { css, html, nothing } from 'lit';
import { base, define, MxElement, spinner } from './base.js';
import { FormControl } from './form-control.js';
import './icons.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

/**
 * Button. The primary variant is the call to action: solid accent fill.
 * Renders a native <button> inside the shadow root. Form-associated: `type="submit"` submits and `type="reset"`
 * resets the form the button belongs to (its `form` attribute or nearest <form>, through ElementInternals; the
 * nearest <form> where ElementInternals is missing). A disabled <fieldset> disables it.
 *
 * @tagname mx-button
 * @fires click - Native click (not fired while disabled or loading).
 * @slot - The label.
 * @csspart button - The native <button>.
 */
export class MxButton extends MxElement {
  static formAssociated = true;
  static properties = {
    formDisabled: { state: true },
    description: { type: String, attribute: 'aria-description' },
    variant: { type: String, reflect: true },
    size: { type: String, reflect: true },
    icon: { type: String },
    iconEnd: { type: String, attribute: 'icon-end' },
    disabled: { type: Boolean, reflect: true },
    loading: { type: Boolean, reflect: true },
    type: { type: String },
    label: { type: String },
    pressed: { type: Boolean, reflect: true },
    toggle: { type: Boolean },
    solid: { type: Boolean, reflect: true },
    iconOnly: { type: Boolean, reflect: true, attribute: 'icon-only' },
    collapse: { type: Boolean, reflect: true },
    arrow: { type: Boolean, reflect: true },
    hostLabel: { type: String, attribute: 'aria-label' },
    hostPressed: { type: String, attribute: 'aria-pressed' },
    expanded: { type: String, attribute: 'aria-expanded' },
    haspopup: { type: String, attribute: 'aria-haspopup' },
  };
  /** primary (the call to action), secondary, ghost or danger. */
  declare variant: ButtonVariant;
  /** sm, md (default), lg (as tall as a large field) or xl (a landing page's call to action). */
  declare size: 'sm' | 'md' | 'lg' | 'xl';
  /** Icon before the label (an `ICONS` name). */
  declare icon: string;
  /** Icon after the label. */
  declare iconEnd: string;
  /** Not clickable, dimmed. */
  declare disabled: boolean;
  /** Shows a spinner, not clickable, `aria-busy`. */
  declare loading: boolean;
  /** button (default), submit or reset — submit / reset act on the button's form. */
  declare type: 'button' | 'submit' | 'reset';
  declare formDisabled: boolean;
  /** The host's `aria-description` (an mx-tooltip around the button sets it), passed on to the focusable inner button. */
  declare description: string;
  /** The host's `aria-label`, `aria-pressed`, `aria-expanded` and `aria-haspopup`: passed on to the inner button. */
  declare hostLabel: string | null;
  declare hostPressed: string | null;
  declare expanded: string | null;
  declare haspopup: string | null;
  private fc = new FormControl(this);
  /** Accessible name for an icon-only button (also its tooltip, unless an mx-tooltip explains it). */
  declare label: string;
  /** Toggle state (`aria-pressed`). */
  declare pressed: boolean;
  /** The button switches something on and off: says `aria-pressed="false"` while not `pressed`. */
  declare toggle: boolean;
  /** With `variant="danger"`: filled, for the button that goes through with it. */
  declare solid: boolean;
  /** A square button with only its icon; give it a `label`. */
  declare iconOnly: boolean;
  /** `icon-only` on phones: the text is hidden and stays the accessible name. */
  declare collapse: boolean;
  /** A circle with an arrow after the button: the main step forward (one per screen). */
  declare arrow: boolean;

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.variant = 'secondary';
    this.size = 'md';
    this.icon = '';
    this.iconEnd = '';
    this.disabled = false;
    this.loading = false;
    this.type = 'button';
    this.label = '';
    this.pressed = false;
    this.toggle = false;
    this.solid = false;
    this.iconOnly = false;
    this.collapse = false;
    this.arrow = false;
    this.formDisabled = false;
  }

  /** The form this button submits or resets. */
  get form(): HTMLFormElement | null { return this.fc.form ?? this.closest('form'); }
  formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; }

  static styles = [base, spinner, css`
    :host { display: inline-flex; --fg: var(--mx-text); }
    button {
      display: inline-flex; align-items: center; justify-content: center; gap: var(--mx-space-2);
      height: var(--mx-control-md); padding: 0 var(--mx-space-4); border-radius: var(--mx-radius-full);
      border: 1px solid transparent; background: var(--mx-fill); background-clip: border-box; color: var(--fg);
      font-size: var(--mx-text-base); font-weight: var(--mx-weight-medium); letter-spacing: -0.01em; white-space: nowrap;
      cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; width: 100%; position: relative;
      transition: background-color var(--mx-duration-color) var(--mx-ease-out), border-color var(--mx-duration-color) var(--mx-ease-out), color var(--mx-duration-color) var(--mx-ease-out);
    }
    button:hover { background: var(--mx-fill-hover); }
    button:active { background: var(--mx-fill-active); }
    @media (prefers-reduced-motion: no-preference) { button:active { scale: 0.98; } }
    :host([pressed]) button { background: var(--mx-fill-active); }

    :host([variant='primary']) { --fg: var(--mx-on-accent); }
    :host([variant='primary']) button { background: var(--mx-accent); border-color: transparent; }
    :host([variant='primary']) ::slotted(mx-kbd), :host([variant='danger'][solid]) ::slotted(mx-kbd) { --mx-kbd-bg: color-mix(in srgb, currentColor 16%, transparent); --mx-kbd-border: transparent; --mx-kbd-text: inherit; }
    :host([variant='primary']) button:hover { background: var(--mx-accent-hover); }
    :host([variant='primary']) button:active { background: var(--mx-accent-pressed); }

    :host([variant='ghost']) { --fg: var(--mx-text-muted); }
    :host([variant='ghost'][pressed]), :host([variant='ghost']:hover) { --fg: var(--mx-text); }
    :host([variant='ghost']) button { background: transparent; border-color: transparent; }
    :host([variant='ghost']) button:hover { background: var(--mx-surface-hover); }
    :host([variant='ghost']) button:active, :host([variant='ghost'][pressed]) button { background: var(--mx-surface-active); }

    :host([variant='danger']) { --fg: var(--mx-danger-text); }
    :host([variant='danger']) button { background: var(--mx-danger-subtle); }
    /* hover: a faint wash, and the text a step towards --mx-text so it keeps 4.5:1 on the wash (both themes) */
    :host([variant='danger']:hover) { --fg: color-mix(in oklab, var(--mx-danger-text) 85%, var(--mx-text)); }
    :host([variant='danger']) button:hover { background: color-mix(in oklab, var(--mx-danger) 18%, transparent); }
    :host([variant='danger'][solid]) { --fg: var(--mx-on-danger); }
    :host([variant='danger'][solid]) button { background: var(--mx-danger-fill); border-color: transparent; }
    :host([variant='danger'][solid]) button:hover { background: color-mix(in oklab, var(--mx-danger-fill) 88%, #000); }

    :host([size='sm']) button { height: var(--mx-control-sm); padding: 0 var(--mx-space-3); font-size: var(--mx-text-md); gap: 6px; }
    :host([size='lg']) button { height: var(--mx-control-lg); padding: 0 var(--mx-space-6); font-size: var(--mx-text-lg); letter-spacing: -0.015em; }
    @media (prefers-contrast: more) { button { border-color: var(--mx-border-control); } }
    :host([size='xl']) button {
      height: var(--mx-control-xl); padding: 0 var(--mx-space-8); font-size: var(--mx-text-lg); letter-spacing: -0.01em;
    }
    /* arrow: a circle of the same colour touching the pill, for the one step forward on a page */
    :host([arrow]) { --side: var(--mx-control-md); margin-inline-end: var(--side); }
    :host([arrow][size='sm']) { --side: var(--mx-control-sm); }
    :host([arrow][size='lg']) { --side: var(--mx-control-lg); }
    :host([arrow][size='xl']) { --side: var(--mx-control-xl); }
    .go { position: absolute; inset-block: -1px; inset-inline-start: 100%; width: var(--side); display: grid; place-items: center; border-radius: 50%; background: inherit; border: inherit; }
    /* the neck between the pill and the circle: one shape, not two that touch */
    .go::before { content: ''; position: absolute; inset-block: 35%; inset-inline: calc(var(--side) * -0.22) auto; width: calc(var(--side) * 0.44); background: inherit; }
    .go mx-icon { position: relative; transition: transform var(--mx-duration-base) var(--mx-ease-out); }
    button:hover .go mx-icon { transform: translate(2px, -2px); }
    :host(:dir(rtl)) .go mx-icon { scale: -1 1; }
    .text { display: contents; }
    :host([icon-only]) button { padding: 0; width: var(--mx-control-md); }
    :host([icon-only][size='sm']) button { width: var(--mx-control-sm); }
    :host([icon-only][size='lg']) button { width: var(--mx-control-lg); }
    /* collapse: label hidden on phones (kept as the accessible name), icon-only look */
    @media (max-width: 720px) {
      :host([collapse]) button { padding: 0; width: var(--mx-control-md); }
      :host([collapse][size='sm']) button { width: var(--mx-control-sm); }
      /* clipped, not display: none: the text keeps naming the button */
      :host([collapse]) .text { display: block; position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    }

    /* Touch: the hit area grows to at least 44 × 44 px around small buttons without changing how they look. */
    @media (pointer: coarse) {
      button::after { content: ''; position: absolute; inset: min(0px, calc((var(--mx-control-md) - 44px) / 2)); }
      :host([size='sm']) button::after { inset: min(0px, calc((var(--mx-control-sm) - 44px) / 2)); }
    }

    :host([disabled]) button, :host([loading]) button { opacity: 0.5; cursor: default; pointer-events: none; }
    /* loading: the label stays in place (and in the name), invisible, so the button keeps its width */
    :host([loading]) button { color: transparent; }
    :host([loading]) ::slotted(*) { opacity: 0; }
    .spinner { position: absolute; inset: 0; margin: auto; width: 14px; height: 14px; color: var(--fg); }
    ::slotted(mx-kbd) { margin-inline-start: var(--mx-space-1); }
  `];

  private onClick(e: MouseEvent) {
    if (this.disabled || this.loading || this.formDisabled) {
      e.stopImmediatePropagation();
      return;
    }
    if (this.type === 'submit') this.form?.requestSubmit();
    else if (this.type === 'reset') this.form?.reset();
  }

  render() {
    return html`<button
      part="button"
      type="button"
      ?disabled=${this.disabled || this.formDisabled}
      aria-busy=${this.loading ? 'true' : 'false'}
      aria-pressed=${this.pressed ? 'true' : this.hostPressed || (this.toggle ? 'false' : nothing)}
      title=${this.iconOnly && !this.description && !this.closest('mx-tooltip') ? this.label || this.hostLabel || nothing : nothing}
      aria-expanded=${this.expanded || nothing}
      aria-haspopup=${this.haspopup || nothing}
      aria-label=${this.label || this.hostLabel || nothing}
      aria-description=${this.description || nothing}
      @click=${this.onClick}
    >
      ${this.loading ? html`<span class="spinner" aria-hidden="true"></span>` : nothing}
      ${this.icon ? html`<mx-icon name=${this.icon}></mx-icon>` : nothing}
      <span class="text"><slot></slot></span>
      ${this.iconEnd ? html`<mx-icon name=${this.iconEnd}></mx-icon>` : nothing}
      ${this.arrow ? html`<span class="go" aria-hidden="true"><mx-icon name="arrow-up-right"></mx-icon></span>` : nothing}
    </button>`;
  }
}
define('mx-button', MxButton);

declare global {
  interface HTMLElementTagNameMap { 'mx-button': MxButton }
}
