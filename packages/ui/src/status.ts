import { css, html, nothing, type PropertyValues } from 'lit';
import { base, define, kitFormat, kitStrings, MxElement, nextId, spinner } from './base.js';
import type { Subscribable } from './observe.js';
import './icons.js';

/* ───────────── mx-progress ───────────── */

/**
 * A progress bar (`role="progressbar"`): `value` of `max` (default 100), or indeterminate — without a value, or with
 * `indeterminate` — a sliding segment (for reduced motion a still bar that breathes). The `label` is shown above the bar
 * and names it (default `kitStrings.loading`); `show-value` adds the percentage. The fill grows from the inline start
 * (right to left in RTL).
 *
 * @tagname mx-progress
 * @csspart track - The bar's track.
 * @csspart fill - The filled part.
 * @cssprop --mx-progress-height - Thickness of the bar (default 4px).
 */
export class MxProgress extends MxElement {
  static properties = {
    value: { type: Number },
    max: { type: Number },
    label: { type: String },
    indeterminate: { type: Boolean, reflect: true },
    showValue: { type: Boolean, attribute: 'show-value' },
    tone: { type: String, reflect: true },
  };
  /** Done so far, 0 … `max`; null (or no attribute): indeterminate. */
  declare value: number | null;
  /** The total (default 100). */
  declare max: number;
  /** Shown above the bar; also its accessible name (default `kitStrings.loading`). */
  declare label: string;
  /** Unknown progress: a sliding segment, no `aria-valuenow`. */
  declare indeterminate: boolean;
  /** Show the percentage after the label. */
  declare showValue: boolean;
  /** accent (default), success or danger. */
  declare tone: 'accent' | 'success' | 'danger';
  private uid = nextId('pg');

  constructor() {
    super();
    this.value = null;
    this.max = 100;
    this.label = '';
    this.indeterminate = false;
    this.showValue = false;
    this.tone = 'accent';
  }

  private get unknown(): boolean { return this.indeterminate || this.value == null || !Number.isFinite(this.value); }
  /** Done, 0 … 1 (0 while indeterminate). */
  get fraction(): number {
    if (this.unknown) return 0;
    const max = this.max > 0 ? this.max : 100;
    return Math.min(1, Math.max(0, (this.value as number) / max));
  }

  static styles = [base, css`
    :host { display: block; }
    .head { display: flex; justify-content: space-between; gap: var(--mx-space-2); margin-block-end: 6px; font-size: var(--mx-text-sm); color: var(--mx-text-muted); }
    .pct { font-variant-numeric: tabular-nums; color: var(--mx-text-secondary); }
    .track { position: relative; overflow: hidden; height: var(--mx-progress-height, 4px); border-radius: var(--mx-radius-full); background: var(--mx-surface-active); }
    .fill { height: 100%; border-radius: inherit; background: var(--mx-accent); transition: inline-size var(--mx-duration-slow) var(--mx-ease-out); }
    :host([tone='success']) .fill { background: var(--mx-success); }
    :host([tone='danger']) .fill { background: var(--mx-danger); }
    .unknown .fill { position: absolute; inset-block: 0; inline-size: 40%; animation: mx-slide 1.4s var(--mx-ease-out) infinite; }
    @keyframes mx-slide { from { inset-inline-start: -40%; } to { inset-inline-start: 100%; } }
    @keyframes mx-breathe { 50% { opacity: 0.35; } }
    @media (prefers-reduced-motion: reduce) { .unknown .fill { inset-inline-start: 0; inline-size: 100%; animation: mx-breathe 1.6s ease-in-out infinite; } }
  `];

  render() {
    const unknown = this.unknown;
    const pct = Math.round(this.fraction * 100);
    const name = this.label || kitStrings.loading;
    return html`${this.label || (this.showValue && !unknown) ? html`<div class="head"><span id="${this.uid}-l">${this.label}</span>
        ${this.showValue && !unknown ? html`<span class="pct" aria-hidden="true">${pct}%</span>` : nothing}</div>` : nothing}
      <div class="track ${unknown ? 'unknown' : ''}" part="track" role="progressbar" aria-labelledby=${this.label ? `${this.uid}-l` : nothing}
        aria-label=${this.label ? nothing : name} aria-valuemin=${unknown ? nothing : 0} aria-valuemax=${unknown ? nothing : this.max > 0 ? this.max : 100}
        aria-valuenow=${unknown ? nothing : Math.min(Math.max(this.value as number, 0), this.max > 0 ? this.max : 100)}
        aria-valuetext=${unknown ? nothing : `${pct}%`}>
        <div class="fill" part="fill" style=${unknown ? '' : `inline-size:${pct}%`}></div>
      </div>`;
  }
}
define('mx-progress', MxProgress);

