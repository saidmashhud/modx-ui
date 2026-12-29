import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { capitalizeFirst, confirmDialog, kitStrings, openPicker, promptDialog, setKitStrings } from '../../packages/ui/src/index.js';
import type { MxCommandList, MxDialog, MxToastRegion } from '../../packages/ui/src/overlay.js';
import type { MxDatePicker } from '../../packages/ui/src/pickers.js';
import { active, expectAccessible, mount, settle, shadow, tick, until } from './helpers.js';

const asked = () => document.querySelector<MxDialog>('mx-dialog[compact]');
const native = (d: Element) => shadow<HTMLDialogElement>(d, 'dialog');
const button = (d: Element, text: string) => [...d.querySelectorAll<HTMLElement>('mx-button')].find((b) => b.textContent === text)!;
const phone = () => page.viewport(390, 800);
afterEach(async () => { await page.viewport(1024, 768); });

describe('confirmDialog, promptDialog', () => {
  it('a dangerous question starts on Cancel, is an alert dialog, and answers', async () => {
    const { root } = await mount('<button>Delete</button>');
    const opener = root.querySelector('button')!;
    opener.focus();
    let p = confirmDialog({ heading: 'Delete the project?', message: 'Its issues go too.', confirm: 'Delete', danger: true });
    await until(() => asked() && native(asked()!).open);
    const d = asked()!;
    await until(() => active()?.closest('button') && (active()!.getRootNode() as ShadowRoot).host === button(d, 'Cancel'));
    expect(native(d).getAttribute('role')).toBe('alertdialog');
    expect(d.shadowRoot!.getElementById(native(d).getAttribute('aria-describedby')!)!.textContent).toBe('Its issues go too.');
    await expectAccessible(d);
    await userEvent.keyboard('{Enter}');
    expect(await p).toBe(false);
    await until(() => active() === opener);
    p = confirmDialog({ heading: 'Delete?', confirm: 'Delete', danger: true });
    await until(() => [...document.querySelectorAll('mx-dialog[compact]')].some((x) => (x as MxDialog).heading === 'Delete?' && native(x).open));
    await userEvent.click(button([...document.querySelectorAll('mx-dialog[compact]')].at(-1)!, 'Delete'));
    expect(await p).toBe(true);
    await until(() => !asked());
  });

  it('Esc is "no"', async () => {
    const p = confirmDialog({ heading: 'Archive?' });
    await until(() => asked() && native(asked()!).open);
    await userEvent.keyboard('{Escape}');
    expect(await p).toBe(false);
    await until(() => !asked());
  });

  it('a prompt starts in the field with its text selected; Enter saves, an empty required answer is refused', async () => {
    const p = promptDialog({ heading: 'Rename', label: 'Name', value: 'Old', required: true });
    await until(() => active()?.localName === 'input');
    await tick(60);
    await userEvent.keyboard('{Backspace}{Enter}');
    await tick(60);
    expect(asked()!.querySelector('mx-input')!.shadowRoot!.querySelector('[role="alert"]')!.textContent).toContain(kitStrings.valueMissing);
    await userEvent.keyboard('New{Enter}');
    expect(await p).toBe('New');
    await until(() => !asked());
    const q = promptDialog({ heading: 'Topic' });
    await until(() => active()?.localName === 'input');
    await userEvent.keyboard('{Escape}');
    expect(await q).toBeNull();
    await until(() => !asked());
  });
});

