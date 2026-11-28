import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../../packages/ui/src/index.js';
import type { MxCombobox, MxMultiselect } from '../../packages/ui/src/combobox.js';
import type { MxCommandList } from '../../packages/ui/src/overlay.js';
import { active, expectAccessible, expectSubmitBlocked, mount, settle, shadow, tick, until } from './helpers.js';

const PEOPLE = [
  { value: 'ada', label: 'Ada Lovelace', hint: 'Engineering' },
  { value: 'alan', label: 'Alan Turing', hint: 'Research' },
  { value: 'grace', label: 'Grace Hopper', hint: 'Platform' },
  { value: 'edsger', label: 'Edsger Dijkstra', disabled: true },
  { value: 'barbara', label: 'Barbara Liskov' },
];

async function combo<T extends HTMLElement & { options: unknown }>(tag: string, attrs = '', wrap = (s: string) => s) {
  const { root } = await mount(wrap(`<${tag} label="Assignee" ${attrs}></${tag}>`));
  const el = root.querySelector<T>(tag)!;
  el.options = PEOPLE;
  await settle();
  const input = shadow<HTMLInputElement>(el, 'input');
  return { root, el, input };
}
const options = (el: Element) => [...el.shadowRoot!.querySelectorAll<HTMLElement>('[role="option"]')];
const popOpen = (el: Element) => !!el.shadowRoot!.querySelector('.pop')?.matches(':popover-open');

describe('mx-combobox', () => {
  it('typing filters; ↓ / Enter choose; the field shows the label; focus stays in the text box', async () => {
    const { el, input } = await combo<MxCombobox>('mx-combobox');
    const onChange = vi.fn();
    el.addEventListener('mx-change', (e) => onChange((e as CustomEvent).detail));
    await userEvent.click(input);
    await until(() => popOpen(el));
    expect(input.getAttribute('aria-expanded')).toBe('true');
    await userEvent.keyboard('gr');
    await settle(el.shadowRoot!);
    expect(options(el).map((o) => o.querySelector('.opt-label')!.textContent)).toEqual(['Grace Hopper']);
    expect(input.getAttribute('aria-activedescendant')).toBe(options(el)[0]!.id);
    await userEvent.keyboard('{Enter}');
    expect(el.value).toBe('grace');
    expect(onChange).toHaveBeenCalledWith('grace');
    await settle(el.shadowRoot!);
    expect(input.value).toBe('Grace Hopper');
    expect(popOpen(el)).toBe(false);
    expect(active()).toBe(input);
  });

  it('↓ opens on the current value, skips disabled options; Esc closes and restores the label', async () => {
    const { el, input } = await combo<MxCombobox>('mx-combobox', 'value="grace"');
    input.focus();
    await userEvent.keyboard('{ArrowDown}');
    await until(() => popOpen(el));
    await settle(el.shadowRoot!);
    const act = () => el.shadowRoot!.querySelector('li.active')!.textContent!;
    expect(act()).toContain('Grace');
    await userEvent.keyboard('{ArrowDown}');
    expect(act()).toContain('Barbara'); /* Edsger is disabled */
    await userEvent.keyboard('xyz');
    await settle(el.shadowRoot!);
    expect(options(el)).toHaveLength(0);
    expect(shadow(el, '.empty').textContent).toBe('No results');
    await userEvent.keyboard('{Escape}');
    await settle(el.shadowRoot!);
    expect(popOpen(el)).toBe(false);
    expect(el.value).toBe('grace');
    expect(input.value).toBe('Grace Hopper');
  });

  it('leaving the field closes the list without changing the value', async () => {
    const { root, el, input } = await combo<MxCombobox>('mx-combobox', 'value="ada"', (s) => `${s}<button id="after">after</button>`);
    await userEvent.click(input);
    await userEvent.keyboard('al');
    await until(() => popOpen(el));
    await userEvent.click(root.querySelector('#after')!);
    await until(() => !popOpen(el));
    expect(el.value).toBe('ada');
    await settle(el.shadowRoot!);
    expect(input.value).toBe('Ada Lovelace');
  });

  it('a click on an option chooses it', async () => {
    const { el, input } = await combo<MxCombobox>('mx-combobox');
    await userEvent.click(input);
    await until(() => popOpen(el));
    await settle(el.shadowRoot!);
    await userEvent.click(options(el)[1]!);
    expect(el.value).toBe('alan');
  });

  it('manual (async): mx-filter (debounced) gets the query, options are shown as given, loading; the label survives new results', async () => {
    const { el, input } = await combo<MxCombobox>('mx-combobox', 'manual debounce="400"');
    const queries: string[] = [];
    el.addEventListener('mx-filter', (e) => {
      queries.push((e as CustomEvent<string>).detail);
      el.loading = true;
      setTimeout(() => { el.options = [{ value: 'srv-1', label: `Server result for ${(e as CustomEvent<string>).detail}` }]; el.loading = false; }, 30);
    });
    await userEvent.click(input);
    await userEvent.keyboard('zz');
    expect(queries).toEqual([]); /* not yet: debounced */
    await until(() => queries.length === 1);
    await tick(450);
    expect(queries).toEqual(['zz']); /* one call for both keystrokes */
    await until(() => !el.loading);
    await settle(el.shadowRoot!);
    /* not matched locally: shown as the app gave them */
    expect(options(el).map((o) => o.textContent!.trim())).toEqual(['Server result for zz']);
    await userEvent.keyboard('{Enter}');
    expect(el.value).toBe('srv-1');
    el.options = [];
    await settle(el.shadowRoot!);
    expect(input.value).toBe('Server result for zz');
  });

  it('is form-associated: value under name, required, reset to the value attribute', async () => {
    const { root, el, input } = await combo<MxCombobox>('mx-combobox', 'name="who" required', (s) => `<form>${s}</form>`);
    const form = root.querySelector('form')!;
    expect(el.validity?.valueMissing).toBe(true);
    expectSubmitBlocked(form);
    await userEvent.click(input);
    await userEvent.keyboard('ada{Enter}');
    await settle();
    expect(new FormData(form).get('who')).toBe('ada');
    form.reset();
    await settle();
    expect(el.value).toBe('');
  });

  it('is accessible, closed and open', async () => {
    const { root, el, input } = await combo<MxCombobox>('mx-combobox', 'value="ada"');
    await expectAccessible(root);
    await userEvent.click(input);
    await until(() => popOpen(el));
    await settle(el.shadowRoot!);
    await expectAccessible(root);
  });
});

