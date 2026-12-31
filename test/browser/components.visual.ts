/**
 * Visual regression: a handful of key components, compared with baselines in __screenshots__/ (one per browser and
 * platform). Run `npm run test:visual`; after a deliberate change `npm run test:visual -- --update` and review the
 * new PNGs. CI (Linux) compares against the *-linux.png baselines, made by the `browser` job when none exist.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { confirmDialog } from '../../packages/ui/src/index.js';
import type { MxSelect } from '../../packages/ui/src/pickers.js';
import type { MxToastRegion, MxDialog, MxDrawer } from '../../packages/ui/src/overlay.js';
import type { MxCombobox, MxMultiselect } from '../../packages/ui/src/combobox.js';
import { mount, settle, shadow, tick, until } from './helpers.js';

/* the calendar marks "today": pin the clock (Date only, timers stay real) */
beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 10, 25, 12)); });
afterAll(() => { vi.useRealTimers(); });

const shot = (el: Element, name: string) => expect.element(page.elementLocator(el)).toMatchScreenshot(name);

async function themed(theme: 'dark' | 'light') {
  document.documentElement.dataset.theme = theme;
  await tick(300);
}

describe.each(['dark', 'light'] as const)('%s theme', (theme) => {
  it('buttons', async () => {
    await themed(theme);
    const { root } = await mount(`<mx-button variant="primary" icon="plus">New issue</mx-button>
      <mx-button>Secondary</mx-button><mx-button variant="ghost">Ghost</mx-button><mx-button variant="danger">Delete</mx-button>
      <mx-button size="sm">Small</mx-button><mx-button loading>Saving</mx-button><mx-button disabled>Disabled</mx-button>`,
    { style: 'display:flex;gap:8px;align-items:center;padding:12px;width:max-content;background:var(--mx-bg)' });
    await shot(root, `buttons-${theme}`);
  });

  it('fields', async () => {
    await themed(theme);
    const { root } = await mount(`<mx-input label="Title" value="Ship the docs"></mx-input>
      <mx-input label="Email" error="Not an address" value="ada@"></mx-input>
      <mx-select label="Status" value="doing" block></mx-select>
      <mx-date-picker label="Due" value="2026-11-18" block></mx-date-picker>
      <mx-switch checked>Notify me</mx-switch>
      <mx-segmented label="View"></mx-segmented>`,
    { style: 'display:grid;gap:12px;padding:12px;width:320px;background:var(--mx-bg)' });
    const sel = root.querySelector<MxSelect>('mx-select')!;
    sel.options = [{ value: 'todo', label: 'Todo' }, { value: 'doing', label: 'In progress' }];
    const seg = root.querySelector<HTMLElement & { options: unknown; value: string }>('mx-segmented')!;
    seg.options = [{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }, { value: 'time', label: 'Timeline' }];
    seg.value = 'board';
    await settle();
    await tick(300);
    await shot(root, `fields-${theme}`);
  });
});

describe.each(['dark', 'light'] as const)('states, %s theme', (theme) => {
  it('field notes, chips, danger', async () => {
    await themed(theme);
    const { root } = await mount(`<mx-input label="Имя" hint="Как в паспорте" required></mx-input>
      <mx-input label="Пароль" type="password" value="secret"></mx-input>
      <mx-input label="Вес" unit="кг" value="12" clearable></mx-input>
      <mx-textarea label="Заметка" error="Заполните это поле" min-rows="2"></mx-textarea>
      <mx-money-input label="Сумма" value="1200" currency="USD"></mx-money-input>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><mx-chip interactive>Все</mx-chip><mx-chip interactive selected removable>Дизайн</mx-chip><mx-chip color="#4cb782">Метка</mx-chip></div>
      <div style="display:flex;gap:8px;align-items:center"><mx-button variant="danger" solid>Удалить</mx-button><mx-button pressed>Вкл</mx-button><mx-switch>Выкл</mx-switch><mx-switch checked>Вкл</mx-switch></div>
      <div style="display:flex;gap:6px"><mx-status-icon status="in_progress"></mx-status-icon><mx-status-icon status="in_review"></mx-status-icon><mx-status-icon status="done"></mx-status-icon><mx-priority-icon priority="1"></mx-priority-icon></div>
      <mx-stat label="Прибыль" tone="pos">+1 200</mx-stat>`,
    { style: 'display:grid;gap:12px;padding:12px;width:320px;background:var(--mx-bg)' });
    await settle();
    await shot(root, `states-${theme}`);
  });
});

