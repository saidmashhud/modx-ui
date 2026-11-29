import { css, html, nothing } from 'lit';
import { base, define, kitFormat, kitStrings, MxElement, validationAnchor, nextId } from './base.js';
import { FormControl } from './form-control.js';
import './icons.js';

/** "2.4 MB", "820 KB", "12 bytes" in `locale` (powers of 1000, like the platform's file dialogs). */
export function formatBytes(n: number, locale: string = kitStrings.locale): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;
  let i = 0, v = n;
  while (v >= 1000 && i < units.length - 1) { v /= 1000; i++; }
  try {
    return new Intl.NumberFormat(locale, { style: 'unit', unit: units[i], unitDisplay: i ? 'short' : 'long', maximumFractionDigits: v < 10 && i ? 1 : 0 }).format(v);
  } catch {
    return `${Math.round(v)} ${['B', 'KB', 'MB', 'GB'][i]}`;
  }
}

/** Does `file` match an `accept` list ("image/*,.pdf,application/zip"), as the native file input reads it? Empty: anything. */
export function fileAccepted(file: { name: string; type: string }, accept: string): boolean {
  const list = accept.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!list.length) return true;
  const name = file.name.toLowerCase(), type = (file.type || '').toLowerCase();
  return list.some((a) => (a.startsWith('.') ? name.endsWith(a) : a.endsWith('/*') ? type.startsWith(a.slice(0, -1)) : type === a));
}

export interface FileRejection { file: File; reason: 'type' | 'size'; message: string }

/**
 * Drop files on the zone or choose them (the button opens the system picker; on touch screens only the button is
 * offered — there is nothing to drag). `accept` (as the native input: "image/*,.pdf"), `max-size` (bytes) and
 * `multiple` are checked here: refused files are listed under the zone (`role="alert"`) and reported on `mx-reject`.
 * The chosen files are listed with their size and a remove button. No uploading: read `files`, or the form data.
 * Form-associated: submits each file under `name` (a multipart form), `required` blocks submission while empty,
 * reset empties it, a disabled <fieldset> disables it.
 *
 * @tagname mx-file-drop
 * @fires mx-change - The list changed (added or removed); detail: the `File[]`.
 * @fires mx-reject - Some files were refused; detail: `{ file, reason: 'type' | 'size', message }[]`.
 * @slot - Extra text in the zone (formats and limits, "PDF or PNG, up to 10 MB").
 * @csspart zone - The drop area.
 * @csspart list - The list of chosen files.
 */
export class MxFileDrop extends MxElement {
  static formAssociated = true;
  static properties = {
    files: { attribute: false },
    accept: { type: String },
    maxSize: { type: Number, attribute: 'max-size' },
    multiple: { type: Boolean, reflect: true },
    name: { type: String, reflect: true },
    label: { type: String },
    required: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    dragging: { state: true },
    rejected: { state: true },
    formDisabled: { state: true },
  };
  /** The chosen files. */
  declare files: File[];
  /** Accepted types, as the native input's `accept` ("image/*,.pdf"); empty: any. */
  declare accept: string;
  /** Largest file in bytes (0: no limit). */
  declare maxSize: number;
  /** Keep several files (otherwise a new one replaces the old). */
  declare multiple: boolean;
  /** Name the files are submitted under. */
  declare name: string;
  /** Visible label above the zone (also the button's group name). */
  declare label: string;
  /** At least one file (form validity). */
  declare required: boolean;
  declare disabled: boolean;
  declare dragging: boolean;
  declare rejected: FileRejection[];
  declare formDisabled: boolean;
  private uid = nextId('fd');
  private fc = new FormControl(this);
  private depth = 0;

  static shadowRootOptions = { ...MxElement.shadowRootOptions, delegatesFocus: true };

  constructor() {
    super();
    this.files = [];
    this.accept = '';
    this.maxSize = 0;
    this.multiple = false;
    this.name = '';
    this.label = '';
    this.required = false;
    this.disabled = false;
    this.dragging = false;
    this.rejected = [];
    this.formDisabled = false;
  }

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
  formResetCallback() { this.files = []; this.rejected = []; }
  formDisabledCallback(disabled: boolean) { this.formDisabled = disabled; }
  protected updated() {
    let value: FormData | null = null;
    if (typeof FormData !== 'undefined') {
      value = new FormData();
      if (this.name) for (const f of this.files) value.append(this.name, f, f.name);
    }
    this.fc.sync({ value, missing: this.required && !this.files.length, message: kitStrings.valueMissing, anchor: this.renderRoot.querySelector<HTMLElement>('.mx-vanchor') });
  }
  private get off(): boolean { return this.disabled || this.formDisabled; }