describe('mx-multiselect', () => {
  it('toggles options and keeps the list open; chips with their own remove buttons; Backspace removes the last', async () => {
    const { el, input } = await combo<MxMultiselect>('mx-multiselect');
    const onChange = vi.fn();
    el.addEventListener('mx-change', (e) => onChange([...(e as CustomEvent<string[]>).detail]));
    await userEvent.click(input);
    await until(() => popOpen(el));
    await userEvent.keyboard('{ArrowDown}{Enter}{ArrowDown}{Enter}');
    expect(el.values).toEqual(['alan', 'grace']);
    expect(popOpen(el)).toBe(true);
    await settle(el.shadowRoot!);
    expect(options(el).map((o) => o.getAttribute('aria-checked'))).toEqual(['false', 'true', 'true', 'false', 'false']);
    const chips = [...el.shadowRoot!.querySelectorAll('.chip')];
    expect(chips.map((c) => c.textContent!.trim())).toEqual(['Alan Turing', 'Grace Hopper']);
    expect(shadow(el, '.chip-x').getAttribute('aria-label')).toBe('Remove Alan Turing');
    await userEvent.keyboard('{Backspace}');
    expect(el.values).toEqual(['alan']);
    await userEvent.click(shadow(el, '.chip-x'));
    expect(el.values).toEqual([]);
    expect(onChange.mock.calls.length).toBe(4);
  });

  it('Select all picks the shown (filtered) options, Clear empties', async () => {
    const { el, input } = await combo<MxMultiselect>('mx-multiselect');
    await userEvent.click(input);
    await userEvent.keyboard('a');
    await until(() => popOpen(el));
    await settle(el.shadowRoot!);
    const shown = options(el).map((o) => o.id);
    expect(shown.length).toBeGreaterThan(1);
    await userEvent.click(page.elementLocator(shadow(el, '.bar .link')));
    /* Edsger is disabled and never selected */
    expect(el.values).not.toContain('edsger');
    expect(el.values.length).toBe(options(el).filter((o) => o.getAttribute('aria-disabled') !== 'true').length);
    await userEvent.click(page.elementLocator(el.shadowRoot!.querySelectorAll('.bar .link')[1]!));
    expect(el.values).toEqual([]);
  });

  it('submits each value under the name; required', async () => {
    const { root, el } = await combo<MxMultiselect>('mx-multiselect', 'name="team" required', (s) => `<form>${s}</form>`);
    const form = root.querySelector('form')!;
    expectSubmitBlocked(form);
    el.values = ['ada', 'barbara'];
    await settle();
    expect(new FormData(form).getAll('team')).toEqual(['ada', 'barbara']);
    expect(el.checkValidity()).toBe(true);
    form.reset();
    await settle();
    expect(el.values).toEqual([]);
  });

  it('is accessible with chips, and open', async () => {
    const { root, el, input } = await combo<MxMultiselect>('mx-multiselect');
    el.values = ['ada', 'grace'];
    await settle();
    await expectAccessible(root);
    await userEvent.click(input);
    await until(() => popOpen(el));
    await settle(el.shadowRoot!);
    await expectAccessible(root);
  });
});

describe('phones (≤ 640 px)', () => {
  it('the combobox opens a bottom sheet with a search box and picks from it', async () => {
    await page.viewport(390, 760);
    try {
      const { el, input } = await combo<MxCombobox>('mx-combobox');
      expect(input.readOnly).toBe(true);
      await userEvent.click(input);
      await until(() => el.shadowRoot!.querySelector('mx-command-list'));
      const list = el.shadowRoot!.querySelector<MxCommandList>('mx-command-list')!;
      await settle(el.shadowRoot!);
      const pop = shadow(el.shadowRoot!.querySelector('mx-popover')!, '.pop');
      await until(() => pop.classList.contains('sheet'));
      await until(() => list.shadowRoot!.activeElement?.localName === 'input');
      await userEvent.keyboard('hop');
      await settle(list.shadowRoot!);
      expect([...list.shadowRoot!.querySelectorAll('[role="option"]')].map((o) => o.textContent!.trim().split(/\s{2,}/)[0])).toEqual(['Grace Hopper']);
      await userEvent.keyboard('{Enter}');
      expect(el.value).toBe('grace');
      await until(() => !el.shadowRoot!.querySelector('mx-command-list'));
    } finally {
      await page.viewport(1024, 720);
    }
  });
});
