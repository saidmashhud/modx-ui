import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../packages/ui/src/index.js';
import { openPicker, type MxCommandList, type MxDialog, type MxPopover, type MxToastRegion } from '../../packages/ui/src/overlay.js';
import type { MxSelect } from '../../packages/ui/src/pickers.js';
import { active, deepAll, expectAccessible, mount, press, settle, shadow, tick, until } from './helpers.js';

const box = (el: Element) => el.getBoundingClientRect();
const popOpen = (p: Element) => shadow(p, '.pop').matches(':popover-open');
const listOf = () => document.querySelector<MxCommandList>('body > mx-popover > mx-command-list')!;

/** The open picker's search box has the focus (the list may not have rendered yet). */
const searching = () => { const a = active(); return a?.localName === 'input' && !!listOf()?.shadowRoot?.contains(a); };

afterEach(() => { vi.restoreAllMocks(); });

describe('mx-select list width', () => {
  for (const width of [448, 180]) {
    it(`a ${width}px field: the list is as wide as the field at least, nothing is cut off`, async () => {
      const { el } = await mount<MxSelect>(`<mx-select label="Account" style="width:${width}px"></mx-select>`);
      el.options = [{ value: 'a', label: 'Cash' }, { value: 'b', label: 'Card' }];
      el.value = 'a';
      await settle();
      await userEvent.click(shadow(el, '.trigger'));
      const pop = shadow<MxPopover>(el, 'mx-popover');
      await until(() => popOpen(pop));
      await tick(250);
      const p = box(shadow(pop, '.pop')), tick14 = box(shadow(shadow(el, 'mx-command-list'), '.tick'));
      expect(p.width).toBeGreaterThanOrEqual(Math.max(200, width) - 1);
      expect(tick14.right).toBeLessThanOrEqual(p.right);
    });
  }
});

describe('modal footer', () => {
  for (const tag of ['mx-dialog', 'mx-drawer']) {
    it(`${tag}: no footer without buttons; it follows what is slotted later`, async () => {
      const { el } = await mount<MxDialog>(`<${tag} heading="Rename"><p>Body</p></${tag}>`);
      el.open = true;
      await settle();
      const footer = shadow(el, 'footer');
      expect(box(footer).height).toBe(0);
      const ok = document.createElement('mx-button');
      ok.slot = 'footer';
      ok.textContent = 'OK';
      el.append(ok);
      await until(() => box(footer).height > 0);
      ok.remove();
      await until(() => box(footer).height === 0);
    });
  }
});

