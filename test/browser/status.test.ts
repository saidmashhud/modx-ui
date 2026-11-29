import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../packages/ui/src/index.js';
import { setKitStrings } from '../../packages/ui/src/base.js';
import type { MxAlert, MxBadge, MxProgress, MxSyncIndicator, SyncSource } from '../../packages/ui/src/status.js';
import { expectAccessible, mount, settle, shadow } from './helpers.js';

describe('mx-progress', () => {
  it('determinate: aria-valuenow / max, the fill width, the percentage', async () => {
    const { el } = await mount<MxProgress>('<mx-progress label="Uploading" value="30" max="120" show-value style="width:200px"></mx-progress>');
    const bar = shadow(el, '[role="progressbar"]');
    expect([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemax'), bar.getAttribute('aria-valuetext')]).toEqual(['30', '120', '25%']);
    expect(shadow(el, '.pct').textContent).toBe('25%');
    expect(Math.round(shadow(el, '.fill').getBoundingClientRect().width)).toBe(50);
  });

  it('indeterminate without a value: no aria-valuenow, named by kitStrings.loading', async () => {
    const { el } = await mount<MxProgress>('<mx-progress></mx-progress>');
    const bar = shadow(el, '[role="progressbar"]');
    expect(bar.hasAttribute('aria-valuenow')).toBe(false);
    expect(bar.getAttribute('aria-label')).toBe('Loading');
  });

  it('the fill starts at the inline start (right in RTL)', async () => {
    const { el } = await mount<MxProgress>('<mx-progress value="50" style="width:200px"></mx-progress>', { dir: 'rtl' });
    const track = shadow(el, '.track').getBoundingClientRect(), fill = shadow(el, '.fill').getBoundingClientRect();
    expect(Math.round(fill.right)).toBe(Math.round(track.right));
  });

  it('is accessible', async () => {
    const { root } = await mount('<mx-progress label="Sync" value="40" show-value></mx-progress><mx-progress indeterminate></mx-progress><mx-progress value="100" tone="success"></mx-progress>');
    await expectAccessible(root);
  });
});

describe('mx-skeleton', () => {
  it('text lines, rect and circle; hidden from assistive tech', async () => {
    const { root } = await mount(`<div aria-busy="true"><mx-skeleton lines="3"></mx-skeleton><mx-skeleton variant="rect" height="40px"></mx-skeleton>
      <mx-skeleton variant="circle" width="32px"></mx-skeleton></div>`);
    const [text, rect, circle] = [...root.querySelectorAll('mx-skeleton')];
    expect(text!.shadowRoot!.querySelectorAll('.t')).toHaveLength(3);
    expect(Math.round(shadow(rect!, '.s').getBoundingClientRect().height)).toBe(40);
    const c = shadow(circle!, '.s').getBoundingClientRect();
    expect([Math.round(c.width), Math.round(c.height)]).toEqual([32, 32]);
    for (const s of [text, rect, circle]) expect(s!.getAttribute('aria-hidden')).toBe('true');
    await expectAccessible(root);
  });
});

describe('mx-alert', () => {
  it('tone roles: warning / danger alert, info / success status', async () => {
    const { root } = await mount(`<mx-alert tone="info">i</mx-alert><mx-alert tone="success">s</mx-alert><mx-alert tone="warning">w</mx-alert><mx-alert tone="danger">d</mx-alert>`);
    expect([...root.querySelectorAll('mx-alert')].map((a) => shadow(a, '.box').getAttribute('role'))).toEqual(['status', 'status', 'alert', 'alert']);
  });

  it('dismissible: × fires a cancelable mx-dismiss, then hides', async () => {
    const { el } = await mount<MxAlert>('<mx-alert dismissible heading="Saved offline">Changes will sync later.</mx-alert>');
    const keep = vi.fn((e: Event) => e.preventDefault());
    el.addEventListener('mx-dismiss', keep, { once: true });
    await userEvent.click(shadow(el, '.x'));
    expect(keep).toHaveBeenCalled();
    expect(el.hidden).toBe(false);
    await userEvent.click(shadow(el, '.x'));
    expect(el.hidden).toBe(true);
  });

  it('is accessible in every tone, with heading and actions', async () => {
    const { root } = await mount(['info', 'success', 'warning', 'danger'].map((t) => `<mx-alert tone="${t}" heading="Heading ${t}" dismissible>
      Something happened. <mx-button slot="actions" size="sm">Retry</mx-button></mx-alert>`).join(''));
    await expectAccessible(root);
  });
});

describe('mx-badge', () => {
  it('caps at max ("99+"); hides at 0 unless show-zero; the label is what is read', async () => {
    const { root } = await mount(`<mx-badge count="7"></mx-badge><mx-badge count="140" label="{n} unread"></mx-badge>
      <mx-badge count="0"></mx-badge><mx-badge count="0" show-zero></mx-badge><mx-badge dot label="New"></mx-badge>`);
    const [a, b, z, z2, dot] = [...root.querySelectorAll<MxBadge>('mx-badge')];
    expect(shadow(a!, '[aria-hidden]').textContent).toBe('7');
    expect(shadow(b!, '[aria-hidden]').textContent).toBe('99+');
    expect(shadow(b!, '.sr-only').textContent).toBe('140 unread');
    expect(z!.shadowRoot!.querySelector('.b')).toBeNull();
    expect(shadow(z2!, '[aria-hidden]').textContent).toBe('0');
    expect(shadow(dot!, '.sr-only').textContent).toBe('New');
    await expectAccessible(root);
  });

  it('around an element it sits on the top inline-end corner (mirrored in RTL)', async () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      document.body.replaceChildren();
      const { el } = await mount<MxBadge>('<mx-badge count="3" label="{n} new"><mx-button icon="bell" label="Notifications"></mx-button></mx-badge>', { dir });
      await settle();
      const host = el.getBoundingClientRect(), b = shadow(el, '.b').getBoundingClientRect();
      if (dir === 'ltr') expect(b.right).toBeGreaterThan(host.right);
      else expect(b.left).toBeLessThan(host.left);
      expect(b.top).toBeLessThan(host.top);
      await expectAccessible(el);
    }
  });
});

