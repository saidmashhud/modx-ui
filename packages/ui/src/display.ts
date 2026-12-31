import { css, html, nothing, svg } from 'lit';
import { base, define, MxElement, kitFormat, kitStrings, spinner } from './base.js';
import './illustration.js';
import type { IsoScene } from './illustration.js';
import './icons.js';

/* ───────────── mx-kbd ───────────── */
const PC_KEYS: Record<string, string> = { '⌘': 'Ctrl', '⌥': 'Alt', '⌃': 'Ctrl', '⇧': 'Shift' };
const isApple = () => typeof navigator !== 'undefined'
  && /mac|iphone|ipad|ipod/i.test((navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || '');

/** A shortcut as this computer's keyboard has it: "⌘K" stays on a Mac and is "Ctrl+K" elsewhere. */
export function keyLabel(keys: string, apple: boolean = isApple()): string {
  if (apple) return keys;
  return keys.replace(/[⌘⌥⌃⇧]/g, (m, i: number) => PC_KEYS[m]! + (keys.slice(i + 1).trim() ? '+' : '')).replace(/\+\s+/g, '+');
}

/**
 * A key cap for shortcuts. Write it the Mac way ("⌘", "⌘K"): on other systems it reads Ctrl, Alt, Shift. Hidden on
 * touch-only screens, which have no keys.
 *
 * @tagname mx-kbd
 * @slot - The key.
 */
export class MxKbd extends MxElement {
  static properties = { alt: { state: true } };
  /** Shown instead of the slot when the key has another name here. */
  declare alt: string;
  constructor() {
    super();
    this.alt = '';
  }
  static styles = [base, css`
    :host {
      display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 4px; white-space: nowrap;
      border-radius: var(--mx-radius-sm); border: 1px solid var(--mx-kbd-border, var(--mx-border-strong)); border-bottom-width: 2px;
      background: var(--mx-kbd-bg, var(--mx-surface)); color: var(--mx-kbd-text, var(--mx-text-secondary));
      font: 500 var(--mx-text-xs) / 1 var(--mx-font-sans); font-variant-numeric: tabular-nums;
    }
    @media (hover: none) and (pointer: coarse) { :host { display: none; } }
  `];
  render() {
    return html`${this.alt}<slot ?hidden=${!!this.alt} @slotchange=${this.read}></slot>`;
  }
  private read() {
    const text = (this.textContent ?? '').trim();
    const here = keyLabel(text);
    this.alt = here === text ? '' : here;
  }
}
define('mx-kbd', MxKbd);

/* ───────────── mx-avatar ───────────── */
/** Initials colour on a disc: white, or near-black on a light `#rrggbb` (user-picked colours like #4cb782 gave white
 * initials 2.5:1). WCAG relative luminance; dark text above 0.18 keeps the better of the two ratios. */
export function initialsColor(bg: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(bg.trim());
  if (!m) return 'var(--mx-gray-0)';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return lum > 0.18 ? 'var(--mx-gray-950)' : 'var(--mx-gray-0)';
}

/**
 * Initials on a colour disc (`role="img"` named by `name`); without a name, a dashed "unassigned" placeholder.
 *
 * @tagname mx-avatar
 */
export class MxAvatar extends MxElement {
  static properties = { name: { type: String }, color: { type: String }, size: { type: Number }, src: { type: String }, broken: { state: true } };
  /** Full name: initials and the accessible name. */
  declare name: string;
  /** Disc colour (CSS colour). */
  declare color: string;
  /** Diameter in px. */
  declare size: number;
  /** Photo; until it loads, or if it cannot, the initials are shown. */
  declare src: string;
  declare broken: boolean;
  constructor() {
    super();
    this.name = '';
    this.color = '';
    this.size = 20;
    this.src = '';
    this.broken = false;
  }
  static styles = [base, css`
    :host { display: inline-flex; flex: none; }
    span {
      display: inline-flex; align-items: center; justify-content: center; border-radius: var(--mx-radius-full);
      color: var(--mx-gray-0); font-weight: var(--mx-weight-semibold); letter-spacing: 0.02em; line-height: 1;
    }
    span { position: relative; overflow: hidden; }
    img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    span.empty { border: 1px dashed var(--mx-text-faint); color: var(--mx-text-faint); background: transparent; }
  `];
  protected willUpdate(changed: Map<string, unknown>) { if (changed.has('src')) this.broken = false; }
  render() {
    const s = this.size;
    if (!this.name) {
      return html`<span class="empty" style="width:${s}px;height:${s}px" role="img" aria-label=${kitStrings.unassigned}><mx-icon name="user" size=${Math.round(s * 0.6)}></mx-icon></span>`;
    }
    const initials = this.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
    return html`<span style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.42)}px;background:${this.color || 'var(--mx-gray-600)'};color:${initialsColor(this.color)}"
      role="img" aria-label=${this.name} title=${this.name}>${initials}${this.src && !this.broken ? html`<img src=${this.src} alt="" decoding="async" @error=${() => { this.broken = true; }} />` : nothing}</span>`;
  }
}
define('mx-avatar', MxAvatar);

/**
 * Overlapping avatars; past `max` the rest become "+3" (named "and 3 more").
 *
 * @tagname mx-avatar-group
 */
export class MxAvatarGroup extends MxElement {
  static properties = { people: { attribute: false }, max: { type: Number }, size: { type: Number }, label: { type: String } };
  /** `{ name, color?, src? }[]`. */
  declare people: { name: string; color?: string; src?: string }[];
  /** How many are drawn. */
  declare max: number;
  /** Diameter in px. */
  declare size: number;
  /** What the group is ("Watchers"). */
  declare label: string;
  constructor() {
    super();
    this.people = [];
    this.max = 4;
    this.size = 20;
    this.label = '';
  }
  static styles = [base, css`
    :host { display: inline-flex; }
    ul { display: flex; align-items: center; margin: 0; padding: 0; list-style: none; }
    li { display: flex; border-radius: var(--mx-radius-full); box-shadow: 0 0 0 2px var(--mx-avatar-ring, var(--mx-bg)); }
    li + li { margin-inline-start: -6px; }
    .rest { align-items: center; justify-content: center; padding: 0 5px; background: var(--mx-surface-active); color: var(--mx-text-secondary); font-size: var(--mx-text-xs); font-weight: var(--mx-weight-semibold); font-variant-numeric: tabular-nums; }
  `];
  render() {
    const rest = this.people.length - this.max;
    return html`<ul aria-label=${this.label || nothing}>${this.people.slice(0, this.max).map((p) => html`<li><mx-avatar name=${p.name} color=${p.color ?? ''} src=${p.src ?? ''} .size=${this.size}></mx-avatar></li>`)}
      ${rest > 0 ? html`<li class="rest" style="height:${this.size}px;min-width:${this.size}px;box-sizing:border-box" title=${this.people.slice(this.max).map((p) => p.name).join(', ')}><span aria-hidden="true">+${rest}</span><span class="sr-only">${kitFormat(kitStrings.andMore, { n: rest })}</span></li>` : nothing}</ul>`;
  }
}
define('mx-avatar-group', MxAvatarGroup);

/* ───────────── mx-status-icon ───────────── */
export type StatusKind = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'canceled';
const STATUS_COLOR: Record<StatusKind, string> = {
  backlog: 'var(--mx-text-faint)',
  todo: 'var(--mx-text-secondary)',
  in_progress: 'var(--mx-status-progress)',
  in_review: 'var(--mx-status-review)',
  done: 'var(--mx-status-done)',
  canceled: 'var(--mx-text-faint)',
};

/**
 * Progress-ring status glyph: the fill grows as work advances along the pipeline.
 *
 * @tagname mx-status-icon
 */
export class MxStatusIcon extends MxElement {
  static properties = { status: { type: String }, size: { type: Number } };
  /** backlog, todo, in_progress, in_review, done or canceled. */
  declare status: StatusKind;
  /** px. */
  declare size: number;
  constructor() {
    super();
    this.status = 'todo';
    this.size = 14;
  }
  static styles = [base, css`:host { display: inline-flex; flex: none; line-height: 0; }`];
  render() {
    const c = STATUS_COLOR[this.status] ?? STATUS_COLOR.todo;
    const fill: Record<StatusKind, number> = { backlog: 0, todo: 0, in_progress: 0.5, in_review: 0.75, done: 1, canceled: 1 };
    const f = fill[this.status] ?? 0;
    const r = 3.5;
    const circ = 2 * Math.PI * r;
    let inner = svg``;
    if (this.status === 'done') {
      inner = svg`<circle cx="7" cy="7" r="6" fill=${c}/><path d="m4.5 7.1 1.75 1.75L9.6 5.5" fill="none" stroke="var(--mx-bg)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (this.status === 'canceled') {
      inner = svg`<circle cx="7" cy="7" r="6" fill=${c}/><path d="m5 5 4 4M9 5 5 9" stroke="var(--mx-bg)" stroke-width="1.5" stroke-linecap="round"/>`;
    } else {
      inner = svg`
        <circle cx="7" cy="7" r="6" fill="none" stroke=${c} stroke-width="1.5" stroke-dasharray=${this.status === 'backlog' ? '1.4 1.6' : 'none'}/>
        ${f > 0 ? svg`<circle cx="7" cy="7" r=${r} fill="none" stroke=${c} stroke-width=${r * 2}
          stroke-dasharray="${circ * f} ${circ}" transform="rotate(-90 7 7)"/>` : nothing}`;
    }
    return html`<svg width=${this.size} height=${this.size} viewBox="0 0 14 14" aria-hidden="true">${inner}</svg>`;
  }
}
define('mx-status-icon', MxStatusIcon);

/* ───────────── mx-priority-icon ───────────── */
/**
 * Priority glyph: 0 none (three dashes), 1 urgent (filled square with "!"), 2–4 high / medium / low as lit bars. Decorative: name it in text next to it.
 *
 * @tagname mx-priority-icon
 */
export class MxPriorityIcon extends MxElement {
  static properties = { priority: { type: Number }, size: { type: Number } };
  /** 0 none, 1 urgent, 2 high, 3 medium, 4 low. */
  declare priority: number;
  /** px. */
  declare size: number;
  constructor() {
    super();
    this.priority = 0;
    this.size = 14;
  }
  static styles = [base, css`:host { display: inline-flex; flex: none; line-height: 0; color: var(--mx-text-muted); }`];
  render() {
    const p = this.priority;
    let g;
    if (p === 1) {
      g = svg`<rect x="1" y="1" width="12" height="12" rx="3" fill="var(--mx-warning-text)"/>
        <path d="M7 3.75v4" stroke="var(--mx-bg)" stroke-width="1.75" stroke-linecap="round"/><circle cx="7" cy="10.1" r="1" fill="var(--mx-bg)"/>`;
    } else if (p === 0) {
      g = svg`<path d="M2.5 7h1.5M6.25 7h1.5M10 7h1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`;
    } else {
      // high=3 bars lit, medium=2, low=1
      const lit = 5 - p;
      g = svg`${[0, 1, 2].map((i) => svg`<rect x=${1.5 + i * 4} y=${9 - i * 3} width="3" height=${3 + i * 3} rx="1"
        fill="currentColor" opacity=${i < lit ? 1 : 0.3}/>`)}`;
    }
    return html`<svg width=${this.size} height=${this.size} viewBox="0 0 14 14" aria-hidden="true">${g}</svg>`;
  }
}
define('mx-priority-icon', MxPriorityIcon);

/* ───────────── mx-chip (labels, filters) ───────────── */
/**
 * A label or filter chip: text on a flat tint of `color`, and a remove button. An `interactive` chip shows `color` as a dot. With `interactive` the chip is a real
 * button (Tab, Enter, Space; listen for `click` on the element) and `selected` says it is on (`aria-pressed`).
 *
 * @tagname mx-chip
 * @fires click - Native click of an `interactive` chip.
 * @fires mx-remove - The remove button was pressed (the click does not reach the chip).
 * @slot - The text.
 * @slot icon - Shown before the text when there is no `color`.
 */
export class MxChip extends MxElement {
  static properties = { color: { type: String }, removable: { type: Boolean }, interactive: { type: Boolean, reflect: true }, selected: { type: Boolean, reflect: true }, toggle: { type: Boolean } };
  /** The chip's own colour: a flat tint behind the text (a dot when `interactive`). */
  declare color: string;
  /** Show a remove button (fires `mx-remove`); it is named after the text ("Remove Design"). */
  declare removable: boolean;
  /** The chip is a button. */
  declare interactive: boolean;
  /** On (a filter in force). */
  declare selected: boolean;
  /** An `interactive` chip that switches on and off: says `aria-pressed="false"` while not `selected`. */
  declare toggle: boolean;

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.color = '';
    this.removable = false;
    this.interactive = false;
    this.selected = false;
    this.toggle = false;
  }
  static styles = [base, css`
    :host {
      display: inline-flex; align-items: center; height: var(--mx-control-xs); max-width: 100%; box-sizing: border-box;
      border: 1px solid transparent; border-radius: var(--mx-radius-sm); background: var(--tint, var(--mx-fill));
      color: var(--mx-text); font-weight: var(--mx-weight-medium); font-size: var(--mx-text-sm); white-space: nowrap;
    }
    :host([interactive]) { height: var(--mx-control-sm); border-radius: var(--mx-radius-full); }
    :host([interactive]:hover) { background: var(--mx-fill-hover); }
    :host([selected]), :host([interactive][selected]:hover) { background: var(--mx-brand); color: var(--mx-on-brand); }
    :host([selected]) .x { color: inherit; }
    @media (prefers-contrast: more) { :host { border-color: var(--mx-border-control); } }
    .main { position: relative; display: inline-flex; align-items: center; gap: 6px; height: 100%; min-width: 0; padding: 0 8px; border-radius: inherit; }
    button { cursor: pointer; }
    .dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
    .label { overflow: hidden; text-overflow: ellipsis; }
    .x { position: relative; flex: none; display: inline-grid; place-items: center; width: 24px; height: 100%; margin-inline-start: -8px; border-radius: var(--mx-radius-full); color: var(--mx-text-muted); }
    .x:hover { color: var(--mx-text); }
    button:focus-visible { box-shadow: 0 0 0 2px var(--mx-focus); }
    @media (pointer: coarse) {
      .x { width: 32px; margin-inline-start: -4px; }
      .x::after { content: ''; position: absolute; inset: calc((100% - 44px) / 2) -6px; }
      button.main::after { content: ''; position: absolute; inset: calc((100% - 44px) / 2) 0; }
    }
    @media (forced-colors: active) { :host([selected]) { border: 2px solid Highlight; } }
  `];
  protected updated() {
    if (this.color && !this.interactive) this.style.setProperty('--tint', `color-mix(in oklab, ${this.color} 34%, transparent)`);
    else this.style.removeProperty('--tint');
  }
  render() {
    const body = html`${this.color && this.interactive ? html`<span class="dot" style="background:${this.color}"></span>` : html`<slot name="icon"></slot>`}
      <span class="label"><slot @slotchange=${() => this.requestUpdate()}></slot></span>`;
    const text = (this.textContent ?? '').trim();
    return html`${this.interactive
      ? html`<button class="main" part="button" type="button" aria-pressed=${this.selected ? 'true' : this.toggle ? 'false' : nothing}>${body}</button>`
      : html`<span class="main">${body}</span>`}
      ${this.removable ? html`<button class="x" part="remove" type="button" aria-label=${text ? `${kitStrings.remove} ${text}` : kitStrings.remove}
        @click=${(e: Event) => { e.stopPropagation(); this.emit('mx-remove'); }}><mx-icon name="x" size="12"></mx-icon></button>` : nothing}`;
  }
}
define('mx-chip', MxChip);

