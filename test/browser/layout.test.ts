import { describe, expect, it, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import '../../packages/ui/src/index.js';
import type { MxAccordion, MxAccordionItem, MxTab, MxTabPanel, MxTabs } from '../../packages/ui/src/layout.js';
import { isOverlayOpen, type MxDrawer } from '../../packages/ui/src/overlay.js';
import type { MxSelect } from '../../packages/ui/src/pickers.js';
import { active, expectAccessible, mount, settle, shadow, until } from './helpers.js';

async function tabs(attrs = '', wrap = (s: string) => s) {
  const { root } = await mount(wrap(`<mx-tabs label="Issue" ${attrs}>
    <mx-tab panel="overview">Overview</mx-tab><mx-tab panel="activity">Activity</mx-tab><mx-tab panel="files" disabled>Files</mx-tab><mx-tab panel="links">Links</mx-tab>
    <mx-tab-panel name="overview">Overview body</mx-tab-panel><mx-tab-panel name="activity">Activity body</mx-tab-panel>
    <mx-tab-panel name="files">Files body</mx-tab-panel><mx-tab-panel name="links">Links body <a href="#x">a link</a></mx-tab-panel>
  </mx-tabs>`));
  const el = root.querySelector<MxTabs>('mx-tabs')!;
  await settle();
  return { root, el, tab: [...el.querySelectorAll<MxTab>('mx-tab')], panel: [...el.querySelectorAll<MxTabPanel>('mx-tab-panel')] };
}

describe('mx-tabs', () => {
  it('wires tabs and panels (roles, ids, aria-controls / labelledby); the first tab is selected and the one Tab stop', async () => {
    const { tab, panel } = await tabs();
    expect(tab.map((t) => t.getAttribute('role'))).toEqual(['tab', 'tab', 'tab', 'tab']);
    expect(tab.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false', 'false']);
    expect(tab.map((t) => t.tabIndex)).toEqual([0, -1, -1, -1]);
    expect(tab[0]!.getAttribute('aria-controls')).toBe(panel[0]!.id);
    expect(panel[0]!.getAttribute('aria-labelledby')).toBe(tab[0]!.id);
    expect(panel.map((p) => p.hidden)).toEqual([false, true, true, true]);
    expect(tab[2]!.getAttribute('aria-disabled')).toBe('true');
  });

  it('automatic activation: arrows select, skip disabled tabs, wrap; Home / End', async () => {
    const { el, tab, panel } = await tabs();
    const onChange = vi.fn();
    el.addEventListener('mx-change', (e) => onChange((e as CustomEvent).detail));
    tab[0]!.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(el.value).toBe('activity');
    expect(active()).toBe(tab[1]);
    await userEvent.keyboard('{ArrowRight}');
    expect(el.value).toBe('links');
    await userEvent.keyboard('{ArrowRight}');
    expect(el.value).toBe('overview');
    await userEvent.keyboard('{End}');
    expect(el.value).toBe('links');
    await userEvent.keyboard('{Home}');
    expect(el.value).toBe('overview');
    await settle();
    expect(panel.map((p) => p.hidden)).toEqual([false, true, true, true]);
    expect(onChange.mock.calls.map((c) => c[0])).toEqual(['activity', 'links', 'overview', 'links', 'overview']);
  });

  it('manual activation: arrows move focus only, Enter / Space select', async () => {
    const { el, tab } = await tabs('activation="manual"');
    tab[0]!.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(active()).toBe(tab[1]);
    expect(el.value).toBe('');
    await userEvent.keyboard('{Enter}');
    expect(el.value).toBe('activity');
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard(' ');
    expect(el.value).toBe('links');
  });

  it('right to left: → goes to the previous tab', async () => {
    const { el, tab } = await tabs('value="activity"', (s) => `<div dir="rtl">${s}</div>`);
    tab[1]!.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(el.value).toBe('overview');
  });

  it('a click selects; Tab moves from the list into the panel', async () => {
    const { el, tab, panel } = await tabs();
    await userEvent.click(tab[3]!);
    expect(el.value).toBe('links');
    await settle();
    if (server.browser !== 'webkit') {
      await userEvent.tab();
      expect(active()).toBe(panel[3]);
    }
  });

  it('pairs by order when tabs have no panel names', async () => {
    const { root } = await mount('<mx-tabs label="Plain"><mx-tab>One</mx-tab><mx-tab>Two</mx-tab><mx-tab-panel>1</mx-tab-panel><mx-tab-panel>2</mx-tab-panel></mx-tabs>');
    const el = root.querySelector<MxTabs>('mx-tabs')!;
    await settle();
    await userEvent.click(el.querySelectorAll('mx-tab')[1]!);
    expect(el.value).toBe('1');
    await settle();
    expect([...el.querySelectorAll<MxTabPanel>('mx-tab-panel')].map((p) => p.hidden)).toEqual([true, false]);
  });

  it('is accessible (horizontal and vertical)', async () => {
    const { root } = await tabs();
    const v = document.createElement('div');
    v.innerHTML = '<mx-tabs label="Settings" orientation="vertical"><mx-tab>Profile</mx-tab><mx-tab>Security</mx-tab><mx-tab-panel>p</mx-tab-panel><mx-tab-panel>s</mx-tab-panel></mx-tabs>';
    root.append(v);
    await settle();
    await expectAccessible(root);
  });
});

async function accordion(attrs = '') {
  const { el } = await mount<MxAccordion>(`<mx-accordion ${attrs}>
    <mx-accordion-item heading="Shipping">Ships in two days. <a href="#a">Details</a></mx-accordion-item>
    <mx-accordion-item heading="Returns" open>Thirty days.</mx-accordion-item>
    <mx-accordion-item heading="Warranty" disabled>One year.</mx-accordion-item>
    <mx-accordion-item heading="Support">Write to us.</mx-accordion-item>
  </mx-accordion>`);
  await settle();
  const items = [...el.querySelectorAll<MxAccordionItem>('mx-accordion-item')];
  return { el, items, btn: (i: number) => shadow(items[i]!, '.h') };
}

describe('mx-accordion', () => {
  it('single: opening one closes the other; aria-expanded / aria-controls; closed content is inert', async () => {
    const { el, items, btn } = await accordion();
    const onChange = vi.fn();
    el.addEventListener('mx-change', (e) => onChange((e as CustomEvent).detail));
    expect(btn(1).getAttribute('aria-expanded')).toBe('true');
    expect(btn(0).getAttribute('aria-controls')).toBe(shadow(items[0]!, '.panel').id);
    expect(shadow(items[0]!, '.panel').inert).toBe(true);
    await userEvent.click(btn(0));
    await settle();
    expect(items.map((i) => i.open)).toEqual([true, false, false, false]);
    expect(onChange).toHaveBeenLastCalledWith([0]);
    await userEvent.click(btn(0));
    expect(items[0]!.open).toBe(false);
  });

  it('multiple: several stay open', async () => {
    const { items, btn } = await accordion('multiple');
    await userEvent.click(btn(0));
    await userEvent.click(btn(3));
    expect(items.map((i) => i.open)).toEqual([true, true, false, true]);
  });

  it('↓ / ↑ / Home / End move between headings (skipping disabled), Enter toggles; a disabled item does not open', async () => {
    const { items, btn } = await accordion();
    btn(0).focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toBe(btn(1));
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toBe(btn(3));
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toBe(btn(0));
    await userEvent.keyboard('{End}');
    expect(active()).toBe(btn(3));
    await userEvent.keyboard('{Enter}');
    expect(items[3]!.open).toBe(true);
    btn(2).click(); /* aria-disabled: Playwright refuses to click it, a script click still must not open it */
    items[2]!.toggle();
    await settle();
    expect(items[2]!.open).toBe(false);
  });

  it('is accessible', async () => {
    const { el } = await accordion();
    await expectAccessible(el);
  });
});

async function drawer(attrs = 'heading="Filters"', inner = '<div style="padding:16px"><mx-input label="Search"></mx-input><mx-select label="Status"></mx-select></div>') {
  const { root } = await mount(`<mx-button id="opener">Open</mx-button>
    <mx-drawer ${attrs}>${inner}<mx-button slot="footer" variant="primary">Apply</mx-button></mx-drawer>`);
  const el = root.querySelector<MxDrawer>('mx-drawer')!;
  const opener = root.querySelector<HTMLElement>('#opener')!;
  const sel = root.querySelector<MxSelect>('mx-select');
  if (sel) sel.options = [{ value: 'a', label: 'Open' }, { value: 'b', label: 'Closed' }];
  await settle();
  return { root, el, opener, native: shadow<HTMLDialogElement>(el, 'dialog') };
}
async function openDrawer(el: MxDrawer, opener: HTMLElement) {
  opener.focus();
  el.open = true;
  await settle();
  await until(() => shadow<HTMLDialogElement>(el, 'dialog').open);
}

describe('mx-drawer', () => {
  it('opens modal from the inline end, Esc closes, focus returns', async () => {
    const { el, opener, native } = await drawer();
    const onClose = vi.fn();
    el.addEventListener('mx-close', onClose);
    await openDrawer(el, opener);
    expect(native.matches(':modal')).toBe(true);
    expect(isOverlayOpen()).toBe(true);
    await until(() => Math.abs(native.getBoundingClientRect().right - window.innerWidth) < 1);
    expect(native.dataset.pos).toBe('right');
    shadow(el.querySelector('mx-input')!, 'input').focus();
    await userEvent.keyboard('{Escape}');
    await until(() => !native.open);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(active()).toBe(shadow(opener, 'button'));
    expect(isOverlayOpen()).toBe(false);
  });

  it('placement: end is the left edge in RTL; start the right; bottom is a sheet at the bottom', async () => {
    const { el, opener, native } = await drawer('heading="Filters" placement="end"');
    document.documentElement.dir = 'rtl';
    await openDrawer(el, opener);
    await until(() => native.getBoundingClientRect().left < 1);
    expect(native.dataset.pos).toBe('left');
    el.close();
    await until(() => !native.open);
    document.documentElement.dir = 'ltr';
    el.placement = 'bottom';
    await openDrawer(el, opener);
    await until(() => Math.abs(native.getBoundingClientRect().bottom - window.innerHeight) < 1);
    expect(native.getBoundingClientRect().width).toBe(window.innerWidth);
  });

  it('a backdrop click closes it; × closes it', async () => {
    const { el, opener, native } = await drawer();
    await openDrawer(el, opener);
    await userEvent.click(document.body, { position: { x: 8, y: 200 }, force: true } as never).catch(() => {
      native.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 8, clientY: 200 }));
      native.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 8, clientY: 200 }));
    });
    await until(() => !native.open);
    await openDrawer(el, opener);
    await userEvent.click(shadow(el, '.x'));
    await until(() => !native.open);
  });

  it('a select inside opens its list inside the drawer (the page behind is inert)', async () => {
    const { el, opener } = await drawer();
    await openDrawer(el, opener);
    const sel = el.querySelector<MxSelect>('mx-select')!;
    await userEvent.click(shadow(sel, '.trigger'));
    await until(() => sel.shadowRoot!.querySelector('mx-command-list'));
    const list = sel.shadowRoot!.querySelector('mx-command-list')!;
    await until(() => list.shadowRoot?.activeElement?.localName === 'input');
    /* the list mounted inside the drawer's top layer: the page behind is inert, the list is not */
    expect(el.contains(sel) && !list.closest('[inert]')).toBe(true);
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(sel.value).toBe('b');
    expect(shadow<HTMLDialogElement>(el, 'dialog').open).toBe(true);
  });

  it('phones: a side drawer leaves a strip of the page; full height', async () => {
    await page.viewport(390, 760);
    try {
      const { el, opener, native } = await drawer('heading="Menu" placement="start"');
      await openDrawer(el, opener);
      await until(() => native.getBoundingClientRect().left < 1);
      const r = native.getBoundingClientRect();
      expect(r.width).toBeLessThanOrEqual(390 - 48);
      expect(Math.round(r.height)).toBe(760);
    } finally {
      await page.viewport(1024, 720);
    }
  });

  it('is accessible open', async () => {
    const { el, opener } = await drawer();
    await openDrawer(el, opener);
    await expectAccessible(el);
  });
});