  /** Open the system file picker. */
  browse() {
    if (this.off) return;
    this.renderRoot.querySelector<HTMLInputElement>('input[type="file"]')?.click();
  }

  /** Add files as if they were dropped (checked against `accept`, `max-size`, `multiple`). */
  addFiles(list: Iterable<File>) {
    const ok: File[] = [], bad: FileRejection[] = [];
    for (const file of list) {
      if (!fileAccepted(file, this.accept)) bad.push({ file, reason: 'type', message: kitFormat(kitStrings.fileTypeRejected, { name: file.name }) });
      else if (this.maxSize > 0 && file.size > this.maxSize) bad.push({ file, reason: 'size', message: kitFormat(kitStrings.fileTooLarge, { name: file.name, max: formatBytes(this.maxSize) }) });
      else ok.push(file);
    }
    this.rejected = bad;
    if (bad.length) this.emit<FileRejection[]>('mx-reject', bad);
    if (!ok.length) return;
    const same = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
    this.files = this.multiple ? [...this.files, ...ok.filter((f) => !this.files.some((g) => same(f, g)))] : [ok[ok.length - 1]!];
    this.emit<File[]>('mx-change', this.files);
  }

  /** Remove one chosen file. */
  removeFile(file: File) {
    const i = this.files.indexOf(file);
    if (i < 0) return;
    this.files = this.files.filter((f) => f !== file);
    this.emit<File[]>('mx-change', this.files);
    /* focus the next remove button, or the browse button when the list is empty */
    this.updateComplete.then(() => {
      const xs = this.renderRoot.querySelectorAll<HTMLElement>('.rm');
      (xs[Math.min(i, xs.length - 1)] ?? this.renderRoot.querySelector<HTMLElement>('.browse'))?.focus();
    });
  }

