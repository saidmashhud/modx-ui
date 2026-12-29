/** Phone layouts. The width is set before the first component appears: WebKit keeps the media queries of a shared
 * stylesheet as they were when it was first used, so a file that starts wide does not see the phone rules. */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { openPicker } from '../../packages/ui/src/index.js';
import type { MxDialog } from '../../packages/ui/src/overlay.js';
import { expectAccessible, mount, shadow, tick, until } from './helpers.js';

const native = (d: Element) => shadow<HTMLDialogElement>(d, 'dialog');
const items = [{ value: 'edit', label: 'Edit' }, { value: 'del', label: 'Delete' }];
beforeAll(async () => { await page.viewport(390, 800); await until(() => matchMedia('(max-width: 640px)').matches); });
afterAll(async () => { await page.viewport(1024, 720); });

it('a compact dialog is a sheet at the bottom; pulling its handle down closes it', async () => {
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

it('the sheet carries the title of a menu; Done closes it', async () => {
  openPicker({ anchor: document.body, items, heading: 'Status', multiple: true, onSelect: () => {} });
  await until(() => document.querySelector('mx-popover')?.shadowRoot?.querySelector('.pop.sheet .title'));
  expect(shadow(document.querySelector('mx-popover')!, '.title').textContent!.trim()).toBe('Status');
  await userEvent.click(shadow(document.querySelector('mx-command-list')!, '.done'));
  await until(() => !document.querySelector('mx-popover'));
});

it('a collapsed button keeps its name and shows only the icon', async () => {
  const { el, root } = await mount('<mx-button icon="list" collapse>Display options</mx-button>');
  const b = shadow(el, 'button').getBoundingClientRect(), i = shadow(el, 'mx-icon').getBoundingClientRect();
  expect(Math.abs((b.left + b.right) / 2 - (i.left + i.right) / 2)).toBeLessThan(1.5);
  await expectAccessible(root);
});