/* ───────────── mx-spinner ───────────── */
/**
 * Loading ring (`role="status"`, named by `kitStrings.loading`); breathes instead of turning for reduced motion.
 *
 * @tagname mx-spinner
 */
export class MxSpinner extends MxElement {
  static properties = { size: { type: Number } };
  /** px. */
  declare size: number;
  constructor() {
    super();
    this.size = 16;
  }
  static styles = [base, spinner, css`
    :host { display: inline-flex; color: var(--mx-text-muted); }
  `];
  render() {
    return html`<span class="spinner" role="status" aria-label=${kitStrings.loading} style="width:${this.size}px;height:${this.size}px"></span>`;
  }
}
define('mx-spinner', MxSpinner);

/* ───────────── mx-empty ───────────── */
/** Which isometric scene stands for an icon in an empty state (the site's line work instead of a lone glyph). */
const SCENE_FOR: Record<string, IsoScene> = {
  estimate: 'columns', activity: 'columns', branch: 'columns', wallet: 'columns', target: 'columns',
  timeline: 'plan', calendar: 'plan', cycle: 'plan', layers: 'plan', board: 'plan', whiteboard: 'plan',
  inbox: 'module', search: 'module', comment: 'module', bell: 'module', link: 'module', user: 'module', users: 'module',
};

