# Changelog

## Unreleased

- `mx-segmented` is one step taller on touch screens, the back button of `mx-breadcrumbs` has a 44px hit area.
- Icon `table`.
- Icon: `coins`.

## 0.10.0 — 2026-12-31

The atoms follow the flat look: tone instead of outlines, bigger controls, one colour for "chosen".

**Changes to make when upgrading**

- Icons: `settings` is a gear (it looked like `sun`). `openPicker({ nosearch })` for short menus. Group headings in lists are no longer uppercase.
- `--mx-indigo-*`, `--mx-violet-500` and `--mx-lilac-700` are gone. Links, focus and "done" are ink in the light theme, lime in the dark one.
- Control heights are 30 / 36 / 44 / 56px (were 28 / 32 / 36 / 48), rows 40px, headers 52px.
- `mx-chip color`: a flat tint behind the text. The dot stays on `interactive` chips.

**New**

- `--mx-fill`, `--mx-fill-hover`, `--mx-fill-active`: the ground of fields and quiet buttons, over any surface. `--mx-radius-control`.
- Secondary and danger buttons, fields, pickers and segmented controls have no outline; `prefers-contrast: more` brings it back.
- The chosen segment, filter chip and preset are filled with `--mx-brand`.
- `mx-button arrow`: the pill and the circle are joined.

## 0.9.0 — 2026-12-29

A new look: flat, loud and round. One bright colour fills whole surfaces and black stands on it.

**Changes to make when upgrading**

- The indigo accent is gone. In the light theme `--mx-accent` is black (white text on it), in the dark theme the brand lime
  (black text on it). `--mx-indigo-*` stay as plain colours for charts and labels.
- Radii grew: 6 / 10 / 14 / 20px. Buttons, segmented controls and nav items are pills.
- `mx-button size="xl"` is no longer uppercase.

**New**

- `--mx-brand` and `--mx-on-brand`: the colour for large fields, highlights and the current choice. Set these two to rebrand.
- `--mx-lime-*`, `--mx-pink-300`, `--mx-lilac-*`, `--mx-ink`.
- `mx-button arrow`: a circle with an arrow after the pill, for the one step forward on a page.
- `mx-nav-item`: the current page is a filled pill.

## 0.8.0 — 2026-12-29

- `mx-dialog`, `mx-drawer`: `guard` — once a field inside is changed, ×, Esc and the backdrop ask before closing. No
  bookkeeping of `dirty` in the app.
- `mx-checkbox`: `label`, the accessible name of a box without visible text.

## 0.7.0 — 2026-12-29

Dialogs, menus, the calendar, hints and toasts.

**Changes to make when upgrading**

- `mx-command-list`: `aria-selected` marks the chosen option (it was the highlighted one); the highlight is the class
  `active` and `aria-activedescendant`.
- `mx-toast-region` is `display: contents`; its list is in the top layer. Measure or place the list, not the host.
- An unknown icon name draws a dashed square, not a plus.
- `mx-nav-item`: the count is quiet; the current page has a bar.

**Dialogs**

- New `confirmDialog()` and `promptDialog()`: promises in place of `window.confirm()` and `prompt()`. A dangerous question
  starts on Cancel. They open over another dialog too.
- `mx-dialog`, `mx-drawer`: `description`, `padded`, `dirty` (asks before losing what was typed), cancelable
  `mx-request-close`. The title is 16px and stands out; a dialog at the top never runs past the window.
- `mx-dialog compact`: a bottom sheet on phones. Sheets close when pulled down by the handle. The main button takes the
  width, × is 44px.

**Menus** (`mx-popover`, `mx-command-list`, `openPicker()`)

- Items take `danger`, `separator` and nested `items` (opened in place, with a way back). `heading` and `onBack` for steps.
- The highlight skips what cannot be picked. Typed text is marked in the results. Multiple choice has Reset, and Done on
  phones.
- A menu grows out of its anchor on whichever side it lands, and stays with it while the page scrolls.

**Calendar**

- Leaving the typed date keeps it; one that cannot be read is explained. The month heading opens the months. Today is a dot.
- On phones: 44px days and quick buttons (today, tomorrow, in a week).
- Month names are nominative with one capital in every language ("Декабрь 2026"). New `capitalizeFirst()`.