/* ───────────── mx-skeleton ───────────── */

/**
 * A placeholder shape while content loads: `text` lines (the last one shorter), a `rect` or a `circle`; it pulses
 * gently (still for reduced motion). Decorative (`aria-hidden`): mark the region it stands in for `aria-busy="true"`
 * and swap in the content when it arrives.
 *
 * @tagname mx-skeleton
 * @cssprop --mx-skeleton-color - The shape's colour (default `--mx-surface-active`).
 */
export class MxSkeleton extends MxElement {
  static properties = {
    variant: { type: String, reflect: true },
    lines: { type: Number },
    width: { type: String },
    height: { type: String },
  };
  /** text (default), rect or circle. */
  declare variant: 'text' | 'rect' | 'circle';
  /** Lines of text (`text`; default 1). */
  declare lines: number;
  /** Width (any CSS length; default: the full width, 40px for a circle). */
  declare width: string;
  /** Height (`rect` default 80px; `circle`: the width). */
  declare height: string;

  constructor() {
    super();
    this.variant = 'text';
    this.lines = 1;
    this.width = '';
    this.height = '';
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute('aria-hidden', 'true');
  }

  static styles = [base, css`
    :host { display: block; }
    :host([variant='circle']) { display: inline-block; }
    .s { display: block; background: var(--mx-skeleton-color, var(--mx-surface-active)); border-radius: var(--mx-radius-md); animation: mx-pulse 1.6s ease-in-out infinite; }
    .lines { display: block; }
    .t { height: 0.75em; margin-block: 0.4em; border-radius: var(--mx-radius-sm); }
    .t.last:not(.only) { inline-size: 60%; }
    .c { border-radius: 50%; }
    @keyframes mx-pulse { 50% { opacity: 0.45; } }
    @media (prefers-reduced-motion: reduce) { .s { animation: none; } }
  `];

  render() {
    if (this.variant === 'circle') {
      const w = this.width || '40px';
      return html`<span class="s c" style="inline-size:${w};block-size:${this.height || w}"></span>`;
    }
    if (this.variant === 'rect') return html`<span class="s" style="inline-size:${this.width || '100%'};block-size:${this.height || '80px'}"></span>`;
    const n = Math.max(1, Math.floor(this.lines || 1));
    return html`<span class="lines" style=${this.width ? `inline-size:${this.width}` : ''}>${Array.from({ length: n },
      (_, i) => html`<span class="s t ${i === n - 1 ? 'last' : ''} ${n === 1 ? 'only' : ''}"></span>`)}</span>`;
  }
}
define('mx-skeleton', MxSkeleton);

/* ───────────── mx-alert ───────────── */

const ALERT_ICON = { info: 'info', success: 'check', warning: 'alert', danger: 'alert' } as const;

/**
 * An inline message: info, success, warning or danger, with a tone icon, an optional heading, the text and actions.
 * Warning and danger are `role="alert"` (announced when they appear), info and success `role="status"`. `dismissible`
 * adds ×: it fires a cancelable `mx-dismiss` and hides the alert unless the event is cancelled.
 *
 * @tagname mx-alert
 * @fires mx-dismiss - × was pressed (cancelable: `preventDefault()` keeps the alert shown).
 * @slot - The message.
 * @slot actions - Buttons under the message (mx-button size="sm").
 * @slot icon - Replaces the tone icon.
 * @csspart alert - The box.
 */
export class MxAlert extends MxElement {
  static properties = { tone: { type: String, reflect: true }, heading: { type: String }, dismissible: { type: Boolean, reflect: true } };
  /** info (default), success, warning or danger. */
  declare tone: 'info' | 'success' | 'warning' | 'danger';
  /** Bold first line. */
  declare heading: string;
  /** Show × (fires `mx-dismiss`, then hides). */
  declare dismissible: boolean;

  constructor() {
    super();
    this.tone = 'info';
    this.heading = '';
    this.dismissible = false;
  }