/**
 * Empty state: an isometric scene (the site's line work, picked from `icon`, or `scene`), a display heading, text and
 * an action. `scene="none"` keeps the plain icon glyph.
 *
 * @tagname mx-empty
 * @slot - The explanation under the heading.
 * @slot action - A call to action (an mx-button).
 */
export class MxEmpty extends MxElement {
  static properties = { icon: { type: String }, heading: { type: String }, scene: { type: String }, compact: { type: Boolean, reflect: true }, tone: { type: String, reflect: true } };
  /** Icon name; also picks the isometric scene. */
  declare icon: string;
  /** The heading. */
  declare heading: string;
  /** Scene override (stack, plan, columns, module), or `none` for the plain icon. */
  declare scene: IsoScene | 'none' | '';
  /** For a card or a panel: the plain icon, less room. */
  declare compact: boolean;
  /** `danger`: something failed to load (put a "Try again" button in `action`). */
  declare tone: '' | 'danger';
  constructor() {
    super();
    this.icon = 'cube';
    this.heading = '';
    this.scene = '';
    this.compact = false;
    this.tone = '';
  }
  static styles = [base, css`
    :host { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--mx-space-3);
      padding: var(--mx-space-12) var(--mx-space-6); text-align: center; color: var(--mx-text-muted); }
    .glyph { display: grid; place-items: center; width: 48px; height: 48px; background: var(--mx-fill);
      border-radius: var(--mx-radius-lg); color: var(--mx-accent-text); }
    :host([compact]) { gap: var(--mx-space-2); padding: var(--mx-space-6) var(--mx-space-4); }
    :host([compact]) .glyph { width: 32px; height: 32px; }
    :host([compact]) h3 { font-size: var(--mx-text-lg); }
    :host([tone='danger']) .glyph { color: var(--mx-danger-text); }
    mx-illustration { width: 120px; margin-bottom: var(--mx-space-2); }
    h3 { margin: 0; font: var(--mx-weight-semibold) var(--mx-text-xl) / 1.2 var(--mx-font-display); color: var(--mx-text); letter-spacing: var(--mx-tracking-title, -0.015em); text-wrap: balance; }
    p { margin: 0; text-wrap: pretty; max-width: 42ch; font-size: var(--mx-text-md); line-height: var(--mx-leading-normal); }
  `];
  render() {
    const scene = this.scene === 'none' || this.compact || this.tone ? null : (this.scene || SCENE_FOR[this.icon] || 'stack');
    return html`${scene ? html`<mx-illustration scene=${scene}></mx-illustration>` : html`<span class="glyph"><mx-icon name=${this.tone && this.icon === 'cube' ? 'alert' : this.icon} size=${this.compact ? 16 : 22}></mx-icon></span>`}
      <h3>${this.heading}</h3><p><slot></slot></p><slot name="action"></slot>`;
  }
}