**The rest**

- `mx-tooltip`: the pointer can move onto it, long text wraps, the next one opens at once, a text that repeats the name is
  not read twice.
- `mx-toast-region`: over dialogs, a named region, `warning` tone, `mx-toast-hold` to stop the clock, the newest four, focus
  returns after ×.
- New `mx-avatar-group`; `mx-avatar src`. `mx-breadcrumbs` folds a long trail. `mx-empty compact`, `tone="danger"`.
- Icons: `chevron-up`, `map`, `pin`, `calendar-check`, `lightbulb`, `flow`, `book`, `folder`.
- `mx-markdown`: headings stand closer to their text, tables are named, words are not cut in half.
- Forced colors: menus, dialogs and toasts have an edge.

**Fixed**

- `mx-button collapse` pushed its icon out of the button on phones (0.6.0).

## 0.6.0 — 2026-12-29

Contrast, one look for every field, a display face with Cyrillic.

**Changes to make when upgrading**

- The display font is **Geologica** (was Space Grotesk, which has no Cyrillic). Load it (`@fontsource-variable/geologica`, or
  Google Fonts), or set `--mx-font-display` yourself.
- `mx-button size="lg"` is 36px, like every other `lg` control. The 48px call to action is `size="xl"`.
- `--mx-success`, `--mx-warning`, `--mx-danger` are fills (bars, charts). Text and icons take `--mx-success-text`,
  `--mx-warning-text`, `--mx-danger-text`; washes take `--mx-*-subtle`.

**Tokens**

- New: `--mx-*-text`, `--mx-*-subtle`, `--mx-danger-fill` / `--mx-on-danger`, `--mx-status-progress` / `-review` / `-done`,
  `--mx-focus`, `--mx-border-control`, `--mx-surface-control[-hover]`, `--mx-accent-edge`, `--mx-shadow-raised`,
  `--mx-scrollbar`, `--mx-duration-color`.
- Every text, icon, focus and control-border colour is tested on every surface in both themes. Stronger hover and pressed
  washes, layered shadows, mixes in OKLab.
- `prefers-contrast: more`: control borders reach 3:1, secondary text and dividers get stronger.
- Reduced motion stops what moves and keeps colour fades. Selection, scrollbars and native controls follow the theme.

**Fields** (`mx-input`, `mx-textarea`, `mx-select`, `mx-date-picker`, `mx-combobox`, `mx-multiselect`, `mx-money-input`)

- `hint` and `error` on all of them, tied to the control for screen readers. A `required` field says it is empty once the
  person has changed and left it, or tried to submit. `*` marks required labels.
- `mx-input`: `size` is a property; `readonly`, `maxlength`, `clearable`, `unit`, a `start` slot, and a show button for passwords.
- `mx-textarea` is form-associated: `name`, `required`, `disabled`, `maxlength`, and `max-rows`. The mention list is in the top
  layer, so a dialog no longer cuts it off.
- `mx-select`: `clearable`. Without a label, its name is the placeholder with the chosen value.

**Other controls**

- `mx-button`: `toggle`, `variant="danger" solid`; `icon-only` and `collapse` are properties. Loading keeps the width; an
  icon-only button shows its label as a tooltip. **Fix:** the secondary button had no hover in the light theme.
- `mx-chip interactive` is a real button, with `selected` and `toggle`; its × is at least 24px and named after the chip.
- `mx-kbd`: ⌘ reads Ctrl off the Mac (`keyLabel()`), hidden on touch screens.
- `mx-switch` is 32 × 18 with a hover and a 44px touch target. `mx-segmented` fades the end with more to scroll.
- New icons: `eye`, `eye-off`. New string: `showPassword`.

## 0.5.0 — 2026-12-28

Overlays, focus and accessible names.

- **Fix:** the list of `mx-select` is at least as wide as its field. A field wider than 360px had its list cut off, with
  the tick of the chosen option outside. `mx-popover` takes the width as `--mx-popover-min-width`.
- **Fix:** `mx-dialog` / `mx-drawer` without anything in the `footer` slot no longer show an empty bar.
- **Fix:** a picker opened from another picker (Filter → Status) keeps the focus, and closing an overlay no longer takes
  it from a field the person has moved to. New in `base`: `mayReturnFocus()`, `deepActive()`.