/* wave 1: choices, combobox / multiselect, money, files, status, tabs, accordion */
const PEOPLE = [{ value: 'ada', label: 'Ada Lovelace' }, { value: 'alan', label: 'Alan Turing' }, { value: 'grace', label: 'Grace Hopper' }];

describe.each(['dark', 'light'] as const)('wave 1, %s theme', (theme) => {
  it('choices and pickers', async () => {
    await themed(theme);
    const { root } = await mount(`<mx-checkbox checked>Email me</mx-checkbox><mx-checkbox indeterminate>All issues</mx-checkbox><mx-checkbox>Weekly digest</mx-checkbox>
      <mx-radio-group label="Priority" value="b" orientation="horizontal"><mx-radio value="a">Low</mx-radio><mx-radio value="b">Medium</mx-radio><mx-radio value="c" disabled>High</mx-radio></mx-radio-group>
      <mx-combobox label="Assignee" value="grace" block></mx-combobox>
      <mx-multiselect label="Reviewers" block></mx-multiselect>
      <mx-money-input label="Amount" value="1234567.5" currency="TJS"></mx-money-input>
      <mx-date-range-picker label="Period" block></mx-date-range-picker>
      <mx-file-drop label="Attachments">PDF or PNG, up to 10 MB</mx-file-drop>`,
    { style: 'display:grid;gap:12px;padding:12px;width:340px;background:var(--mx-bg)' });
    root.querySelector<MxCombobox>('mx-combobox')!.options = PEOPLE;
    const ms = root.querySelector<MxMultiselect>('mx-multiselect')!;
    ms.options = PEOPLE;
    ms.values = ['ada', 'alan'];
    const range = root.querySelector<HTMLElement & { startDay: string; endDay: string }>('mx-date-range-picker')!;
    range.startDay = '2026-11-02';
    range.endDay = '2026-11-15';
    await settle();
    await tick(300);
    await shot(root, `wave1-fields-${theme}`);
  });

  it('status', async () => {
    await themed(theme);
    const { root } = await mount(`<mx-alert tone="info" heading="Heads up">Sync runs every minute.</mx-alert>
      <mx-alert tone="success" dismissible>Saved.</mx-alert><mx-alert tone="warning">Working offline: 3 changes queued.</mx-alert>
      <mx-alert tone="danger" heading="Could not save">The server refused the change. <mx-button slot="actions" size="sm">Retry</mx-button></mx-alert>
      <mx-progress label="Uploading" value="64" show-value></mx-progress>
      <div style="display:flex;gap:16px;align-items:center"><mx-badge count="3"></mx-badge><mx-badge count="120" tone="danger"></mx-badge><mx-badge count="7" tone="neutral"></mx-badge>
        <mx-badge dot><mx-icon name="bell"></mx-icon></mx-badge>
        <mx-sync-indicator state="online"></mx-sync-indicator><mx-sync-indicator state="queued" pending="3"></mx-sync-indicator><mx-sync-indicator state="error"></mx-sync-indicator></div>
      <div><mx-skeleton lines="2"></mx-skeleton></div>`,
    { style: 'display:grid;gap:12px;padding:12px;width:420px;background:var(--mx-bg)' });
    /* the skeleton pulses: hold it still for the comparison */
    for (const s of root.querySelectorAll('mx-skeleton')) for (const x of s.shadowRoot!.querySelectorAll<HTMLElement>('.s')) x.style.animation = 'none';
    await settle();
    await tick(300);
    await shot(root, `wave1-status-${theme}`);
  });

  it('tabs and accordion', async () => {
    await themed(theme);
    const { root } = await mount(`<mx-tabs label="Issue" value="activity"><mx-tab panel="overview">Overview</mx-tab><mx-tab panel="activity">Activity</mx-tab><mx-tab panel="files" disabled>Files</mx-tab>
        <mx-tab-panel name="overview">Overview</mx-tab-panel><mx-tab-panel name="activity">Two comments today.</mx-tab-panel><mx-tab-panel name="files">Files</mx-tab-panel></mx-tabs>
      <mx-accordion><mx-accordion-item heading="Shipping" open>Ships in two days.</mx-accordion-item><mx-accordion-item heading="Returns">Thirty days.</mx-accordion-item></mx-accordion>`,
    { style: 'display:grid;gap:16px;padding:12px;width:360px;background:var(--mx-bg)' });
    await settle();
    await tick(400);
    await shot(root, `wave1-layout-${theme}`);
  });
});

