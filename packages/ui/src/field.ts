import { css, html, nothing, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from 'lit';
import { nextId } from './base.js';
import './icons.js';

/**
 * What every form field shares: the label, the line under the field (a hint, or the error in its place), and the box
 * (`.control` around a text box, `.trigger` for a button that opens a list). `FieldNote` decides which line shows.
 */
export const fieldCss = css`
  .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  label { font-size: var(--mx-text-md); color: var(--mx-text); font-weight: var(--mx-weight-medium); }
  label .req { color: var(--mx-danger-text); margin-inline-start: 2px; }
  .control, .trigger {
    border: 1px solid transparent; border-radius: var(--mx-radius-control); background: var(--mx-fill);
    transition: background-color var(--mx-duration-color) var(--mx-ease-out), border-color var(--mx-duration-color) var(--mx-ease-out), box-shadow var(--mx-duration-color) var(--mx-ease-out);
  }
  .control:hover, .trigger:hover { background: var(--mx-fill-hover); }
  @media (prefers-contrast: more) { .control, .trigger { border-color: var(--mx-border-control); } }
  .control:focus-within, .control.open, .trigger:focus-visible, .trigger[aria-expanded='true'] {
    background: var(--mx-surface); border-color: var(--mx-focus); box-shadow: 0 0 0 1px var(--mx-focus);
  }
  .control.bad, .trigger.bad { border-color: var(--mx-danger-text); }
  .control.bad:focus-within, .trigger.bad:focus-visible { box-shadow: 0 0 0 1px var(--mx-danger-text); }
  :host([bare]) :is(.control, .trigger) { border-color: transparent; background: transparent; box-shadow: none; }
  :host([bare]) .bad { border-color: var(--mx-danger-text); }
  /* as wide as the control, never wider: an inline field must not grow when it has something to say */
  .hint-line, .error { margin: 0; inline-size: 0; min-inline-size: 100%; box-sizing: border-box; font-size: var(--mx-text-sm); line-height: 1.4; text-wrap: pretty; }
  .hint-line { color: var(--mx-text-muted); }
  .error { display: flex; align-items: flex-start; gap: 5px; color: var(--mx-danger-text); }
  .error mx-icon { flex: none; margin-block-start: 0.1em; }
  /* forced colors paint every border alike: an error is also thicker */
  @media (forced-colors: active) { .bad { border-width: 2px; } }
`;

let pointerDown = false;
let watching = false;
/** An error line that appears while a button is being pressed would move the button from under the pointer. */
function watchPointer() {
  if (watching || typeof document === 'undefined') return;
  watching = true;
  const up = () => { pointerDown = false; };
  document.addEventListener('pointerdown', () => { pointerDown = true; }, { capture: true, passive: true });
  document.addEventListener('pointerup', up, { capture: true, passive: true });
  document.addEventListener('pointercancel', up, { capture: true, passive: true });
}

/** A field as `FieldNote` sees it. */
export interface NotedField extends ReactiveControllerHost, HTMLElement { error: string; hint: string }

/**
 * The line under a field. `error` (set by the app) always shows. The field's own complaint (`own`: "Please fill out this
 * field.") shows only once it is fair: after the person changed the field and left it, or after a blocked submit.
 */
export class FieldNote implements ReactiveController {
  private due = false;
  private changed = false;
  readonly id = nextId('note');
  constructor(private host: NotedField, private own: () => string = () => '') {
    host.addController(this);
    const change = () => { this.changed = true; };
    host.addEventListener('mx-input', change);
    host.addEventListener('mx-change', change);
    host.addEventListener('invalid', () => this.show());
    host.addEventListener('focusout', (e) => {
      const to = (e as FocusEvent).relatedTarget as Node | null;
      if (this.due || !this.changed || (to && host.contains(to))) return;
      if (pointerDown) document.addEventListener('pointerup', () => setTimeout(() => this.show()), { once: true, capture: true });
      else this.show();
    });
  }
  hostConnected() { watchPointer(); }
  private show() { this.due = true; this.host.requestUpdate(); }
  /** Back to the untouched state (form reset). */
  reset() { this.due = false; this.changed = false; this.host.requestUpdate(); }

  /** The error to show now ('' when none). */
  get error(): string { return this.host.error || (this.due ? this.own() : ''); }
  /** For `aria-describedby` on the focusable control. */
  get describedBy(): string | typeof nothing { return this.error || this.host.hint ? this.id : nothing; }
  /** For `aria-invalid`. */
  get invalid(): 'true' | 'false' { return this.error ? 'true' : 'false'; }

  /** The line itself. */
  line(): TemplateResult | typeof nothing {
    const e = this.error;
    if (e) return html`<p class="error" id=${this.id} role="alert"><mx-icon name="alert" size="13"></mx-icon><span>${e}</span></p>`;
    return this.host.hint ? html`<p class="hint-line" id=${this.id}>${this.host.hint}</p>` : nothing;
  }
}

/** The mark after the label of a required field (`aria-required` / `required` says it to assistive tech). */
export const requiredMark = (on: boolean) => (on ? html`<span class="req" aria-hidden="true">*</span>` : nothing);