- **Fix:** toasts have a gap between them.
- **Fix:** every control shows where the focus is, the month arrows of the calendar included; `mx-switch` draws one ring,
  on the track. In forced colors (Windows high contrast) the ring is an outline, so it no longer disappears.
- `aria-label` on the host reaches the control inside `mx-button`, `mx-input`, `mx-textarea`, `mx-select`,
  `mx-date-picker` (these two: with the chosen value) and `mx-switch`; `mx-button` also passes on `aria-expanded`,
  `aria-haspopup` and `aria-pressed`.
- `openPicker`: a digit picks the option whose `shortcut` it is while the search is empty (`quickKeys: false` turns it
  off). `mx-command-list` by itself only shows shortcuts, unless `quick-keys` is set.
- Touch screens: opening a list no longer raises the on-screen keyboard; it comes with a tap on the search box.
- `mx-markdown`: the language of a fenced block with `resolvers.fence`, `[[Page]]` / `[[Page|label]]` links with
  `resolvers.page` and the `mx-page-link` event, `---`, headings to `######` (shown as the third level), task lists,
  `~~strikethrough~~`, `> [!note]` callouts, images from `https://` and `/api/`.
- `mx-markdown`: GFM tables (`| a | b |` with `:--:` alignment; columns of numbers are right-aligned without it, wide
  tables scroll inside their own box) and backslash escapes (`\*`). `splitRow()` is exported from `markdown`.
- **Fix:** `mx-textarea` rendered while hidden (in a closed dialog, say) was pinned to height 0 and showed no text once
  opened. It now grows again whenever its width changes.
- Docs: the packages are not on npm yet, so the install steps build and install tarballs from the repository. The site is
  published on every push to `main`.

## 0.4.1 — 2026-11-29

- **Fix (WebKit on Linux — GTK, WPE):** a blocked submit no longer makes controls vanish. These browsers draw the
  validation bubble inside the anchor element's own user-agent shadow root, which from then on hides the anchor's
  children. `mx-checkbox` and `mx-switch` anchored it to their row / button and collapsed to 0×0 (and could not be
  clicked again); the triggers of `mx-select`, `mx-date-picker`, `mx-date-range-picker` and the `mx-file-drop` button lost
  their content. Each now anchors the bubble to an empty box laid over the control (`validationAnchor` in `base`).
  Safari on macOS, Chromium and Firefox were not affected.

## 0.4.0 — 2026-11-29

Wave 1: 19 new elements (25 → 44), the forms, status and layout pieces apps kept building by hand. Every one is
keyboard- and screen-reader-checked against the WAI-ARIA APG pattern it implements, works right to left and on phones,
uses tokens only, and is tested in Chromium, Firefox and WebKit with axe-core in both themes.