  static styles = [base, css`
    :host { display: block; --tone: var(--mx-accent); }
    :host([tone='success']) { --tone: var(--mx-success); }
    :host([tone='warning']) { --tone: var(--mx-warning); }
    :host([tone='danger']) { --tone: var(--mx-danger); }
    .box { display: flex; align-items: flex-start; gap: var(--mx-space-3); padding: var(--mx-space-3) var(--mx-space-3) var(--mx-space-3) var(--mx-space-4);
      border-radius: var(--mx-radius-lg); border: 1px solid color-mix(in oklab, var(--tone) 35%, var(--mx-border));
      background: color-mix(in oklab, var(--tone) 9%, var(--mx-surface)); color: var(--mx-text); font-size: var(--mx-text-md); line-height: var(--mx-leading-normal); }
    .ic { display: inline-flex; flex: none; margin-block-start: 2px; color: var(--mx-accent-text); }
    :host([tone='success']) .ic { color: var(--mx-success-text); }
    :host([tone='warning']) .ic { color: var(--mx-warning-text); }
    :host([tone='danger']) .ic { color: var(--mx-danger-text); }
    .body { flex: 1; min-width: 0; display: grid; gap: 2px; }
    h4 { margin: 0; font-size: var(--mx-text-md); font-weight: var(--mx-weight-semibold); }
    .msg { color: var(--mx-text-secondary); }
    .actions { display: flex; flex-wrap: wrap; gap: var(--mx-space-2); margin-block-start: var(--mx-space-2); }
    .actions:not(.has) { display: none; }
    .x { flex: none; display: inline-grid; place-items: center; width: 24px; height: 24px; margin-block: -2px; border-radius: var(--mx-radius-md);
      color: var(--mx-text-muted); cursor: pointer; }
    .x:hover { background: var(--mx-surface-hover); color: var(--mx-text); }
    .x:focus-visible { box-shadow: var(--mx-focus-ring); }
    @media (pointer: coarse) { .x { width: 36px; height: 36px; margin: -8px; } }
  `];

  private dismiss() {
    if (this.emit('mx-dismiss', undefined, { cancelable: true })) this.hidden = true;
  }

  render() {
    const tone = ALERT_ICON[this.tone] ? this.tone : 'info';
    const urgent = tone === 'warning' || tone === 'danger';
    return html`<div class="box" part="alert" role=${urgent ? 'alert' : 'status'}>
      <span class="ic"><slot name="icon"><mx-icon name=${ALERT_ICON[tone]}></mx-icon></slot></span>
      <div class="body">
        ${this.heading ? html`<h4>${this.heading}</h4>` : nothing}
        <div class="msg"><slot></slot></div>
        <div class="actions"><slot name="actions" @slotchange=${(e: Event) => {
          const s = e.target as HTMLSlotElement;
          s.parentElement!.classList.toggle('has', s.assignedElements().length > 0);
        }}></slot></div>
      </div>
      ${this.dismissible ? html`<button class="x" type="button" aria-label=${kitStrings.dismiss} @click=${this.dismiss}><mx-icon name="x" size="14"></mx-icon></button>` : nothing}
    </div>`;
  }
}
define('mx-alert', MxAlert);

/* ───────────── mx-badge ───────────── */

/** A count as a badge shows it: "7", "99+" past `max`. */
export function badgeText(count: number, max = 99): string {
  if (!Number.isFinite(count)) return '';
  return max > 0 && count > max ? `${max}+` : String(Math.max(0, Math.trunc(count)));
}

/**
 * A count ("3", "99+" past `max`) or, with `dot`, a small dot. Inline by itself; around an element (the default slot:
 * an icon button, an avatar) it sits on that element's top inline-end corner. Zero hides it unless `show-zero`.
 * The visible text is hidden from assistive tech; `label` is read instead ("3 unread"; `{n}` is the count) — without a
 * label the count itself is read, and a dot is silent.
 *
 * @tagname mx-badge
 * @slot - The element the badge sits on (optional).
 * @csspart badge - The badge.
 */