describe('mx-dialog', () => {
  it('with unsaved changes it asks first; "Keep editing" stays, "Discard" closes', async () => {
    const { el } = await mount<MxDialog>('<mx-dialog heading="Edit" description="Two fields" padded><input id="a"></mx-dialog>');
    el.dirty = true;
    el.open = true;
    await until(() => native(el).open);
    expect(getComputedStyle(shadow(el, '.body')).paddingTop).toBe('16px');
    await userEvent.keyboard('{Escape}');
    await until(() => el.querySelector('mx-dialog') && native(el.querySelector('mx-dialog')!).open);
    await userEvent.click(button(el.querySelector('mx-dialog')!, kitStrings.keepEditing));
    await until(() => !el.querySelector('mx-dialog'));
    expect(el.open).toBe(true);
    await userEvent.click(shadow(el, '.x'));
    await until(() => el.querySelector('mx-dialog') && native(el.querySelector('mx-dialog')!).open);
    await userEvent.click(button(el.querySelector('mx-dialog')!, kitStrings.discard));
    await until(() => !el.open);
  });

  it('phones: a compact dialog is a sheet at the bottom; pulling its handle down closes it', async () => {
    await phone();
    const { el } = await mount<MxDialog>('<mx-dialog heading="Move" compact><p>Text</p><mx-button slot="footer" variant="primary">Move</mx-button></mx-dialog>');
    el.open = true;
    await until(() => native(el).open);
    await tick(400);
    const r = native(el).getBoundingClientRect();
    expect(Math.round(r.bottom)).toBe(window.innerHeight);
    expect(r.height).toBeLessThan(400);
    expect(shadow(el, '.x').getBoundingClientRect().width).toBe(44);
    expect(el.querySelector('mx-button')!.getBoundingClientRect().width).toBeGreaterThan(300);
    const grip = shadow(el, '.grip');
    grip.setPointerCapture = () => {};
    const at = (type: string, y: number) => grip.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: 190, clientY: y, pointerId: 1 }));
    at('pointerdown', 100); at('pointermove', 120); await tick(300); at('pointerup', 120);
    expect(el.open).toBe(true);
    at('pointerdown', 100); at('pointermove', 260); at('pointerup', 260);
    await until(() => !el.open);
  });
});

describe('menus', () => {
  const items = [
    { value: 'off', label: 'Off', disabled: true },
    { value: 'edit', label: 'Edit' },
    { value: 'no', label: 'No', disabled: true },
    { value: 'move', label: 'Move to', items: [{ value: 'a', label: 'Team A' }, { value: 'b', label: 'Team B' }] },
    { value: 'del', label: 'Delete', danger: true, separator: true },
  ];

  it('the highlight skips what cannot be picked; a submenu opens in place and goes back', async () => {
    const { el } = await mount<MxCommandList>('<mx-command-list aria-label="Actions"></mx-command-list>');
    el.items = items;
    el.selected = ['edit'];
    await settle();
    shadow(el, 'input').focus();
    const now = () => el.shadowRoot!.querySelector('li.active')?.textContent?.trim();
    expect(now()).toBe('Edit');
    expect(el.shadowRoot!.querySelector('[aria-selected="true"]')!.textContent).toContain('Edit');
    await userEvent.keyboard('{ArrowDown}');
    expect(now()).toBe('Move to');
    expect(el.shadowRoot!.querySelector('li[aria-selected="true"]')!.textContent).toContain('Edit');
    await userEvent.keyboard('{ArrowRight}');
    expect(now()).toBe('Team A');
    expect(shadow(el, '.step').textContent!.trim()).toBe('Move to');
    await expectAccessible(el);
    await userEvent.keyboard('{ArrowLeft}');
    expect(now()).toBe('Move to');
    await userEvent.keyboard('{Enter}{ArrowDown}');
    const picked = vi.fn();
    el.addEventListener('mx-select', (e) => picked((e as CustomEvent).detail.value));
    await userEvent.keyboard('{Enter}');
    expect(picked).toHaveBeenCalledWith('b');
    await userEvent.keyboard('{Backspace}del');
    expect(shadow(el, 'mark').textContent).toBe('Del');
  });

  it('a menu follows its anchor while the page scrolls, and grows from it', async () => {
    const { root } = await mount('<div style="height:200px;overflow:auto" id="s"><div style="height:900px;padding-top:120px"><button id="t">Open</button></div></div>');
    const t = root.querySelector<HTMLElement>('#t')!;
    openPicker({ anchor: t, items, onSelect: () => {} });
    await until(() => document.querySelector('mx-popover')?.shadowRoot?.querySelector('.pop')?.matches(':popover-open'));
    const pop = shadow(document.querySelector('mx-popover')!, '.pop');
    await tick(250);
    const gap = () => Math.round(pop.getBoundingClientRect().top - t.getBoundingClientRect().bottom);
    const before = gap();
    root.querySelector('#s')!.scrollTop = 60;
    await tick(120);
    expect(gap()).toBe(before);
    expect(pop.style.getPropertyValue('--origin')).not.toBe('');
    await userEvent.keyboard('{Escape}');
    await until(() => !document.querySelector('mx-popover'));
  });

  it('a step has a title and a way back; on phones the sheet carries the title', async () => {
    const back = vi.fn();
    openPicker({ anchor: document.body, items, heading: 'Status', onBack: back, onSelect: () => {} });
    await until(() => document.querySelector('mx-command-list')?.shadowRoot?.querySelector('.step button'));
    await userEvent.click(shadow(document.querySelector('mx-command-list')!, '.step button'));
    expect(back).toHaveBeenCalledTimes(1);
    await until(() => !document.querySelector('mx-popover'));
    await phone();
    openPicker({ anchor: document.body, items, heading: 'Status', multiple: true, onSelect: () => {} });
    await until(() => document.querySelector('mx-popover')?.shadowRoot?.querySelector('.pop.sheet .title'));
    expect(shadow(document.querySelector('mx-popover')!, '.title').textContent!.trim()).toBe('Status');
    await userEvent.click(shadow(document.querySelector('mx-command-list')!, '.done'));
    await until(() => !document.querySelector('mx-popover'));
  });
});