- **Forms** (all form-associated: submit, `required`, reset, a disabled `<fieldset>`, state restore):
  - `mx-checkbox` — `aria-checked` true / false / mixed (`indeterminate`; a click checks it, as natively), Space toggles.
  - `mx-radio-group` + `mx-radio` — one Tab stop, arrows move and check (mirrored in RTL), disabled radios skipped;
    vertical or `orientation="horizontal"`; `<mx-radio checked>` seeds the value.
  - `mx-combobox` — searchable single select (APG combobox + listbox, focus stays in the text box). `manual` +
    `mx-filter` (with `debounce`) + `loading` for server search; a chosen value keeps its label when results change;
    `clearable`. `matchOptions()` is the local matching.
  - `mx-multiselect` — chips inside the field (each with a named remove button; Backspace removes the last), search,
    a list that stays open, "Select all" (the shown options) / "Clear"; submits one entry per value.
  - `mx-money-input` — amount + currency. **Value format: a decimal string** (`"1234.50"`, `.`, no grouping, the
    currency's digits); `minor` reads / writes minor units. Grouping as you type in the locale (caret kept); `.` or `,`
    start the fraction where they are not the group separator; currencies TJS, USD, RUB, UZS, EUR by default
    (`currencies`); `currency-name` submits the currency too; `min` / `max` give range errors; `signed`. Helpers
    `parseMoney`, `formatMoney`, `toMinor`, `fromMinor`, `currencyDigits`, `numberSeparators`, `MONEY_CURRENCIES`.
  - `mx-date-range-picker` — `mx-date-picker` in range mode (same calendar, keys, typed dates, sheet on phones) with
    `presets` (`rangePresets()`: last 7 / 30 days, this month, last month), `startDay` / `endDay`, `start-name` /
    `end-name`.
  - `mx-file-drop` — drop or choose; `accept`, `max-size`, `multiple` checked, refused files listed (`role="alert"`) and
    reported on `mx-reject`; the list has per-file remove buttons; submits the files (multipart). Only the button on
    touch screens. No upload logic. `formatBytes()`, `fileAccepted()`.
- **Status:** `mx-progress` (determinate / indeterminate, label, `show-value`, still for reduced motion),
  `mx-skeleton` (text lines / rect / circle, `aria-hidden`), `mx-alert` (info / success / warning / danger — alert vs
  status role, `dismissible` with a cancelable `mx-dismiss`, `actions` slot), `mx-badge` (count, `max` → "99+", `dot`,
  sits on a slotted element's corner, `label` for assistive tech), `mx-sync-indicator` (online / syncing / offline /
  queued N / error): `.engine = sync` follows a modx-store `SyncEngine` (`status$` and the queue length, read
  structurally — no store dependency), or `bindSyncIndicator()` / `syncIndicatorState()`.
- **Layout:** `mx-tabs` + `mx-tab` + `mx-tab-panel` (roving tabindex, ← / → mirrored in RTL, Home / End, `activation`
  auto / manual, `orientation="vertical"`, the list scrolls on phones), `mx-accordion` + `mx-accordion-item` (single or
  `multiple`, ↓ / ↑ / Home / End between headings, closed content inert, height animated), `mx-drawer` (native modal
  `<dialog>`: focus trap, Esc, backdrop, focus return, pickers mount inside; `placement` start / end / left / right /
  bottom; on phones a side drawer leaves a strip of the page and a bottom drawer sits on the keyboard).
- **Shared:** `mx-dialog` and `mx-drawer` extend a new `MxModal` base (no change to `mx-dialog`'s API). Fix: closing a
  dialog and opening it again before the close event arrived closed it again. `mx-command-list` `nofilter` (show
  `items` as given). `FormState.invalid` (a validity flag other than `valueMissing`). New kit strings (`selectAll`,
  `currency`, `rangeUnderflow`, `rangeOverflow`, `dropFiles`, `browse`, `browseOne`, `fileTooLarge`,
  `fileTypeRejected`, `sync*`, `last7Days`, `last30Days`, `lastMonth`) and `kitFormat()` for their `{placeholders}`.
  Icons `upload`, `minus`. The manifest hides Lit states inherited from a shared base class.
- **Docs:** a page with live demos for each new element (Fields, Overlays, Layout, Status groups), the forms table and
  the store guide (binding the sync indicator) updated.

## 0.3.0 — 2026-11-25

Toward 1.0: real-browser tests, right-to-left, a docs site.

- **Browser tests.** `npm run test:browser` runs component tests in Chromium, Firefox and WebKit (Vitest browser mode,
  Playwright): buttons submitting / resetting real forms through ElementInternals, inputs, select, switch, date picker
  (day, range, month: keyboard, typed dates by locale, form value / validity / reset), dialog (Esc, focus trap and
  return, backdrop vs drag), command list, `openPicker`, tooltip, toasts, segmented, display and navigation elements,
  RTL and live strings — each rendered component also checked with axe-core in the dark and light themes.
  `npm run test:visual` compares screenshots of key components (light, dark, RTL) with per-platform baselines. CI has a
  `browser` job.
- **Fixes the tests found.** `mx-dialog` closed when a text selection dragged out of it ended on the backdrop; it now
  also returns focus to what had it. The date grid put `aria-selected` on plain buttons (the buttons are now the grid
  cells; the month grid has rows; month cells are named "Jun 2026"); `aria-required` on the date picker's trigger is
  gone (not allowed on a button). `position()` measured an opening popover while its enter transition still scaled
  it, so end-aligned overlays ended ~3 px past the anchor. `mx-textarea` used `aria-expanded` on a textbox (now
  `aria-activedescendant`). `mx-segmented` without a value could not be reached by Tab. Text below 4.5:1: the danger
  button's hover, command-list group heads and hints, "No results", trigger placeholders, out-of-month days, weekday
  heads, the `mx-stat` hint (all now `--mx-text-muted`; `--mx-text-faint` is for icons, separators and native
  placeholders). `mx-avatar` initials are dark on light user colours. Markdown links are underlined.
- **Keyboard.** `mx-segmented`: ↑ / ↓ / Home / End as well; `mx-command-list`: Home / End (with an empty query);
  `aria-checked` only on chosen options in single-select.
- **Right to left.** Components follow the nearest `dir` (or CSS `direction`): logical properties everywhere;
  `position()` start / end placements are logical (`right-start` opens on the inline-end side); `openPicker()` carries
  the anchor's direction; toasts at the inline end; the switch thumb on the logical side; ← / → mirrored in the date
  grid, month grid and segmented control; `mx-icon` mirrors chevrons, `arrow-left`, `arrow-up-right`, `undo`, `redo`
  under `:dir(rtl)` (`no-mirror` opts out). New exports `directionOf()`, `inlineStep()`, `DIRECTIONAL_ICONS`;
  `monthKeyMove()` takes a direction.
- **i18n.** `setKitStrings()` re-renders every mounted element (and `onKitStrings()` tells app code);
  `kitStrings.breadcrumb` names the breadcrumb nav (was a hard-coded "Breadcrumb"). Command-list placeholder and empty
  text default to the current strings at render time.
- **Toasts** show a tone icon (info, check, alert — new icons `info`, `alert`) instead of a coloured side stripe.
- **Tokens.** `data-theme="auto"` follows `prefers-color-scheme`; `data-theme="dark"` scopes a dark section inside a
  light page; `applyTheme('auto')`, `resolvedTheme()`.
- **Custom Elements Manifest.** JSDoc on every component (tag, properties, events, slots, CSS parts, custom
  properties, methods); `npm run build` writes `custom-elements.json` into `packages/ui/dist`, and the package.json has
  `"customElements"`.
- **Docs site** (`site/`, nothing published): guides and a page per component with live demos (page / light / dark,
  RTL) and API tables from the manifest. `npm run docs:dev`, `docs:build` → `site/dist`, `docs:shots` (screenshots +
  axe); `.github/workflows/pages.yml` deploys to GitHub Pages only when run by hand.

## 0.2.0 — 2026-11-25

Hardening, a month picker, and the npm scope.

- **Package names:** `@modx/ui`, `@modx/tokens`, `@modx/store` are now `@saidmashhud/modx-ui`,
  `@saidmashhud/modx-tokens`, `@saidmashhud/modx-store` (the `@modx` npm scope belongs to someone else).
  Update imports accordingly.
- Design (v21): no monospace anywhere — tabular figures on the sans; the mod-x site's design language (iso line
  work, stats, enter motion); phones and installed apps (safe areas, keyboard, touch targets).

- **Packaging** (nothing published). `npm run build` (`scripts/build-packages.mjs`) builds each package into
  `packages/<name>/dist` as a publishable package: tsc output with `.d.ts` and source maps, LICENSE, README, and a
  manifest whose `exports` point at the built files with `types`. The source manifests keep pointing at `src/*.ts`
  (vendored copies, like mod-x's, need no build) and refuse `npm publish` (`prepublishOnly` guard). Each package
  gets LICENSE + README in `files`; `lit` moves to `peerDependencies` (and `devDependencies`) of `@saidmashhud/modx-ui`;
  `sideEffects`: the element-registering modules of `@saidmashhud/modx-ui`, `*.css` for `@saidmashhud/modx-tokens`, `false` for
  `@saidmashhud/modx-store`.
- `mx-tooltip`: the text now reaches assistive tech — it is set as `aria-description` on the slotted trigger
  (the old `aria-describedby` on the `<slot>` pointed across the shadow boundary and described nothing), with the
  shortcut ("Archive (E)"); the trigger's own description is restored when the tooltip goes. `mx-button` passes a
  host `aria-description` on to its inner button. Escape dismisses a shown tooltip without moving focus.
- `mx-spinner` and `mx-button loading`: for `prefers-reduced-motion` the ring stops turning and breathes
  (opacity) instead. Shared `spinner` styles in `base.ts` (`.spinner`).
- Light theme contrast (WCAG): `--mx-text-muted` → `--mx-gray-550` #6b6c70 (5.2:1 on white, was 4.1), `--mx-text-faint`
  → `--mx-gray-450` #8a8a8a (3.5:1, was 2.5; placeholders and hints only), `--mx-danger` → `--mx-red-600` #cf3036
  (5.1:1, was 3.4). New primitives `--mx-gray-450`, `--mx-gray-550`, `--mx-red-600`; the dark theme is unchanged.
  A test computes the ratios from tokens.css.
- SyncEngine `maxRetries` defaults to 8 (`DEFAULT_MAX_RETRIES`) instead of no limit: a write the server keeps
  failing (5xx / 408 / 429) is rejected after that, rolled back and reported on `rejected$`, and the writes behind it
  go out (before, one failing write blocked the queue forever). Network failures still keep writes queued. Pass
  `Infinity` for the old behaviour. The next write no longer inherits the failed one's backoff.
- SyncEngine `storageError$`: a snapshot save that throws or rejects (quota exceeded, private mode) is reported
  instead of swallowed. `localStorageSync` rethrows save errors for it, or calls `onError` when given.
- **Month picker.** `mx-date-picker mode="month"` replaces `<input type="month">`: `value` / `min` / `max` are
  "YYYY-MM" (like the native input), the trigger reads "ноябрь 2026" / "November 2026" (nominative, no "г."), the
  popover has the year with previous / next buttons over a 4 × 3 grid of months (3 × 4 on phones); arrows, PageUp /
  PageDown (year), Home / End, Enter, Esc; footer "This month" / "Clear"; form-associated (submits "YYYY-MM").
  Emits `{ value, month }`. Kit strings `pickMonth`, `thisMonth`, `prevYear`, `nextYear`. Helpers `parseMonth`,
  `formatMonth`, `shortMonth`, `addMonthsYm`, `monthKeyMove`, `monthDisabled`. `value` / `min` / `max` of the
  day picker now also accept "YYYY-MM-DD" strings (typed `number | string | null`).
- **SyncEngine snapshots know whose they are.** Snapshots carry `v` (schema version, `schemaVersion` option,
  default 1) and `owner` (`owner` option: user id or `user@workspace`). A stored snapshot of another owner or version
  is not hydrated: its queued writes are dropped, never sent, and reported on `discarded$` (`{ reason, pending,
  owner, v }`) so the app can warn; the other owner's data is overwritten at once. Snapshots written before (no
  `v`, no `owner`) still hydrate into engines without an `owner`. Breaking only for engines that now set `owner`:
  their first start discards the unowned snapshot.
- **Several tabs.** `localStorageSync(key, { owner })` scopes the key (`key:owner`) and merges on every save with
  what another tab stored: the union of both queues by opId, minus writes either tab finished (snapshots keep the
  recent `done` opIds), the base of whichever saw the higher seq. `mergeSnapshots(stored, next)` and
  `snapshotMismatch(raw, { v, owner })` are exported for custom storages.
- **Forms.** `mx-input`, `mx-select`, `mx-date-picker`, `mx-switch` and `mx-button` are form-associated custom
  elements (ElementInternals). Inside a `<form>` the fields submit under `name` (`mx-select multiple` and a date range
  as repeated entries, dates as `YYYY-MM-DD`, `mx-switch` like a checkbox with `value`, default "on"), `required`
  blocks submission with the browser's bubble (`kitStrings.valueMissing`), reset restores the initial attributes, a
  disabled `<fieldset>` disables them, back/forward restores their state. `form`, `validity`, `validationMessage`,
  `checkValidity()`, `reportValidity()` on each. New props: `name` on all four, `disabled` on `mx-input`, `required` on
  `mx-select` / `mx-date-picker` / `mx-switch`. `mx-button type="submit"` submits the form ElementInternals names
  (so the `form` attribute works), `type="reset"` resets it. Where ElementInternals is missing, everything behaves
  as before. Helpers: `FormControl`, `attachFormInternals`, `applyFormState`, `formDataOf`.
- `mx-date-picker`: typed dates are read in the locale's order — the order the text box shows them (en-US
  `11/21/2026`, ru-RU / de-DE `21.11.2026`), plus ISO `2026-11-21` everywhere. Before, en-US displayed month first
  but parsed day first. `kitStrings.dateFormatHint` now defaults to `''`: the hint is derived from the locale
  (`mm/dd/yyyy`, `dd.mm.yyyy`); set it only to translate the letters, in the locale's order. New `dateOrder(locale)`,
  `dateHint(locale)`; `parseTypedDay(text, locale = kitStrings.locale)`.