export class MxBadge extends MxElement {
  static properties = {
    count: { type: Number },
    max: { type: Number },
    dot: { type: Boolean, reflect: true },
    tone: { type: String, reflect: true },
    label: { type: String },
    showZero: { type: Boolean, attribute: 'show-zero' },
    anchored: { state: true },
  };
  /** The number shown. */
  declare count: number;
  /** Above this, "max+" (default 99; 0: no cap). */
  declare max: number;
  /** A dot instead of the number. */
  declare dot: boolean;
  /** accent (default), danger or neutral. */
  declare tone: 'accent' | 'danger' | 'neutral';
  /** What assistive tech reads ("{n} unread notifications"). */
  declare label: string;
  /** Show the badge at 0. */
  declare showZero: boolean;
  declare anchored: boolean;

  constructor() {
    super();
    this.count = 0;
    this.max = 99;
    this.dot = false;
    this.tone = 'accent';
    this.label = '';
    this.showZero = false;
    this.anchored = false;
  }

  static styles = [base, css`
    :host { display: inline-flex; vertical-align: middle; }
    .wrap { position: relative; display: inline-flex; }
    .b { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; min-width: 18px; height: 18px; padding: 0 5px;
      border-radius: var(--mx-radius-full); background: var(--mx-accent); color: var(--mx-on-accent);
      font: var(--mx-weight-semibold) var(--mx-text-xs) / 1 var(--mx-font-sans); font-variant-numeric: tabular-nums; white-space: nowrap; }
    :host([tone='danger']) .b { background: var(--mx-danger-fill); color: var(--mx-on-danger); }
    :host([tone='neutral']) .b { background: var(--mx-surface-active); color: var(--mx-text-secondary); box-shadow: inset 0 0 0 1px var(--mx-border-strong); }
    :host([dot]) .b { min-width: 0; width: 8px; height: 8px; padding: 0; }
    .wrap.on .b { position: absolute; top: 0; inset-inline-end: 0; transform: translate(40%, -40%); box-shadow: 0 0 0 2px var(--mx-bg); }
    :host(:dir(rtl)) .wrap.on .b { transform: translate(-40%, -40%); }
    :host([tone='neutral']) .wrap.on .b { box-shadow: inset 0 0 0 1px var(--mx-border-strong), 0 0 0 2px var(--mx-bg); }
  `];

  render() {
    const visible = this.dot || this.count > 0 || this.showZero;
    const text = badgeText(this.count, this.max);
    const spoken = this.label ? kitFormat(this.label, { n: this.count }) : this.dot ? '' : text;
    const badge = visible ? html`<span class="b" part="badge"><span aria-hidden="true">${this.dot ? '' : text}</span>${spoken ? html`<span class="sr-only">${spoken}</span>` : nothing}</span>` : nothing;
    return html`<span class="wrap ${this.anchored ? 'on' : ''}"><slot @slotchange=${(e: Event) => {
      this.anchored = (e.target as HTMLSlotElement).assignedNodes({ flatten: true }).some((n) => n.nodeType === 1 || (n.textContent ?? '').trim());
    }}></slot>${badge}</span>`;
  }
}
define('mx-badge', MxBadge);

/* ───────────── mx-sync-indicator ───────────── */

export type SyncIndicatorState = 'online' | 'syncing' | 'offline' | 'queued' | 'error';

/**
 * What a SyncEngine status (modx-store `SyncStatus`) and its queue length look like to a person:
 * live → online (syncing while writes are being sent); bootstrapping / reconnecting / hydrated → syncing;
 * offline / idle → offline (queued while writes wait); error → error.
 */
export function syncIndicatorState(status: string, pending = 0): SyncIndicatorState {
  switch (status) {
    case 'live': return pending > 0 ? 'syncing' : 'online';
    case 'bootstrapping': case 'reconnecting': case 'hydrated': return 'syncing';
    case 'error': return 'error';
    default: return pending > 0 ? 'queued' : 'offline';
  }
}

/** The part of a modx-store SyncEngine the indicator reads (structural: the kit does not depend on the store). */
export interface SyncSource {
  status$: Subscribable<string>;
  store: { select<R>(fn: (s: { pending: readonly unknown[]; error: string | null }) => R): Subscribable<R> };
}

/**
 * Keep `el` in step with a SyncEngine: its `state`, `pending` and `error` follow the engine's status and queue.
 * Returns the unsubscribe. (`<mx-sync-indicator .engine=${sync}>` does the same while the element is connected.)
 */