describe('openPicker', () => {
  it('a picker opened from a picker keeps the focus: arrows and Enter drive it', async () => {
    const { el } = await mount('<mx-button>Filter</mx-button>');
    const picked = vi.fn();
    openPicker({
      anchor: el, items: [{ value: 'status', label: 'Status' }],
      onSelect: () => openPicker({ anchor: el, items: [{ value: 'todo', label: 'Todo' }, { value: 'done', label: 'Done' }], onSelect: picked }),
    });
    await until(() => searching());
    await press('{Enter}');
    await until(() => document.querySelectorAll('body > mx-popover').length === 1 && listOf().items.length === 2);
    await tick(250);
    expect(searching()).toBe(true);
    await press('{ArrowDown}{Enter}');
    expect(picked).toHaveBeenCalledWith('done', []);
    await until(() => active() === shadow(el, 'button'));
  });

  it('closing gives focus back to the anchor, but not from a field the person moved to', async () => {
    const { root } = await mount('<mx-button>Open</mx-button><input id="other">');
    const btn = root.querySelector('mx-button')!, other = root.querySelector<HTMLInputElement>('#other')!;
    const close = openPicker({ anchor: btn, items: [{ value: 'a', label: 'A' }], onSelect: () => {} });
    await until(() => searching());
    other.focus();
    close();
    await until(() => !document.querySelector('body > mx-popover'));
    expect(active()).toBe(other);
  });

  it('a digit picks the option showing it, while the search is empty', async () => {
    const { el } = await mount('<mx-button>Status</mx-button>');
    const picked = vi.fn();
    const items = [{ value: 'todo', label: 'Todo', shortcut: ['1'] }, { value: 'done', label: 'Done 2', shortcut: ['2'] }, { value: 'x', label: 'Off', shortcut: ['3'], disabled: true }];
    const open = async () => { openPicker({ anchor: el, items, onSelect: picked }); await until(() => searching()); };
    await open();
    await press('3');
    expect(picked).not.toHaveBeenCalled();
    listOf().query = '';
    await settle();
    await press('2');
    expect(picked).toHaveBeenCalledWith('done', []);
    await until(() => !document.querySelector('body > mx-popover'));
    picked.mockClear();
    await open();
    await press('d2');
    expect(picked).not.toHaveBeenCalled();
    expect(listOf().query).toBe('d2');
  });

  it('mx-command-list by itself only shows shortcuts (a palette)', async () => {
    const { el } = await mount<MxCommandList>('<mx-command-list></mx-command-list>');
    const picked = vi.fn();
    el.addEventListener('mx-select', picked);
    el.items = [{ value: 'a', label: 'Alpha', shortcut: ['1'] }];
    el.focusInput();
    await press('1');
    expect(picked).not.toHaveBeenCalled();
    expect(el.query).toBe('1');
  });

  it('touch screens: the list has the focus, not the search box; the keys still work', async () => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((q) => (q === '(hover: none) and (pointer: coarse)' ? ({ matches: true } as MediaQueryList) : real(q)));
    const { el } = await mount('<mx-button>Status</mx-button>');
    const picked = vi.fn();
    openPicker({ anchor: el, items: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], onSelect: picked });
    await until(() => active()?.localName === 'ul');
    await expectAccessible(listOf());
    await press('{ArrowDown}{Enter}');
    expect(picked).toHaveBeenCalledWith('b', []);
  });
});

it('toasts keep a gap between them', async () => {
  const { el } = await mount<MxToastRegion>('<mx-toast-region></mx-toast-region>');
  el.toasts = [{ id: 1, message: 'Saved', tone: 'success' }, { id: 2, message: 'Failed', tone: 'danger' }];
  await settle();
  await tick(300);
  const [a, b] = [...el.shadowRoot!.querySelectorAll('.toast')].map(box);
  expect(Math.round(b!.top - a!.bottom)).toBe(8);
});