- **The site's design language in the kit.** `mx-illustration` (`scene`: stack | plan | columns | module) and
  `iso(boxes, unit, plane)` — the isometric hairline drawings of the mod-x site, with one indigo module that settles
  gently (still for reduced motion). `mx-empty` shows a scene picked from its `icon` (or `scene`; `scene="none"` keeps
  the glyph) and a larger display heading. `mx-stat` — a figure with its label, the site's facts strip: display type,
  tight tracking, tabular figures, optional hint, `tone`, `divided` hairline. `enter` — keyframes for content
  arriving (`--mx-duration-enter`). Tokens `--mx-tracking-display`, `--mx-tracking-title`, `--mx-duration-enter`.
  `mx-kbd` gets the site's key cap (2 px bottom edge); `mx-nav-item` counts in the accent text colour, hover eased.
- **No monospace.** `@saidmashhud/modx-tokens` drops `--mx-font-mono` (and the JetBrains Mono stack); numbers, ids, code and
  eyebrows use the sans with tabular figures (`--mx-numeric: tabular-nums`). `mx-markdown` code, the command list's
  group labels and the date picker's weekday row follow. Apps that still reference `--mx-font-mono` should switch to
  `var(--mx-font-sans)` + `font-variant-numeric: tabular-nums`.
- `mx-input` / `mx-textarea`: `autofocus` is skipped on touch-only devices. On iOS a script focus outside a tap left a field looking focused but ignoring typing (seen on the sign-in form).

