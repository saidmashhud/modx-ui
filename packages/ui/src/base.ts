import { css, html, LitElement } from 'lit';

/** Shared reset + helpers for every mx-* shadow root. */
export const base = css`
  :host {
    box-sizing: border-box;
    font-family: var(--mx-font-sans);
    -webkit-font-smoothing: antialiased;
  }
  *, *::before, *::after { box-sizing: inherit; }
  [hidden] { display: none !important; }
  /* Buttons start bare. :where() keeps this at zero specificity, so a component's own rule never has to undo it, and
     (unlike an 'all: unset' in that rule) it cannot take the focus ring below away. */
  :where(button) {
    appearance: none; margin: 0; padding: 0; border: 0; border-radius: 0; background: none;
    letter-spacing: inherit; text-transform: inherit; text-align: inherit;
  }
  button { font: inherit; color: inherit; }
  /* The transparent outline is invisible until forced colors (Windows high contrast) drop box-shadows and paint it. */
  ::selection { background: color-mix(in oklab, var(--mx-brand, var(--mx-accent)) 55%, transparent); }
  :focus-visible { outline: 2px solid transparent; outline-offset: 2px; box-shadow: var(--mx-focus-ring); }
  .sr-only {
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
  }
  .mx-vanchor { position: absolute; inset: 0; pointer-events: none; }
`;

/**
 * An empty box over its (positioned) parent for `setValidity(…, anchor)`. WebKit on Linux (GTK, WPE) draws the validation
 * bubble inside the anchor's own user-agent shadow root, which from then on hides the anchor's children: a <span> or
 * <button> with content collapses to nothing and stays that way. An empty anchor has nothing to hide.
 */
export const validationAnchor = html`<span class="mx-vanchor" aria-hidden="true"></span>`;

/**
 * The site's reveal, for an app: content arrives with a short rise and fade (`--mx-duration-enter`, ease-out; still
 * for reduced motion). Add to a view's styles and put `animation: mx-enter var(--mx-duration-enter) var(--mx-ease-out) both`
 * on what should arrive; stagger with `animation-delay`.
 */
export const enter = css`
  @keyframes mx-enter { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
`;

/**
 * A loading ring on `.spinner`: turns, or for reduced motion stays still and only breathes (opacity), so the
 * "working" cue survives without movement.
 */
export const spinner = css`
  .spinner { border-radius: 50%; border: 1.5px solid currentColor; border-right-color: transparent; animation: mx-spin 700ms linear infinite; }
  @keyframes mx-spin { to { transform: rotate(360deg); } }
  @keyframes mx-breathe { 50% { opacity: 0.35; } }
  @media (prefers-reduced-motion: reduce) { .spinner { animation: mx-breathe 1.6s ease-in-out infinite; } }
`;

/** Every mounted mx-* element: `setKitStrings()` re-renders them (strings and locale are read at render time). */
const mounted = new Set<MxElement>();

