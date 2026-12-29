import { expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../packages/ui/src/index.js';
import type { MxAvatarGroup } from '../../packages/ui/src/display.js';
import type { MxBreadcrumbs } from '../../packages/ui/src/nav.js';
import type { MxCommandList } from '../../packages/ui/src/overlay.js';
import { expectAccessible, mount, settle, shadow, until } from './helpers.js';

it('a long trail folds its middle into a menu', async () => {
  const { el, root } = await mount<MxBreadcrumbs>('<mx-breadcrumbs current="Page"></mx-breadcrumbs>');
  el.items = ['Acme', 'Build', 'Core', 'Docs'].map((l) => ({ label: l, href: `/${l}` }));
  await settle();
  expect([...el.shadowRoot!.querySelectorAll('li a')].map((a) => a.textContent)).toEqual(['Acme', 'Docs']);
  await expectAccessible(root);
  const go = vi.fn();
  el.addEventListener('mx-navigate', (e) => go((e as CustomEvent).detail));
  await userEvent.click(shadow(el, '.fold'));
  await until(() => document.querySelector('mx-command-list')?.shadowRoot?.querySelectorAll('[role="option"]').length === 2);
  await userEvent.click(document.querySelector<MxCommandList>('mx-command-list')!.shadowRoot!.querySelectorAll('[role="option"]')[1]!);
  expect(go).toHaveBeenCalledWith('/Core');
});

it('avatars: a photo that fails leaves the initials; a group names the rest', async () => {
  const { root, el } = await mount('<mx-avatar name="Ada Byron" src="data:image/png;base64,AAAA"></mx-avatar><mx-avatar-group label="Watchers"></mx-avatar-group>');
  await until(() => !el.shadowRoot!.querySelector('img'));
  expect(shadow(el, 'span').textContent).toBe('AB');
  const g = root.querySelector<MxAvatarGroup>('mx-avatar-group')!;
  g.people = Array.from({ length: 7 }, (_, i) => ({ name: `Person ${i}` }));
  await settle();
  expect(g.shadowRoot!.querySelectorAll('mx-avatar').length).toBe(4);
  expect(shadow(g, '.rest .sr-only').textContent).toBe('and 3 more');
  await expectAccessible(root);
});

it('empty: compact and danger use the plain glyph; an unknown icon is not a plus; the current page is a filled pill', async () => {
  const { root } = await mount(`<mx-empty compact heading="No files" icon="file"></mx-empty><mx-empty tone="danger" heading="Could not load"></mx-empty>
    <mx-icon name="nope"></mx-icon><mx-icon name="plus"></mx-icon><nav aria-label="Main"><mx-nav-item href="/a" active count="3">A</mx-nav-item></nav>
    <mx-markdown source="# One\n\ntext\n\n| Item | Sum |\n|---|---|\n| a | 1 |"></mx-markdown>`);
  await settle();
  expect(root.querySelectorAll('mx-empty')[0]!.shadowRoot!.querySelector('mx-illustration')).toBeNull();
  expect(root.querySelectorAll('mx-empty')[1]!.shadowRoot!.querySelector('mx-icon')!.getAttribute('name')).toBe('alert');
  const [a, b] = [...root.querySelectorAll('mx-icon')].map((i) => i.shadowRoot!.innerHTML);
  expect(a).not.toBe(b);
  const nav = shadow(root.querySelector('mx-nav-item')!, 'a'), fill = getComputedStyle(nav).backgroundColor;
  expect(fill).not.toBe('rgba(0, 0, 0, 0)');
  expect(getComputedStyle(nav).color).not.toBe(fill);
  expect(shadow(root.querySelector('mx-markdown')!, '.table').getAttribute('aria-label')).toBe('Item, Sum');
  await expectAccessible(root);
});