/** A stand-in for a modx-store SyncEngine: what the indicator reads. */
function fakeEngine() {
  const subs = { status: new Set<(v: string) => void>(), state: new Set<() => void>() };
  let state = { pending: [] as unknown[], error: null as string | null };
  let status = 'idle';
  const engine: SyncSource = {
    status$: { subscribe: (fn) => { subs.status.add(fn); fn(status); return { unsubscribe: () => subs.status.delete(fn) }; } },
    store: {
      select: <R,>(sel: (s: typeof state) => R) => ({
        subscribe: (fn: (v: R) => void) => { const run = () => fn(sel(state)); subs.state.add(run); run(); return { unsubscribe: () => subs.state.delete(run) }; },
      }),
    },
  };
  return {
    engine, subs,
    setStatus(s: string) { status = s; for (const f of subs.status) f(s); },
    setState(p: Partial<typeof state>) { state = { ...state, ...p }; for (const f of subs.state) f(); },
  };
}

describe('mx-sync-indicator', () => {
  it('follows an engine: live → online, live + writes → syncing, offline + writes → queued, error; unsubscribes on disconnect', async () => {
    const { el } = await mount<MxSyncIndicator>('<mx-sync-indicator></mx-sync-indicator>');
    const f = fakeEngine();
    el.engine = f.engine;
    await settle();
    const text = () => shadow(el, '[role="status"]').textContent;
    expect(el.state).toBe('offline');
    f.setStatus('live');
    await settle();
    expect([el.state, text()]).toEqual(['online', 'Online']);
    f.setState({ pending: [1, 2] });
    await settle();
    expect(el.state).toBe('syncing');
    f.setStatus('offline');
    await settle();
    expect([el.state, text()]).toEqual(['queued', '2 queued']);
    f.setState({ error: 'HTTP 401' });
    f.setStatus('error');
    await settle();
    expect(el.state).toBe('error');
    expect(shadow(el, '[role="status"]').title).toBe('Sync failed: HTTP 401');
    el.remove();
    expect(f.subs.status.size + f.subs.state.size).toBe(0);
  });

  it('strings come from kitStrings; compact keeps the text for assistive tech', async () => {
    const { el } = await mount<MxSyncIndicator>('<mx-sync-indicator state="queued" pending="4" compact></mx-sync-indicator>');
    setKitStrings({ syncQueued: '{n} в очереди' });
    await settle();
    expect(shadow(el, '[role="status"]').textContent).toBe('4 в очереди');
    setKitStrings({ syncQueued: '{n} queued' });
  });

  it('is accessible in every state', async () => {
    const { root } = await mount(['online', 'syncing', 'offline', 'queued', 'error'].map((s) => `<mx-sync-indicator state="${s}" pending="3"></mx-sync-indicator>`).join(' '));
    await expectAccessible(root);
  });
});
