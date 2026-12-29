import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../packages/ui/src/index.js';
import type { MxInput, MxTextarea, MxSegmented } from '../../packages/ui/src/form.js';
import type { MxSelect } from '../../packages/ui/src/pickers.js';
import type { MxButton } from '../../packages/ui/src/button.js';
import { keyLabel, type MxChip } from '../../packages/ui/src/display.js';
import { active, expectAccessible, expectSubmitBlocked, mount, settle, shadow, tick } from './helpers.js';

const described = (el: Element, sel: string) => {
  const ids = shadow(el, sel).getAttribute('aria-describedby')?.split(' ') ?? [];
  return ids.map((i) => el.shadowRoot!.getElementById(i)?.textContent?.trim() ?? '').join(' ').trim();
};
const alertOf = (el: Element) => el.shadowRoot!.querySelector('[role="alert"]')?.textContent?.trim() ?? '';

describe('field notes', () => {
  it('the hint describes the control; an error takes its place', async () => {
    for (const [tag, sel] of [['mx-input', 'input'], ['mx-textarea', 'textarea'], ['mx-combobox', 'input'], ['mx-money-input', 'input']] as const) {
      const { root, el } = await mount<HTMLElement & { error: string }>(`<${tag} label="A" hint="As on the invoice"></${tag}>`);
      expect(described(el, sel), tag).toContain('As on the invoice');
      expect(shadow(el, sel).getAttribute('aria-invalid'), tag).toBe('false');
      el.error = 'Wrong';
      await settle();
      expect(described(el, sel), tag).toContain('Wrong');
      expect(described(el, sel), tag).not.toContain('invoice');
      expect(shadow(el, sel).getAttribute('aria-invalid'), tag).toBe('true');
      await expectAccessible(root);
      root.remove();
    }
  });

  it('a required field stays quiet until it was changed and left', async () => {
    const { root, el } = await mount<MxInput>('<mx-input label="Name" required></mx-input><button id="next">Next</button>');
    const next = root.querySelector<HTMLElement>('#next')!;
    await userEvent.click(shadow(el, 'input'));
    next.focus();
    await settle();
    expect(alertOf(el)).toBe('');
    await userEvent.type(shadow(el, 'input'), 'a');
    await userEvent.clear(shadow(el, 'input'));
    expect(alertOf(el)).toBe('');
    next.focus();
    await settle();
    expect(alertOf(el)).toBe('Please fill out this field.');
    await userEvent.type(shadow(el, 'input'), 'b');
    await settle();
    expect(alertOf(el)).toBe('');
  });

  it('the click that leaves the field still lands on the button under it', async () => {
    const { root, el } = await mount<MxInput>('<mx-input label="Name" required></mx-input><button id="next" style="display:block;height:16px">Next</button>');
    const next = root.querySelector<HTMLElement>('#next')!;
    const onClick = vi.fn();
    next.addEventListener('click', onClick);
    await userEvent.type(shadow(el, 'input'), 'a');
    await userEvent.clear(shadow(el, 'input'));
    await userEvent.click(next);
    expect(onClick).toHaveBeenCalledTimes(1);
    await tick(20);
    await settle();
    expect(alertOf(el)).toBeTruthy();
  });

  it('a blocked submit says it at every empty field; reset takes it back', async () => {
    const { root } = await mount(`<form><mx-input name="a" label="A" required></mx-input><mx-textarea name="b" label="B" required></mx-textarea>
      <mx-select name="c" label="C" required></mx-select><mx-date-picker name="d" label="D" required></mx-date-picker><mx-money-input name="e" label="E" required></mx-money-input></form>`);
    const form = root.querySelector('form')!;
    expectSubmitBlocked(form);
    await settle();
    for (const f of form.children) expect(alertOf(f), f.localName).toBe('Please fill out this field.');
    form.reset();
    await settle();
    for (const f of form.children) expect(alertOf(f), f.localName).toBe('');
  });
});

describe('mx-input', () => {
  it('clearable: × empties it, says so and keeps the focus', async () => {
    const { el } = await mount<MxInput>('<mx-input label="Search" clearable value="abc"></mx-input>');
    const onChange = vi.fn();
    el.addEventListener('mx-change', (e) => onChange((e as CustomEvent).detail));
    await userEvent.click(shadow(el, '[part="clear"]'));
    await settle();
    expect(el.value).toBe('');
    expect(onChange).toHaveBeenCalledWith('');
    expect(active()).toBe(shadow(el, 'input'));
    expect(el.shadowRoot!.querySelector('[part="clear"]')).toBeNull();
  });

  it('password: the eye shows and hides the text', async () => {
    const { root, el } = await mount<MxInput>('<mx-input label="Password" type="password" value="x"></mx-input>');
    const eye = shadow(el, '[part="reveal"]');
    expect(shadow<HTMLInputElement>(el, 'input').type).toBe('password');
    await userEvent.click(eye);
    await settle();
    expect(shadow<HTMLInputElement>(el, 'input').type).toBe('text');
    expect(eye.getAttribute('aria-pressed')).toBe('true');
    await expectAccessible(root);
  });

  it('readonly, maxlength and the unit reach the native input; sizes match the buttons', async () => {
    const { root, el } = await mount<MxInput>('<mx-input label="Weight" unit="kg" readonly maxlength="4" size="lg"></mx-input><mx-button size="lg">Go</mx-button>');
    const input = shadow<HTMLInputElement>(el, 'input');
    expect(input.readOnly).toBe(true);
    expect(input.maxLength).toBe(4);
    expect(described(el, 'input')).toBe('kg');
    expect(shadow(el, '.control').getBoundingClientRect().height).toBe(shadow(root.querySelector('mx-button')!, 'button').getBoundingClientRect().height);
  });
});

