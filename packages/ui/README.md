# @saidmashhud/modx-ui

44 `mx-*` web components on Lit 3: buttons, form controls (form-associated: they submit, validate and reset with a
`<form>`) — text, money, checkbox, radio, switch, select, combobox, multiselect, date / range / month pickers, file
drop — popovers, command list, dialog, drawer, tooltip, toasts, tabs, accordion, alerts, progress, skeletons, badges,
a sync indicator for SyncEngine apps, navigation, display and a safe markdown renderer. Pair it with `@saidmashhud/modx-tokens`.

```sh
npm i @saidmashhud/modx-ui @saidmashhud/modx-tokens lit
```

```ts
import '@saidmashhud/modx-tokens/tokens.css';
import '@saidmashhud/modx-ui'; // registers every mx-* element
// or only what you use: import '@saidmashhud/modx-ui/button.js';
```

`lit` is a peer dependency. Strings (and the date locale) are set once with `setKitStrings()`.

Not on npm yet: build and pack it from the repository, see
[Getting started](https://saidmashhud.github.io/modx-ui/start.html).

Full docs: https://saidmashhud.github.io/modx-ui/ — source: https://github.com/saidmashhud/modx-ui — MIT.