/* ───────────── mx-stat ───────────── */
/**
 * A figure with its label — the site's "facts" strip: a display-size number with tight tracking and tabular
 * figures, a quiet label above and an optional hint below. `tone`: neg | pos | warn colours the value.
 * Lay several out with a grid; `divided` on the host draws the hairline between neighbours.
 *
 * @tagname mx-stat
 * @slot - The figure.
 * @slot label - Extra label content after `label`.
 * @slot hint - A line under the figure (collapses when empty).
 */
export class MxStat extends MxElement {
  static properties = { label: { type: String }, tone: { type: String, reflect: true }, size: { type: String, reflect: true }, divided: { type: Boolean, reflect: true } };
  /** Small label above the figure. */
  declare label: string;
  /** neg, pos or warn colours the figure. */
  declare tone: '' | 'neg' | 'pos' | 'warn';
  /** md or lg figure. */
  declare size: 'md' | 'lg';
  /** A hairline at the inline start (between neighbours in a row). */
  declare divided: boolean;
  constructor() {
    super();
    this.label = '';
    this.tone = '';
    this.size = 'md';
    this.divided = false;
  }
  static styles = [base, css`
    :host { display: grid; gap: 6px; align-content: start; min-width: 0; }
    :host([divided]) { padding-inline-start: var(--mx-space-5); border-inline-start: 1px solid var(--mx-border); }
    .label { font-size: var(--mx-text-sm); color: var(--mx-text-muted); }
    .value { font: var(--mx-weight-semibold) var(--mx-text-2xl) / 1.05 var(--mx-font-display); letter-spacing: var(--mx-tracking-display, -0.025em);
      font-variant-numeric: tabular-nums; color: var(--mx-text); overflow-wrap: anywhere; }
    :host([size='lg']) .value { font-size: var(--mx-text-3xl); }
    :host([tone='neg']) .value { color: var(--mx-danger-text); }
    :host([tone='pos']) .value { color: var(--mx-success-text); }
    :host([tone='warn']) .value { color: var(--mx-warning-text); }
    .hint { font-size: var(--mx-text-xs); line-height: 1.4; color: var(--mx-text-muted); }
  `];
  render() {
    return html`<span class="label">${this.label}<slot name="label"></slot></span><span class="value"><slot></slot></span><span class="hint"><slot name="hint" @slotchange=${this.onHint}></slot></span>`;
  }
  /** No hint, no empty line under the figure. */
  private onHint(e: Event) {
    const has = (e.target as HTMLSlotElement).assignedNodes({ flatten: true }).some((n) => n.nodeType === 1 || (n.textContent ?? '').trim());
    (e.target as HTMLElement).parentElement!.hidden = !has;
  }
}
define('mx-stat', MxStat);
define('mx-empty', MxEmpty);

declare global {
  interface HTMLElementTagNameMap {
    'mx-kbd': MxKbd; 'mx-avatar': MxAvatar; 'mx-avatar-group': MxAvatarGroup; 'mx-status-icon': MxStatusIcon; 'mx-priority-icon': MxPriorityIcon;
    'mx-chip': MxChip; 'mx-spinner': MxSpinner; 'mx-empty': MxEmpty; 'mx-stat': MxStat;
  }
}