Phones and installed web apps (iOS standalone).

- `@saidmashhud/modx-tokens`: `--mx-safe-top|right|bottom|left` (the `env(safe-area-inset-*)` values with a 0 fallback). Kit
  components use them instead of `env()`, so apps can lay out against them and tests can emulate a notch.
- `@saidmashhud/modx-tokens`: `trackViewport(root?, { threshold?, pinScroll? })` follows the on-screen keyboard through
  `visualViewport` and keeps `--mx-viewport-height` / `--mx-keyboard-inset` and `data-keyboard` on the root (iOS does
  not shrink `dvh` or fixed layouts when the keyboard opens). Ignores toolbar-sized changes and pinch zoom.
- `mx-dialog` (full screen on phones): height follows `--mx-viewport-height`, so the footer stays above the keyboard;
  the side insets are padded in landscape; the home-indicator gap is dropped while the keyboard is open.
- `mx-popover` bottom sheets sit on top of the keyboard (`--mx-keyboard-inset`) and never grow under the status bar.
- `mx-toast-region` on phones clears the home indicator and the keyboard.
- `mx-button`: on touch screens the hit area grows to at least 44 × 44 px around `sm` / `md` buttons without
  changing their look; no tap highlight or text selection on long press.
- `mx-segmented`: when the options scroll (narrow screens), the selected one is scrolled into view; options no longer shrink.
- `mx-nav-item`: 40 px rows on touch screens.
- `mx-command-list`: 44 px options on touch screens; shortcut hints are hidden where there is no keyboard.
- Fix: a full-screen `mx-dialog` on phones stayed 24 px low after opening (the slide-in offset outlived the
  animation), so its footer was cut off at the bottom edge.