export abstract class MxElement extends LitElement {
  connectedCallback(): void {
    super.connectedCallback();
    mounted.add(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    mounted.delete(this);
  }

  /** Called after `setKitStrings()`; re-renders by default. Override to refresh state derived from the strings. */
  kitStringsChanged(): void {
    this.requestUpdate();
  }

  /** Dispatch a composed, bubbling CustomEvent. */
  protected emit<T>(name: string, detail?: T, opts: { cancelable?: boolean } = {}): boolean {
    return this.dispatchEvent(new CustomEvent<T>(name, { detail, bubbles: true, composed: true, cancelable: opts.cancelable }));
  }
}

/** The focused element, looking into shadow roots. */
export function deepActive(): HTMLElement | null {
  let a = document.activeElement as HTMLElement | null;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement as HTMLElement;
  return a;
}

/**
 * Whether an overlay that closes may give focus back to its trigger: only while focus is nowhere (<body>) or still
 * inside `container`. Focus that has moved on — another menu opened from this one, a field the person clicked — stays.
 */
export function mayReturnFocus(container: Node): boolean {
  const now = deepActive();
  if (!now || now === document.body) return true;
  for (let n: Node | null = now; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) if (n === container) return true;
  return false;
}

/**
 * Touch-only devices skip `autofocus`. On iOS a script focus outside a tap marks the field focused without
 * attaching the keyboard, and tapping an already-focused field does not attach it either: the field looks
 * active but swallows typing. The user taps the field they want instead.
 */
export const autofocusAllowed = (): boolean =>
  typeof matchMedia === 'undefined' || !matchMedia('(hover: none) and (pointer: coarse)').matches;

export function define(tag: string, ctor: CustomElementConstructor): void {
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}

let uid = 0;
/** Built-in UI strings. Apps override them once at startup (i18n) — the kit stays dependency-free. */
export const kitStrings = {
  search: 'Search…', noResults: 'No results', close: 'Close', dismiss: 'Dismiss', remove: 'Remove',
  loading: 'Loading', unassigned: 'Unassigned', mention: 'Mention',
  /** Accessible name of mx-breadcrumbs' <nav>. */
  breadcrumb: 'Breadcrumb',
  /** BCP-47 locale for dates (mx-date-picker) and first day of week (0 = Sunday, 1 = Monday). */
  locale: 'en-US', weekStart: 0 as number,
  /** Validation message of a `required` control left empty (form-associated mx-input / mx-select / mx-date-picker / mx-switch). */
  valueMissing: 'Please fill out this field.',
  /** The show-text button of `mx-input type="password"`. */
  showPassword: 'Show password',
  /** Menus with steps, multiple choice, phone sheets. */
  back: 'Back', reset: 'Reset', done: 'Done',
  /** `confirmDialog()` / `promptDialog()`, and the question a modal with `dirty` asks before it closes. */
  confirm: 'Confirm', cancel: 'Cancel', save: 'Save',
  unsavedTitle: 'Discard the changes?', unsavedText: 'What you entered here is not saved.', discard: 'Discard', keepEditing: 'Keep editing',
  /** The folded middle of a long breadcrumb trail; the table in a text; people beyond those shown. */
  more: 'More', table: 'Table', andMore: 'and {n} more',
  /** Name of the toast region. */
  notifications: 'Notifications',
  select: 'Select…', pickDate: 'Pick a date', today: 'Today', clear: 'Clear', prevMonth: 'Previous month', nextMonth: 'Next month',
  /** mx-date-picker mode="month". */
  pickMonth: 'Pick a month', thisMonth: 'This month', prevYear: 'Previous year', nextYear: 'Next year',
  /** Hint in the date picker's text box. Empty (default): derived from `locale` in the order dates are typed and
   * shown ("mm/dd/yyyy" for en-US, "dd.mm.yyyy" for ru-RU). Set it only to translate the letters, keeping that order. */
  dateFormatHint: '',
  /** Under the typed date when it cannot be read; `{format}` is the hint. */
  dateInvalid: 'Type the date as {format}.',
  /** Quick days in the calendar's phone sheet; the month heading's button. */
  tomorrow: 'Tomorrow', inAWeek: 'In a week', chooseMonth: 'Choose the month and year',
  /** mx-date-range-picker presets (`rangePresets()`). */
  last7Days: 'Last 7 days', last30Days: 'Last 30 days', lastMonth: 'Last month',
  /** mx-multiselect. */
  selectAll: 'Select all',
  /** mx-money-input: the currency picker's name; `min` / `max` messages (`{min}`, `{max}`: the formatted limit). */
  currency: 'Currency', rangeUnderflow: 'Must be at least {min}.', rangeOverflow: 'Must be at most {max}.',
  /** mx-file-drop. `{name}` / `{max}` are filled in. */
  dropFiles: 'Drop files here or', browse: 'Choose files', browseOne: 'Choose a file',
  fileTooLarge: '{name} is larger than {max}.', fileTypeRejected: '{name} is not an accepted file type.',
  /** mx-sync-indicator. `{n}`: the number of writes waiting. */
  syncOnline: 'Online', syncSyncing: 'Syncing…', syncOffline: 'Offline', syncQueued: '{n} queued', syncError: 'Sync failed',
};
export type KitStrings = typeof kitStrings;
const kitListeners = new Set<(s: KitStrings) => void>();

/**
 * Override kit strings (and `locale` / `weekStart`). Safe at any time: every mounted mx-* element re-renders with the
 * new strings, and `onKitStrings` listeners are called.
 */
export function setKitStrings(patch: Partial<KitStrings>): void {
  Object.assign(kitStrings, patch);
  for (const el of [...mounted]) el.kitStringsChanged();
  for (const fn of [...kitListeners]) fn(kitStrings);
}

/** Be told when `setKitStrings()` runs (for app code that renders kit strings itself). Returns the unsubscribe. */
export function onKitStrings(fn: (s: KitStrings) => void): () => void {
  kitListeners.add(fn);
  return () => { kitListeners.delete(fn); };
}

/**
 * The writing direction that applies to `el`: its computed `direction` (set by the nearest `dir` attribute, across
 * shadow roots, or by CSS). Keyboard handling mirrors left / right with it; CSS uses logical properties and `:dir()`.
 */
export function directionOf(el: Element | null | undefined): 'ltr' | 'rtl' {
  if (!el) return 'ltr';
  try {
    const d = getComputedStyle(el).direction;
    if (d === 'rtl' || d === 'ltr') return d;
  } catch { /* no layout (DOM shims) */ }
  const host = el.closest('[dir]');
  return host?.getAttribute('dir')?.toLowerCase() === 'rtl' ? 'rtl' : 'ltr';
}

/** ArrowLeft / ArrowRight as "previous" / "next" in the inline direction: -1, 1, or 0 for other keys. */
export function inlineStep(key: string, dir: 'ltr' | 'rtl'): -1 | 0 | 1 {
  const d = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
  return (dir === 'rtl' && d ? -d : d) as -1 | 0 | 1;
}

/** A kit string with `{key}` placeholders filled: `kitFormat(kitStrings.syncQueued, { n: 3 })` → "3 queued". */
export function kitFormat(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}

export const nextId = (p = 'mx') => `${p}-${++uid}`;
