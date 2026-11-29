import { describe, expect, it } from 'vitest';
import { kitFormat } from '../src/base.js';
import { matchOptions } from '../src/combobox.js';
import { fileAccepted, formatBytes } from '../src/file-drop.js';
import { badgeText, syncIndicatorState, type SyncSource } from '../src/status.js';
import type { SyncEngine } from '../../store/src/sync.js';

describe('kitFormat', () => {
  it('fills {placeholders}, leaves unknown ones', () => {
    expect(kitFormat('{n} queued', { n: 3 })).toBe('3 queued');
    expect(kitFormat('{name} is larger than {max}.', { name: 'a.png' })).toBe('a.png is larger than {max}.');
  });
});

describe('matchOptions', () => {
  const o = [{ value: '1', label: 'Grace Hopper' }, { value: '2', label: 'Ada Lovelace', keywords: 'countess' }, { value: '3', label: 'Alan Turing', hint: 'Bletchley' },
    { value: '4', label: 'Hopper, Edward' }];
  it('every word must start a word (or be in the label); label prefixes first, else source order', () => {
    expect(matchOptions(o, 'hop').map((x) => x.value)).toEqual(['4', '1']);
    expect(matchOptions(o, 'count').map((x) => x.value)).toEqual(['2']);
    expect(matchOptions(o, 'bletch').map((x) => x.value)).toEqual(['3']);
    expect(matchOptions(o, 'a t').map((x) => x.value)).toEqual(['3']);
    expect(matchOptions(o, '  ').map((x) => x.value)).toEqual(['1', '2', '3', '4']);
    expect(matchOptions(o, 'zz')).toEqual([]);
  });
});

describe('files', () => {
  it('fileAccepted reads accept like the native input', () => {
    const png = { name: 'Shot.PNG', type: 'image/png' }, pdf = { name: 'a.pdf', type: 'application/pdf' };
    expect(fileAccepted(png, '')).toBe(true);
    expect(fileAccepted(png, 'image/*')).toBe(true);
    expect(fileAccepted(png, '.png')).toBe(true);
    expect(fileAccepted(pdf, 'image/*, .PDF')).toBe(true);
    expect(fileAccepted(pdf, 'image/*,text/plain')).toBe(false);
  });
  it('formatBytes', () => {
    expect(formatBytes(12, 'en-US')).toBe('12 bytes');
    expect(formatBytes(1500, 'en-US')).toBe('1.5 kB');
    expect(formatBytes(10_400_000, 'en-US')).toBe('10 MB');
  });
});

describe('status helpers', () => {
  it('badgeText caps at max', () => {
    expect([badgeText(7), badgeText(99), badgeText(100), badgeText(5, 4), badgeText(1000, 0), badgeText(-2)]).toEqual(['7', '99', '99+', '4+', '1000', '0']);
  });
  it('syncIndicatorState maps every SyncStatus', () => {
    expect(syncIndicatorState('live')).toBe('online');
    expect(syncIndicatorState('live', 2)).toBe('syncing');
    for (const s of ['bootstrapping', 'reconnecting', 'hydrated']) expect(syncIndicatorState(s)).toBe('syncing');
    expect(syncIndicatorState('offline')).toBe('offline');
    expect(syncIndicatorState('offline', 3)).toBe('queued');
    expect(syncIndicatorState('idle')).toBe('offline');
    expect(syncIndicatorState('error', 3)).toBe('error');
  });
  it('a modx-store SyncEngine is a SyncSource (checked by the type checker)', () => {
    const ok = (e: SyncEngine<{ todos: { id: string } }>): SyncSource => e;
    expect(typeof ok).toBe('function');
  });
});
