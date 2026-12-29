# @saidmashhud/modx-tokens

Design tokens as CSS custom properties (`--mx-*`): a gray scale, one flat brand colour, status colours, type, spacing,
radii, shadows, motion, safe-area and keyboard insets, with dark and light themes (`data-theme` on the root or
any section). Light-theme text colours meet WCAG contrast on white.

```sh
npm i @saidmashhud/modx-tokens
```

```ts
import '@saidmashhud/modx-tokens/tokens.css';
import { applyTheme, trackViewport } from '@saidmashhud/modx-tokens';
applyTheme('light');
```

Not on npm yet: build and pack it from the repository, see
[Getting started](https://saidmashhud.github.io/modx-ui/start.html).

Full docs: https://saidmashhud.github.io/modx-ui/ — source: https://github.com/saidmashhud/modx-ui — MIT.