`@saidmashhud/modx-store` `SyncEngine`: idempotency keys.

- Every write — create, update, remove and `call()` — is sent with `Idempotency-Key: <opId>`. The key is the
  same on every retry of that queued write and survives reloads (the `opId` is persisted with the queue), so a
  write the server applied but whose answer was lost (a network drop) is answered from the server's record on
  retry instead of creating a duplicate row or applying a relative change twice. Servers that ignore the
  header behave as before.
- `idempotency: { header?, key?(write) }` changes the header name or derives another key; `idempotency: false`
  sends none. `opId: () => string` replaces the id generator.
- Default `opId`s are now `op_<time>_<counter>_<random>`: unique across tabs and devices of one account (the
  previous `op_<time>_<counter>` could repeat between two tabs in the same millisecond), 1–128 printable ASCII.

`@saidmashhud/modx-store` `SyncEngine`: hooks for apps with more than plain collections (needed to run mod-x's workspace on it).

- `call(spec)`: queue a request to any endpoint in order with the other writes, with optimistic `patches` and
  `puts` until it settles; the response's rows settle it (`result`: one row, an array, or `{ [result]: rows }`
  — multi-row responses such as batch updates), or a `refresh` list is fetched after it.
- `update(entity, id, patch, { local })`: fields shown optimistically but never sent (server-derived values).
- `{ history: false }` on create / update / remove, for apps with their own undo; `undoLimit: 0` now keeps no
  history (it used to keep growing).