export function bindSyncIndicator(el: MxSyncIndicator, engine: SyncSource): () => void {
  let status = 'idle', pending = 0;
  const apply = () => { el.state = syncIndicatorState(status, pending); el.pending = pending; };
  const subs = [
    engine.status$.subscribe((s) => { status = s; apply(); }),
    engine.store.select((s) => s.pending.length).subscribe((n) => { pending = n; apply(); }),
    engine.store.select((s) => s.error).subscribe((e) => { el.error = e ?? ''; }),
  ];
  return () => { for (const s of subs) s.unsubscribe(); };
}

/**
 * Connection and sync state for a live, offline-capable app: online, syncing (spinner), offline, queued (offline with
 * N writes waiting) or error. `role="status"`, announced politely when it changes. Bind it to a modx-store SyncEngine
 * with `.engine=${sync}` (or `bindSyncIndicator(el, sync)`); or set `state` / `pending` yourself (`syncIndicatorState()`
 * maps a SyncStatus). `compact` shows only the mark (the text stays for assistive tech and as the tooltip).
 *
 * @tagname mx-sync-indicator
 * @csspart mark - The dot, spinner or icon.
 */
export class MxSyncIndicator extends MxElement {
  static properties = {
    state: { type: String, reflect: true },
    pending: { type: Number },
    error: { type: String },
    compact: { type: Boolean, reflect: true },
    engine: { attribute: false },
  };
  /** online, syncing, offline, queued or error. */
  declare state: SyncIndicatorState;
  /** Writes waiting (shown in `queued`: "3 queued"). */
  declare pending: number;
  /** The last error (the tooltip in `error`). */
  declare error: string;
  /** Only the mark. */
  declare compact: boolean;
  /** A modx-store SyncEngine to follow while connected (anything with `status$` and `store.select`). */
  declare engine: SyncSource | null;
  private unbind?: () => void;
  private bound: SyncSource | null = null;

  constructor() {
    super();
    this.state = 'offline';
    this.pending = 0;
    this.error = '';
    this.compact = false;
    this.engine = null;
  }

  /** Follow `engine` while connected (and only it). */
  private rebind() {
    const want = this.isConnected ? this.engine : null;
    if (want === this.bound) return;
    this.unbind?.();
    this.unbind = want ? bindSyncIndicator(this, want) : undefined;
    this.bound = want;
  }

  connectedCallback() {
    super.connectedCallback();
    this.rebind();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.rebind();
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('engine')) this.rebind();
  }

  /** The text for the current state. */
  get text(): string {
    switch (this.state) {
      case 'online': return kitStrings.syncOnline;
      case 'syncing': return kitStrings.syncSyncing;
      case 'queued': return kitFormat(kitStrings.syncQueued, { n: this.pending });
      case 'error': return kitStrings.syncError;
      default: return kitStrings.syncOffline;
    }
  }

  static styles = [base, spinner, css`
    :host { display: inline-flex; align-items: center; gap: 6px; font-size: var(--mx-text-sm); color: var(--mx-text-muted); white-space: nowrap; }
    .mark { display: inline-grid; place-items: center; width: 12px; height: 12px; flex: none; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--mx-text-faint); }
    :host([state='online']) .dot { background: var(--mx-success); }
    :host([state='queued']) .dot { background: var(--mx-warning); }
    :host([state='offline']) .dot { background: transparent; box-shadow: inset 0 0 0 1.5px var(--mx-text-faint); }
    .spinner { width: 10px; height: 10px; color: var(--mx-accent-text); }
    :host([state='error']) { color: var(--mx-danger-text); }
    .text { font-variant-numeric: tabular-nums; }
    :host([compact]) .text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `];

  render() {
    const mark = this.state === 'syncing' ? html`<span class="spinner"></span>`
      : this.state === 'error' ? html`<mx-icon name="alert" size="12"></mx-icon>` : html`<span class="dot"></span>`;
    const title = this.state === 'error' && this.error ? `${this.text}: ${this.error}` : this.state === 'queued' ? `${kitStrings.syncOffline} · ${this.text}` : this.text;
    return html`<span class="mark" part="mark" aria-hidden="true">${mark}</span>
      <span class="text" role="status" aria-live="polite" title=${title}>${this.text}</span>`;
  }
}
define('mx-sync-indicator', MxSyncIndicator);

declare global {
  interface HTMLElementTagNameMap {
    'mx-progress': MxProgress; 'mx-skeleton': MxSkeleton; 'mx-alert': MxAlert; 'mx-badge': MxBadge; 'mx-sync-indicator': MxSyncIndicator;
  }
}