  private onDrag(e: DragEvent, kind: 'enter' | 'over' | 'leave' | 'drop') {
    if (this.off || !e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    if (kind === 'enter') { this.depth++; this.dragging = true; }
    else if (kind === 'over') e.dataTransfer.dropEffect = 'copy';
    else if (kind === 'leave') { this.depth = Math.max(0, this.depth - 1); if (!this.depth) this.dragging = false; }
    else {
      this.depth = 0;
      this.dragging = false;
      this.addFiles([...e.dataTransfer.files]);
    }
  }

  static styles = [base, css`
    :host { display: block; }
    .field { display: grid; gap: 6px; }
    .lbl { font-size: var(--mx-text-sm); color: var(--mx-text-muted); font-weight: var(--mx-weight-medium); }
    .zone { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--mx-space-2); padding: var(--mx-space-6) var(--mx-space-4);
      border: 1px dashed var(--mx-border-strong); border-radius: var(--mx-radius-lg); background: var(--mx-bg-sunken); text-align: center;
      color: var(--mx-text-muted); font-size: var(--mx-text-md); cursor: pointer;
      transition: border-color var(--mx-duration-fast) var(--mx-ease-out), background-color var(--mx-duration-fast) var(--mx-ease-out); }
    .zone:hover { border-color: var(--mx-text-faint); }
    .zone.drag { border-color: var(--mx-accent); border-style: solid; background: var(--mx-surface-selected); color: var(--mx-text); }
    :host([disabled]) .zone, .zone.off { opacity: 0.5; cursor: default; pointer-events: none; }
    .glyph { display: grid; place-items: center; width: 36px; height: 36px; border-radius: var(--mx-radius-lg); border: 1px solid var(--mx-border-strong); color: var(--mx-accent-text); }
    .line { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px; }
    .browse { all: unset; box-sizing: border-box; position: relative; display: inline-flex; align-items: center; height: var(--mx-control-sm); padding: 0 var(--mx-space-3);
      border-radius: var(--mx-radius-md); border: 1px solid var(--mx-border-strong); background: var(--mx-surface); color: var(--mx-text);
      font-size: var(--mx-text-md); font-weight: var(--mx-weight-medium); cursor: pointer; }
    .browse:hover { background: var(--mx-surface-hover); }
    .browse:focus-visible { box-shadow: var(--mx-focus-ring); }
    .hint { font-size: var(--mx-text-sm); color: var(--mx-text-muted); }
    /* touch screens: nothing to drag — just the button */
    @media (hover: none) { .drop-text { display: none; } .zone { padding: var(--mx-space-4); } .browse { height: var(--mx-control-lg); } }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
    li { display: flex; align-items: center; gap: var(--mx-space-2); min-height: var(--mx-control-md); padding: 0 var(--mx-space-1) 0 var(--mx-space-2);
      border-radius: var(--mx-radius-md); font-size: var(--mx-text-md); color: var(--mx-text-secondary); }
    li:hover { background: var(--mx-surface-hover); }
    .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--mx-text); }
    .size { flex: none; color: var(--mx-text-muted); font-size: var(--mx-text-sm); font-variant-numeric: tabular-nums; }
    .rm { all: unset; flex: none; display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: var(--mx-radius-md); color: var(--mx-text-muted); cursor: pointer; }
    .rm:hover { background: var(--mx-surface-active); color: var(--mx-text); }
    .rm:focus-visible { box-shadow: var(--mx-focus-ring); }
    @media (pointer: coarse) { .rm { width: 44px; height: 44px; } }
    .errors { margin: 0; padding: 0; list-style: none; color: var(--mx-danger); font-size: var(--mx-text-sm); display: grid; gap: 2px; }
    .errors:empty { display: none; }
    .errors p { margin: 0; }
  `];

  render() {
    const off = this.off;
    return html`<div class="field" role="group" aria-labelledby=${this.label ? `${this.uid}-l` : nothing}>
      ${this.label ? html`<span class="lbl" id="${this.uid}-l">${this.label}</span>` : nothing}
      <div class="zone ${this.dragging ? 'drag' : ''} ${off ? 'off' : ''}" part="zone"
        @click=${(e: Event) => { if (!(e.target as Element).closest('button')) this.browse(); }}
        @dragenter=${(e: DragEvent) => this.onDrag(e, 'enter')} @dragover=${(e: DragEvent) => this.onDrag(e, 'over')}
        @dragleave=${(e: DragEvent) => this.onDrag(e, 'leave')} @drop=${(e: DragEvent) => this.onDrag(e, 'drop')}>
        <span class="glyph"><mx-icon name="upload" size="18"></mx-icon></span>
        <span class="line"><span class="drop-text">${kitStrings.dropFiles}</span>
          <button class="browse" type="button" ?disabled=${off} aria-describedby="${this.uid}-h"
            aria-label=${this.label ? `${this.multiple ? kitStrings.browse : kitStrings.browseOne}, ${this.label}` : nothing}
            @click=${() => this.browse()}>${validationAnchor}${this.multiple ? kitStrings.browse : kitStrings.browseOne}</button></span>
        <span class="hint" id="${this.uid}-h" hidden><slot @slotchange=${(e: Event) => {
          const slot = e.target as HTMLSlotElement;
          slot.parentElement!.hidden = !slot.assignedNodes({ flatten: true }).some((n) => n.nodeType === 1 || (n.textContent ?? '').trim());
        }}></slot></span>
        <input type="file" hidden tabindex="-1" accept=${this.accept || nothing} ?multiple=${this.multiple} ?disabled=${off}
          @change=${(e: Event) => { const i = e.target as HTMLInputElement; this.addFiles([...(i.files ?? [])]); i.value = ''; }} />
      </div>
      ${this.files.length ? html`<ul part="list" aria-label=${this.label || kitStrings.browse}>${this.files.map((f) => html`<li>
        <mx-icon name="file" size="14"></mx-icon><span class="name" title=${f.name}>${f.name}</span><span class="size">${formatBytes(f.size)}</span>
        <button class="rm" type="button" aria-label="${kitStrings.remove} ${f.name}" ?disabled=${off} @click=${() => this.removeFile(f)}><mx-icon name="x" size="12"></mx-icon></button>
      </li>`)}</ul>` : nothing}
      <div class="errors" role="alert">${this.rejected.map((r) => html`<p>${r.message}</p>`)}</div>
    </div>`;
  }
}
define('mx-file-drop', MxFileDrop);

declare global {
  interface HTMLElementTagNameMap { 'mx-file-drop': MxFileDrop }
}