describe('mx-textarea', () => {
  it('submits, stops growing at max-rows and scrolls', async () => {
    const { root } = await mount('<form><mx-textarea name="n" label="Notes" max-rows="4"></mx-textarea></form>');
    const el = root.querySelector<MxTextarea>('mx-textarea')!;
    el.value = Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n');
    await settle();
    const ta = shadow<HTMLTextAreaElement>(el, 'textarea');
    expect(new FormData(root.querySelector('form')!).get('n')).toContain('line 19');
    expect(ta.clientHeight).toBeLessThan(100);
    expect(ta.scrollHeight).toBeGreaterThan(ta.clientHeight);
    expect(getComputedStyle(ta).overflowY).toBe('auto');
  });

  it('the mention list is in the top layer, not cut by a clipping parent', async () => {
    const { root } = await mount('<div style="overflow:hidden;height:90px;width:300px"><mx-textarea label="Comment"></mx-textarea></div>');
    const el = root.querySelector<MxTextarea>('mx-textarea')!;
    el.mentions = [{ id: 'u1', label: 'Ada Lovelace' }];
    await settle();
    await userEvent.click(shadow(el, 'textarea'));
    await userEvent.keyboard('@a');
    await settle();
    const list = shadow(el, '.suggest');
    expect(list.matches(':popover-open')).toBe(true);
    const r = list.getBoundingClientRect();
    expect(el.shadowRoot!.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.suggest')).toBe(list);
    await userEvent.click(list.querySelector('li')!);
    expect(el.value).toBe('<@u1> ');
  });
});

describe('mx-select', () => {
  it('clearable empties it; without a label the placeholder and the choice name it', async () => {
    const { root, el } = await mount<MxSelect>('<mx-select placeholder="Status" clearable value="a"></mx-select>');
    el.options = [{ value: 'a', label: 'Todo' }, { value: 'b', label: 'Done' }];
    await settle();
    const name = () => shadow(el, '.trigger').getAttribute('aria-labelledby')!.split(' ').map((i) => el.shadowRoot!.getElementById(i)!.textContent!.trim()).join(' ');
    expect(name()).toBe('Status Todo');
    await expectAccessible(root);
    const onChange = vi.fn();
    el.addEventListener('mx-change', (e) => onChange((e as CustomEvent).detail));
    await userEvent.click(shadow(el, '[part="clear"]'));
    await settle();
    expect(onChange).toHaveBeenCalledWith('');
    expect(name()).toBe('Status');
    expect(active()).toBe(shadow(el, '.trigger'));
  });
});

describe('mx-button', () => {
  it('loading keeps the width and the name', async () => {
    for (const icon of ['', 'icon="plus"']) {
      const { root, el } = await mount<MxButton>(`<mx-button ${icon}>Save changes</mx-button>`);
      const w = el.getBoundingClientRect().width;
      el.loading = true;
      await settle();
      expect(el.getBoundingClientRect().width).toBe(w);
      expect(shadow(el, '.text')).toBeTruthy();
      root.remove();
    }
  });
  it('toggle says false while off; an icon-only button explains itself', async () => {
    const { root, el } = await mount<MxButton>('<mx-button toggle icon="star" icon-only label="Favourite"></mx-button><mx-button variant="danger" solid>Delete</mx-button><mx-button pressed>On</mx-button>');
    const b = shadow(el, 'button');
    expect(b.getAttribute('aria-pressed')).toBe('false');
    expect(b.title).toBe('Favourite');
    el.pressed = true;
    await settle();
    expect(b.getAttribute('aria-pressed')).toBe('true');
    await expectAccessible(root);
    await expectAccessible(root, { hover: root.children[1]! });
  });
});

describe('mx-chip, mx-kbd, mx-segmented', () => {
  it('an interactive chip is a button; × is named after it', async () => {
    const { root, el } = await mount<MxChip>('<mx-chip interactive removable toggle>Design</mx-chip><mx-chip interactive selected>Mine</mx-chip>');
    const onClick = vi.fn(), onRemove = vi.fn();
    el.addEventListener('click', onClick);
    el.addEventListener('mx-remove', onRemove);
    el.focus();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(shadow(el, '.main').getAttribute('aria-pressed')).toBe('false');
    const x = shadow(el, '[part="remove"]');
    expect(x.getAttribute('aria-label')).toBe('Remove Design');
    expect(x.getBoundingClientRect().width).toBeGreaterThanOrEqual(24);
    await userEvent.click(x);
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    await expectAccessible(root);
  });

  it('keys are named as on this computer', () => {
    expect(keyLabel('⌘K', true)).toBe('⌘K');
    expect(keyLabel('⌘K', false)).toBe('Ctrl+K');
    expect(keyLabel('⌘', false)).toBe('Ctrl');
    expect(keyLabel('⌘⇧P', false)).toBe('Ctrl+Shift+P');
    expect(keyLabel('⌘ Enter', false)).toBe('Ctrl+Enter');
    expect(keyLabel('Esc', false)).toBe('Esc');
  });

  it('a segmented strip that does not fit fades the end with more to scroll', async () => {
    const { el } = await mount<MxSegmented>('<mx-segmented label="View" style="width:160px"></mx-segmented>');
    el.options = Array.from({ length: 6 }, (_, i) => ({ value: `${i}`, label: `Option ${i}` }));
    el.value = '0';
    await settle();
    const g = shadow(el, '.group');
    expect([g.style.getPropertyValue('--l'), g.style.getPropertyValue('--r')]).toEqual(['0px', '20px']);
    g.scrollLeft = 9999;
    await tick(100);
    expect([g.style.getPropertyValue('--l'), g.style.getPropertyValue('--r')]).toEqual(['20px', '0px']);
  });
});
