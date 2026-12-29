import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../packages/ui/src/index.js';
import type { MxCheckbox, MxRadio, MxRadioGroup } from '../../packages/ui/src/choice.js';
import { active, expectAccessible, expectSubmitBlocked, mount, settle, shadow } from './helpers.js';

function formOf(root: HTMLElement): { form: HTMLFormElement; submitted: FormData[] } {
  const form = root.querySelector('form')!;
  const submitted: FormData[] = [];
  form.addEventListener('submit', (e) => { e.preventDefault(); submitted.push(new FormData(form)); });
  return { form, submitted };
}

describe('mx-checkbox', () => {
  it('mx-checkbox label: the name of a box without visible text', async () => {
    const { el } = await mount<HTMLElement>('<mx-checkbox label="Select row"></mx-checkbox>');
    const box = el.shadowRoot!.querySelector('[role="checkbox"]')!;
    expect(box.getAttribute('aria-label')).toBe('Select row');
    expect(box.getBoundingClientRect().width).toBe(16);
  });

  it('toggles with a click on the label and with Space; emits mx-change; aria-checked follows', async () => {
    const { el } = await mount<MxCheckbox>('<mx-checkbox>Email me</mx-checkbox>');
    const box = shadow(el, '[role="checkbox"]');
    const onChange = vi.fn();
    el.addEventListener('mx-change', (e) => onChange((e as CustomEvent).detail));
    await userEvent.click(el);
    expect(el.checked).toBe(true);
    expect(box.getAttribute('aria-checked')).toBe('true');
    expect(active()).toBe(box);
    await userEvent.keyboard(' ');
    expect(el.checked).toBe(false);
    expect(onChange.mock.calls.map((c) => c[0])).toEqual([true, false]);
  });

  it('indeterminate: aria-checked="mixed"; a click checks it and clears indeterminate', async () => {
    const { el } = await mount<MxCheckbox>('<mx-checkbox indeterminate>All issues</mx-checkbox>');
    const box = shadow(el, '[role="checkbox"]');
    expect(box.getAttribute('aria-checked')).toBe('mixed');
    await userEvent.click(el);
    expect(el.indeterminate).toBe(false);
    expect(el.checked).toBe(true);
    await settle();
    expect(box.getAttribute('aria-checked')).toBe('true');
  });

  it('is form-associated: submits value while checked, required blocks, reset, disabled fieldset', async () => {
    const { root } = await mount(`<form><fieldset><mx-checkbox name="terms" value="yes" required>I agree</mx-checkbox></fieldset><button>Go</button></form>`);
    const { form, submitted } = formOf(root);
    const el = root.querySelector<MxCheckbox>('mx-checkbox')!;
    expect(el.checkValidity()).toBe(false);
    expect(el.validity?.valueMissing).toBe(true);
    expectSubmitBlocked(form);
    await userEvent.click(el);
    await settle();
    expect(el.checkValidity()).toBe(true);
    form.requestSubmit();
    expect(submitted[0]!.get('terms')).toBe('yes');
    form.reset();
    await settle();
    expect(el.checked).toBe(false);
    root.querySelector('fieldset')!.disabled = true;
    await settle();
    expect(shadow(el, '[role="checkbox"]').getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(el, { force: true } as never).catch(() => {});
    expect(el.checked).toBe(false);
  });

  it('is accessible (checked, unchecked, mixed, disabled)', async () => {
    const { root } = await mount(`<mx-checkbox checked>One</mx-checkbox><mx-checkbox>Two</mx-checkbox>
      <mx-checkbox indeterminate>Three</mx-checkbox><mx-checkbox disabled>Four</mx-checkbox>`);
    await expectAccessible(root);
  });
});

describe('mx-radio-group', () => {
  async function group(attrs = 'value="b"', wrap = (s: string) => s) {
    const { root } = await mount(wrap(`<mx-radio-group label="Priority" ${attrs}>
      <mx-radio value="a">Low</mx-radio><mx-radio value="b">Medium</mx-radio><mx-radio value="c" disabled>High</mx-radio><mx-radio value="d">Urgent</mx-radio>
    </mx-radio-group>`));
    const el = root.querySelector<MxRadioGroup>('mx-radio-group')!;
    await settle();
    const radios = [...el.querySelectorAll<MxRadio>('mx-radio')];
    const inner = (r: MxRadio) => shadow(r, '[role="radio"]');
    return { root, el, radios, inner };
  }

  it('one Tab stop (the checked radio); arrows move, check and skip disabled; wraps', async () => {
    const { el, radios, inner } = await group();
    const onChange = vi.fn();
    el.addEventListener('mx-change', (e) => onChange((e as CustomEvent).detail));
    expect(radios.map((r) => inner(r).tabIndex)).toEqual([-1, 0, -1, -1]);
    inner(radios[1]!).focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(el.value).toBe('d');
    expect(active()).toBe(inner(radios[3]!));
    await userEvent.keyboard('{ArrowDown}');
    expect(el.value).toBe('a');
    await userEvent.keyboard('{ArrowUp}');
    expect(el.value).toBe('d');
    await userEvent.keyboard('{ArrowLeft}');
    expect(el.value).toBe('b');
    expect(onChange.mock.calls.map((c) => c[0])).toEqual(['d', 'a', 'd', 'b']);
    await settle();
    expect(radios.map((r) => inner(r).getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false']);
  });

  it('without a value the first enabled radio is the Tab stop; a click on a label chooses', async () => {
    const { el, radios, inner } = await group('');
    expect(radios.map((r) => inner(r).tabIndex)).toEqual([0, -1, -1, -1]);
    await userEvent.click(radios[3]!);
    expect(el.value).toBe('d');
    await userEvent.click(radios[2]!, { force: true } as never).catch(() => {});
    expect(el.value).toBe('d');
  });

  it('right to left: ← moves to the next radio', async () => {
    const { el, radios, inner } = await group('value="a"', (s) => `<div dir="rtl">${s}</div>`);
    inner(radios[0]!).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(el.value).toBe('b');
  });

  it('a checked radio in the markup sets the value', async () => {
    const { el } = await mount<MxRadioGroup>('<mx-radio-group label="Size"><mx-radio value="s">S</mx-radio><mx-radio value="m" checked>M</mx-radio></mx-radio-group>');
    await settle();
    expect(el.value).toBe('m');
  });

  it('is form-associated: submits the value, required, reset to the value attribute', async () => {
    const { root, el, radios } = await group('name="prio" required', (s) => `<form>${s}</form>`);
    const { form, submitted } = formOf(root);
    expect(el.validity?.valueMissing).toBe(true);
    expectSubmitBlocked(form);
    await userEvent.click(radios[0]!);
    await settle();
    form.requestSubmit();
    expect(submitted[0]!.get('prio')).toBe('a');
    form.reset();
    await settle();
    expect(el.value).toBe('');
    expect(new FormData(form).has('prio')).toBe(false);
  });

  it('is accessible (vertical and horizontal)', async () => {
    const { root } = await group();
    const h = document.createElement('div');
    h.innerHTML = '<mx-radio-group label="View" orientation="horizontal" value="list"><mx-radio value="list">List</mx-radio><mx-radio value="board">Board</mx-radio></mx-radio-group>';
    root.append(h);
    await settle();
    await expectAccessible(root);
  });
});