describe('names and states set on the host reach the control', () => {
  for (const [markup, inner] of [
    ['<mx-button icon="plus" icon-only aria-label="Zoom in"></mx-button>', 'button'],
    ['<mx-input aria-label="Zoom in"></mx-input>', 'input'],
    ['<mx-textarea aria-label="Zoom in"></mx-textarea>', 'textarea'],
    ['<mx-switch aria-label="Zoom in"></mx-switch>', 'button'],
  ] as const) {
    it(markup, async () => {
      const { el, root } = await mount(markup);
      expect(shadow(el, inner).getAttribute('aria-label')).toBe('Zoom in');
      el.setAttribute('aria-label', 'Zoom out');
      await settle();
      expect(shadow(el, inner).getAttribute('aria-label')).toBe('Zoom out');
      await expectAccessible(root);
    });
  }

  it('mx-select and mx-date-picker: the name and the value', async () => {
    const { root } = await mount('<mx-select aria-label="Currency"></mx-select><mx-date-picker aria-label="Deadline"></mx-date-picker>');
    const [sel, date] = [root.querySelector('mx-select')!, root.querySelector('mx-date-picker')!];
    sel.options = [{ value: 'usd', label: 'USD' }];
    sel.value = 'usd';
    date.day = '2026-12-28';
    await settle();
    const name = (el: Element) => shadow(el, '.trigger').getAttribute('aria-labelledby')!.split(' ').map((id) => el.shadowRoot!.getElementById(id)!.textContent!.trim()).join(' ');
    expect(name(sel)).toBe('Currency USD');
    expect(name(date)).toBe('Deadline Dec 28, 2026');
    await expectAccessible(root);
  });

  it('mx-button: aria-expanded, aria-haspopup, aria-pressed', async () => {
    const { el } = await mount('<mx-button aria-expanded="false" aria-haspopup="menu" aria-pressed="false">Filter</mx-button>');
    const b = shadow(el, 'button');
    expect(['aria-expanded', 'aria-haspopup', 'aria-pressed'].map((a) => b.getAttribute(a))).toEqual(['false', 'menu', 'false']);
    el.setAttribute('aria-expanded', 'true');
    await settle();
    expect(b.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('focus is visible', () => {
  /** Focus as the keyboard gives it: Firefox shows no ring for a plain script focus. */
  const tabTo = (el: HTMLElement) => el.focus({ focusVisible: true } as FocusOptions);
  /** What the ring may be drawn on: the element, or the box around it (fields, the switch's track). */
  const ringed = (el: HTMLElement) => {
    const around = [el, ...el.querySelectorAll<HTMLElement>('.track, .mark'), el.closest<HTMLElement>('.control')].filter((x): x is HTMLElement => !!x);
    return around.filter((x) => { const s = getComputedStyle(x); return s.boxShadow !== 'none' || (s.outlineStyle !== 'none' && s.outlineColor !== 'rgba(0, 0, 0, 0)'); });
  };
  const markup: Record<string, string> = {
    button: '<mx-button>A</mx-button>', input: '<mx-input label="A"></mx-input>', textarea: '<mx-textarea label="A"></mx-textarea>',
    select: '<mx-select label="A"></mx-select>', switch: '<mx-switch>A</mx-switch>', checkbox: '<mx-checkbox>A</mx-checkbox>',
    breadcrumbs: '<mx-breadcrumbs back-label="Back"></mx-breadcrumbs>', chip: '<mx-chip removable>A</mx-chip>', 'file-drop': '<mx-file-drop label="A"></mx-file-drop>',
    money: '<mx-money-input label="A"></mx-money-input>', combobox: '<mx-combobox label="A"></mx-combobox>',
  };
  for (const [name, m] of Object.entries(markup)) {
    it(name, async () => {
      const { root } = await mount(`<input id="before">${m}`);
      root.querySelector<HTMLElement>('#before')!.focus();
      await press('a'); /* the keyboard is in use */
      const targets = deepAll(root).filter((e): e is HTMLElement => e.id !== 'before' && e instanceof HTMLElement && e.matches('button, input, textarea, select, a[href]') && e.tabIndex >= 0 && box(e).width > 0);
      for (const t of targets) {
        tabTo(t);
        await tick(120);
        expect(ringed(t).length, `no focus ring on ${t.outerHTML.slice(0, 90)}`).toBeGreaterThan(0);
      }
    });
  }

  it('every button of the calendar, the month arrows too', async () => {
    const { el } = await mount('<mx-date-picker label="Due"></mx-date-picker>');
    tabTo(shadow(el, '.trigger'));
    await press('{Enter}');
    await until(() => active()?.classList.contains('d'));
    for (const b of el.shadowRoot!.querySelectorAll<HTMLElement>('.nav, .link, .d[tabindex="0"]')) {
      tabTo(b);
      expect(getComputedStyle(b).boxShadow, b.className).not.toBe('none');
      expect(getComputedStyle(b).outlineStyle, b.className).toBe('solid'); /* transparent: forced colors paint it */
    }
  });

  it('mx-switch: one ring, on the track', async () => {
    const { el } = await mount('<mx-switch>Notify</mx-switch>');
    await press('{Tab}');
    tabTo(shadow(el, 'button'));
    await tick(50);
    expect(getComputedStyle(shadow(el, 'button')).boxShadow).toBe('none');
    expect(getComputedStyle(shadow(el, '.track')).boxShadow).not.toBe('none');
  });
});