describe('overlays', () => {
  it('combobox list open (dark)', async () => {
    await themed('dark');
    const { root } = await mount('<mx-combobox label="Assignee" style="width:260px"></mx-combobox>', { style: 'padding:12px;height:260px' });
    const cb = root.querySelector<MxCombobox>('mx-combobox')!;
    cb.options = PEOPLE;
    await settle();
    await userEvent.click(shadow(cb, 'input'));
    await userEvent.keyboard('a');
    await until(() => cb.shadowRoot!.querySelector('.pop')?.matches(':popover-open'));
    await settle(cb.shadowRoot!);
    await tick(300);
    await shot(shadow(cb, '.pop'), 'combobox-open');
  });

  it('drawer (light)', async () => {
    await themed('light');
    const { root } = await mount(`<mx-drawer heading="Filters" size="320px"><div style="padding:16px;display:grid;gap:12px">
      <mx-input label="Search" value="sync"></mx-input><mx-checkbox checked>Only mine</mx-checkbox></div>
      <mx-button slot="footer">Reset</mx-button><mx-button slot="footer" variant="primary">Apply</mx-button></mx-drawer>`);
    const d = root.querySelector<MxDrawer>('mx-drawer')!;
    d.open = true;
    await settle();
    await tick(500);
    (document.activeElement as HTMLElement | null)?.blur();
    await shot(shadow(d, 'dialog'), 'drawer-light');
  });

  it('date picker calendar (dark)', async () => {
    await themed('dark');
    const { root } = await mount('<mx-date-picker label="Due" value="2026-11-18"></mx-date-picker>');
    const dp = root.querySelector('mx-date-picker')!;
    shadow(dp, '.trigger').focus();
    await userEvent.keyboard('{Enter}');
    await until(() => dp.shadowRoot!.querySelector('.cal'));
    await tick(400);
    await expect.element(page.getByRole('dialog', { name: 'Due' })).toMatchScreenshot('date-picker-open');
  });

  it('dialog (light)', async () => {
    await themed('light');
    const { root } = await mount(`<mx-dialog heading="Rename project" width="420px"><div style="padding:16px">
      <mx-input label="Name" value="Mobile app"></mx-input></div>
      <mx-button slot="footer">Cancel</mx-button><mx-button slot="footer" variant="primary">Rename</mx-button></mx-dialog>`);
    const d = root.querySelector<MxDialog>('mx-dialog')!;
    d.open = true;
    await settle();
    await tick(500);
    (document.activeElement as HTMLElement | null)?.blur();
    await shot(shadow(d, 'dialog'), 'dialog-light');
  });

  it('toasts (dark)', async () => {
    await themed('dark');
    const { root } = await mount('<mx-toast-region></mx-toast-region>');
    const t = root.querySelector<MxToastRegion>('mx-toast-region')!;
    t.toasts = [
      { id: 1, message: 'Issue archived', tone: 'info', action: { label: 'Undo' } },
      { id: 2, message: 'Saved', tone: 'success' },
      { id: 3, message: 'Could not reach the server', tone: 'danger' },
    ];
    await settle();
    await tick(500);
    await shot(shadow(t, '.list'), 'toasts-dark');
  });
});