describe('mx-date-picker: typing and jumping', () => {
  const make = async (attrs = '') => {
    const { el } = await mount<MxDatePicker>(`<mx-date-picker label="Due" ${attrs}></mx-date-picker>`);
    return el;
  };
  it('a date typed and left is kept', async () => {
    const el = await make();
    el.show();
    await until(() => el.shadowRoot!.querySelector('.typed'));
    await tick(60);
    const change = vi.fn();
    el.addEventListener('mx-change', (e) => change((e as CustomEvent).detail.day));
    await userEvent.click(shadow(el, '.typed'));
    await userEvent.keyboard('03/04/2026{Tab}');
    await tick(50);
    expect(change).toHaveBeenCalledWith('2026-03-04');
    expect(el.day).toBe('2026-03-04');
  });

  it('the month heading opens the months; a month there shows its days', async () => {
    const el = await make();
    el.day = '2026-01-31';
    el.show();
    await until(() => el.shadowRoot!.querySelector('.top b button'));
    await tick(60);
    expect(shadow(el, '.top b').textContent).toBe('January 2026');
    await userEvent.click(shadow(el, '.top b button'));
    await until(() => el.shadowRoot!.querySelector('.months'));
    await expectAccessible(el);
    await userEvent.click(shadow(el, '.mo[data-month="2026-02"]'));
    await until(() => el.shadowRoot!.querySelector('.d[data-day="2026-02-28"]') === (active() as Element | null));
    expect(el.day).toBe('2026-01-31');
  });

  it('Russian: «Декабрь 2026», nominative, one capital, no «г.»', async () => {
    const was = { locale: kitStrings.locale };
    setKitStrings({ locale: 'ru-RU' });
    const el = await make();
    el.day = '2026-12-05';
    el.show();
    await until(() => el.shadowRoot!.querySelector('.top b button'));
    expect(shadow(el, '.top b').textContent).toBe('Декабрь 2026');
    expect(capitalizeFirst('ноябрь 2026')).toBe('Ноябрь 2026');
    setKitStrings(was);
  });
});

it('toasts: named region, the clock can stop under the pointer, focus returns after ×', async () => {
  const { root } = await mount('<button id="b">Work</button><mx-toast-region></mx-toast-region>');
  const el = root.querySelector<MxToastRegion>('mx-toast-region')!;
  el.toasts = [1, 2, 3, 4, 5].map((id) => ({ id, message: `No ${id}`, tone: 'warning' as const }));
  el.addEventListener('mx-toast-dismiss', (e) => { el.toasts = el.toasts.filter((t) => t.id !== (e as CustomEvent).detail); });
  await settle();
  expect(el.shadowRoot!.querySelectorAll('.toast').length).toBe(4);
  expect(shadow(el, '[role="region"]').getAttribute('aria-label')).toBe('Notifications');
  const hold = vi.fn();
  el.addEventListener('mx-toast-hold', (e) => hold((e as CustomEvent).detail));
  const b = root.querySelector<HTMLElement>('#b')!;
  b.focus();
  shadow(el, '.x').focus();
  expect(hold).toHaveBeenLastCalledWith(true);
  await userEvent.keyboard('{Enter}');
  expect(active()).toBe(b);
  expect(hold).toHaveBeenLastCalledWith(false);
});

it('phones: a collapsed button keeps its name and shows only the icon', async () => {
  await phone();
  const { el, root } = await mount('<mx-button icon="list" collapse>Display options</mx-button>');
  const b = shadow(el, 'button').getBoundingClientRect(), i = shadow(el, 'mx-icon').getBoundingClientRect();
  expect(Math.abs((b.left + b.right) / 2 - (i.left + i.right) / 2)).toBeLessThan(1.5);
  await expectAccessible(root);
});