- Endpoint builders get a context: `create(row, { write, current })` etc. — the write's `opId` and the row as
  the UI sees it (or as last confirmed when the write removes it), e.g. for paths that depend on the row.
- Echo reconciliation: a `put` change whose `client_id` is a pending create's `opId` settles that create at
  once (temp → real id), so the row isn't shown twice while the HTTP answer is still on its way.
- A write queued after its temporary id was mapped is sent with the real id (also inside data).
- `mapBootstrap(data, prev)`: custom bootstrap → tables, keeping rows the payload doesn't carry;
  `bootstrapped$` emits each payload.
- `putRows(entity, rows)` / `updateBase(fn)`: server rows fetched outside bootstrap and the feed.
- `events$`: named SSE events that are not changes (typing, presence, co-editing signals).
- `changes$`: applied changes (new ones only) with the base before them, for derived state such as unread counts.
- `probe: true`: before reopening a dropped stream, GET the changes since `seq`; a 4xx (signed out, membership
  removed...) stops the engine with status `'error'` and `lost$`, instead of reconnecting forever (EventSource
  hides HTTP statuses). A 4xx on bootstrap also emits `lost$`.
- `maxRetries`: server errors (5xx, 408, 429) per write before it is rejected; network failures still keep it queued.
- `saveDebounceMs`: coalesce storage writes (flushed on `stop()`).
- `resolveId(id)`.
- Changes endpoints may answer `{ changes: [...] }` as well as `[...]`.
- Robustness: stored snapshots are validated (`normalizeSnapshot`) — a broken one, or one missing a collection,
  means a fresh bootstrap instead of a crash; a throwing `storage.load()` too; writes queued before hydration
  are kept; concurrent bootstraps (reset + 410) are merged; a `reset` whose bootstrap fails no longer leaves an
  unhandled rejection, and its status returns to `'live'` (it used to stay `'bootstrapping'`); after a write's network error the status returns to `'live'` (not `'reconnecting'`)
  when the stream is still up; browser `offline` / `online` events update the status and reconnect at once.

## 0.1.0 — 2026-11-21

First public version, extracted from a production tracker front end.

- `@saidmashhud/modx-ui`: mx-* web components on Lit 3 — button, icon set, input, textarea, segmented control, switch,
  select, date picker, command list, popover, dialog, tooltip, toasts, navigation items, breadcrumbs,
  avatar, chip, status and priority glyphs, empty state, spinner, markdown renderer (no innerHTML), and
  `ObserveController` for binding RxJS-compatible streams to a host.
- `@saidmashhud/modx-tokens`: CSS custom properties with dark and light themes, typed references and theme helpers.
- `@saidmashhud/modx-store`: Store / reducers / effects on RxJS, memoized selectors, immutable tables, an HTTP + SSE
  transport, `SyncEngine` (bootstrap, SSE catch-up with 410 → re-bootstrap, optimistic writes with
  rollback, offline queue kept in storage, temporary ids, undo / redo), query helpers, a typed router with
  an RxJS `UiRouter`, client-side OT compatible with modx-core.
- `examples/todo`: the kit and `SyncEngine` against modx-core's todo server.