describe('menus and questions', () => {
  for (const theme of ['dark', 'light'] as const) {
    it(`menu, months, small pieces (${theme})`, async () => {
      await themed(theme);
      const { root } = await mount(`<div style="width:260px;border-radius:12px;background:var(--mx-surface-overlay);box-shadow:var(--mx-shadow-popover)"><mx-command-list aria-label="Actions" heading="Issue" back></mx-command-list></div>
        <nav aria-label="Main" style="width:200px"><mx-nav-item href="/a" icon="inbox" active count="3">Inbox</mx-nav-item><mx-nav-item href="/b" icon="flow" count="12">Plans</mx-nav-item><mx-nav-item href="/c" icon="book">Books</mx-nav-item></nav>
        <mx-breadcrumbs current="Page"></mx-breadcrumbs><mx-avatar-group></mx-avatar-group>
        <div><mx-icon name="map"></mx-icon> <mx-icon name="pin"></mx-icon> <mx-icon name="calendar-check"></mx-icon> <mx-icon name="lightbulb"></mx-icon> <mx-icon name="chevron-up"></mx-icon> <mx-icon name="nope"></mx-icon></div>
        <mx-empty compact heading="No files yet" icon="file">Drop one here.</mx-empty><mx-empty compact tone="danger" heading="Could not load"><mx-button slot="action" size="sm">Try again</mx-button></mx-empty>`,
      { style: 'display:grid;gap:12px;padding:16px;width:320px;background:var(--mx-bg)' });
      root.querySelector('mx-command-list')!.items = [{ value: 'a', label: 'Edit', icon: 'edit', shortcut: ['E'] }, { value: 'b', label: 'Move to', icon: 'folder', items: [{ value: 'c', label: 'Team' }] }, { value: 'd', label: 'Copy', icon: 'copy', disabled: true }, { value: 'x', label: 'Delete', icon: 'trash', danger: true, separator: true }];
      root.querySelector('mx-command-list')!.selected = ['b'];
      root.querySelector('mx-breadcrumbs')!.items = ['Acme', 'Build', 'Core', 'Docs'].map((label) => ({ label, href: `/${label}` }));
      root.querySelector('mx-avatar-group')!.people = ['Ada Byron', 'Alan Turing', 'Grace Hopper', 'Kurt Godel', 'Emmy Noether', 'Max Born'].map((name, i) => ({ name, color: ['#4ea7fc', '#c2410c', '#0f766e', '#b45309'][i % 4] }));
      await settle();
      await tick(300);
      await shot(root, `menus-${theme}`);
    });
  }

  it('confirmDialog on a phone (dark)', async () => {
    await themed('dark');
    await page.viewport(390, 700);
    void confirmDialog({ heading: 'Delete the project?', message: 'Its 12 issues and 3 files go too. This cannot be undone.', confirm: 'Delete', danger: true });
    await until(() => document.querySelector('mx-dialog[compact]')?.shadowRoot?.querySelector('dialog')?.open);
    await tick(500);
    const d = document.querySelector<MxDialog>('mx-dialog[compact]')!;
    (d.querySelector('mx-button') as HTMLElement).blur();
    await shot(shadow(d, 'dialog'), 'confirm-phone-dark');
    d.close();
    await until(() => !document.querySelector('mx-dialog[compact]'));
    await page.viewport(1024, 768);
  });
});

describe('right to left', () => {
  it('wave 1 components', async () => {
    await themed('light');
    const { root } = await mount(`<mx-checkbox checked>إشعارات</mx-checkbox>
      <mx-radio-group label="الأولوية" value="b" orientation="horizontal"><mx-radio value="a">منخفضة</mx-radio><mx-radio value="b">متوسطة</mx-radio></mx-radio-group>
      <mx-money-input label="المبلغ" value="2500" currency="USD"></mx-money-input>
      <mx-progress label="رفع" value="40" show-value></mx-progress>
      <mx-tabs label="المهمة"><mx-tab>نظرة عامة</mx-tab><mx-tab>النشاط</mx-tab><mx-tab-panel>محتوى</mx-tab-panel><mx-tab-panel>نشاط</mx-tab-panel></mx-tabs>
      <mx-badge count="5"><mx-icon name="bell"></mx-icon></mx-badge>`,
    { dir: 'rtl', lang: 'ar', style: 'display:grid;gap:12px;padding:12px;width:320px;background:var(--mx-bg)' });
    await settle();
    await tick(400);
    await shot(root, 'rtl-wave1-light');
  });

  it('date picker calendar', async () => {
    await themed('dark');
    const { root } = await mount('<mx-date-picker label="الموعد" value="2026-11-18"></mx-date-picker>', { dir: 'rtl', lang: 'ar' });
    const dp = root.querySelector('mx-date-picker')!;
    shadow(dp, '.trigger').focus();
    await userEvent.keyboard('{Enter}');
    await until(() => dp.shadowRoot!.querySelector('.cal'));
    await tick(400);
    await expect.element(page.getByRole('dialog', { name: 'الموعد' })).toMatchScreenshot('rtl-date-picker-open');
  });

  it('fields and toasts', async () => {
    await themed('light');
    const { root } = await mount(`<mx-input label="العنوان" value="إطلاق الوثائق"></mx-input>
      <mx-select label="الحالة" value="b" block></mx-select>
      <mx-switch checked>إشعارات</mx-switch>
      <mx-breadcrumbs current="ENG-12"></mx-breadcrumbs>`,
    { dir: 'rtl', lang: 'ar', style: 'display:grid;gap:12px;padding:12px;width:320px;background:var(--mx-bg)' });
    const sel = root.querySelector<MxSelect>('mx-select')!;
    sel.options = [{ value: 'a', label: 'مفتوح' }, { value: 'b', label: 'قيد التنفيذ' }];
    const bc = root.querySelector<HTMLElement & { items: unknown }>('mx-breadcrumbs')!;
    bc.items = [{ label: 'الهندسة', href: '#' }, { label: 'المهام', href: '#' }];
    await settle();
    await tick(300);
    await shot(root, 'rtl-fields-light');
  });
});
