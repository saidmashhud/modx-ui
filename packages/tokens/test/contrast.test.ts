import { describe, expect, it } from 'vitest';

/* node:fs without @types/node (the repo typechecks for the browser) */
type Fs = { readFileSync(p: URL, enc: 'utf8'): string };
const fs = (globalThis as unknown as { process: { getBuiltinModule(id: string): Fs } }).process.getBuiltinModule('node:fs');
const css = fs.readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');

/** Custom properties declared in the first block whose selector matches. */
function block(selector: RegExp): Record<string, string> {
  const m = new RegExp(`${selector.source}[^{]*\\{([^}]*)\\}`).exec(css);
  if (!m) throw new Error(`no block ${selector}`);
  const out: Record<string, string> = {};
  for (const d of m[1]!.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--mx-[\w-]+)\s*:\s*([^;]+);/g)) out[d[1]!] = d[2]!.trim();
  return out;
}
const root = block(/:root\s*/);
const light = { ...root, ...block(/:root\[data-theme="light"\],\s*\[data-theme="light"\]\s*/) };
const resolve = (vars: Record<string, string>, v: string): string => {
  const m = /^var\((--mx-[\w-]+)\)$/.exec(v);
  return m ? resolve(vars, vars[m[1]!] ?? '') : v;
};
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
type Rgb = [number, number, number];
const rgb = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const toHex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
/** A token as an opaque colour on `ground` (rgba() values are laid over it). */
const on = (vars: Record<string, string>, name: string, ground: string): string => {
  const v = resolve(vars, vars[name] ?? '');
  const a = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(v);
  if (a) { const g = rgb(ground), k = +a[4]!; return toHex([1, 2, 3].map((i) => +a[i]! * k + g[i - 1]! * (1 - k)) as Rgb); }
  expect(v, name).toMatch(/^#[0-9a-f]{6}$/i);
  return v;
};
const SURFACES = ['--mx-bg-sunken', '--mx-bg', '--mx-surface', '--mx-surface-raised', '--mx-surface-overlay', '--mx-surface-control', '--mx-surface-control-hover'];
const MIN: [string, number][] = [
  ['--mx-text', 7], ['--mx-text-secondary', 7], ['--mx-text-muted', 4.5], ['--mx-text-faint', 3], ['--mx-accent-text', 4.5],
  ['--mx-success-text', 4.5], ['--mx-warning-text', 4.5], ['--mx-danger-text', 4.5],
  ['--mx-status-progress', 3], ['--mx-status-review', 3], ['--mx-status-done', 3], ['--mx-focus', 3], ['--mx-border-control', 1.85],
];

describe.each([['dark', root], ['light', light]] as const)('%s theme contrast (WCAG 2.x), every surface', (theme, vars) => {
  it.each(MIN)('%s ≥ %s:1', (name, min) => {
    for (const s of SURFACES) { const g = on(vars, s, '#000000'); expect(ratio(on(vars, name, g), g), `${name} on ${s}`).toBeGreaterThanOrEqual(min); }
  });
  it('text inside fields and quiet buttons (--mx-fill over every surface)', () => {
    for (const s of SURFACES.slice(0, 5)) {
      const g = on(vars, '--mx-fill', on(vars, s, '#000000'));
      for (const [name, min] of [['--mx-text', 7], ['--mx-text-muted', 4.5], ['--mx-text-faint', 3]] as const) expect(ratio(on(vars, name, g), g), `${name} on ${s}`).toBeGreaterThanOrEqual(min);
    }
  });
  it('text on fills', () => {
    expect(ratio(on(vars, '--mx-on-accent', '#000000'), on(vars, '--mx-accent', '#000000'))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(on(vars, '--mx-on-danger', '#000000'), on(vars, '--mx-danger-fill', '#000000'))).toBeGreaterThanOrEqual(4.5);
  });
  it('prefers-contrast: more brings control borders to 3:1', () => {
    const more = { ...vars, ...block(theme === 'dark' ? /@media \(prefers-contrast: more\) \{\s*:root, \[data-theme="dark"\]\s*/ : /:root\[data-theme="light"\], \[data-theme="light"\]\s*/) };
    for (const s of SURFACES) { const g = on(more, s, '#000000'); expect(ratio(on(more, '--mx-border-control', g), g), s).toBeGreaterThanOrEqual(3); }
  });
});

describe('data-theme="auto"', () => {
  it('declares exactly the light theme under prefers-color-scheme: light', () => {
    const auto = block(/@media \(prefers-color-scheme: light\)\s*\{\s*:root\[data-theme="auto"\],\s*\[data-theme="auto"\]\s*/);
    const lightOnly = block(/:root\[data-theme="light"\],\s*\[data-theme="light"\]\s*/);
    expect(auto).toEqual(lightOnly);
    expect(Object.keys(lightOnly).length).toBeGreaterThan(35);
  });
});

describe('data-theme="dark" on a section', () => {
  it('re-declares the dark semantic layer exactly as :root has it', () => {
    const dark = block(/\n\[data-theme="dark"\]\s*/);
    expect(Object.keys(dark).length).toBeGreaterThan(20);
    for (const [k, v] of Object.entries(dark)) expect(v, k).toBe(root[k]);
  });
});
