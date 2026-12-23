import { beforeEach, describe, expect, it } from 'vitest';
import { addSite, EMPTY_BOOK, serialise, type Site } from '../book';
import { createStore, STORAGE_KEY } from '../store';

const site = (id: string): Site => ({
  id, name: id, clientName: 'C', agreedPaise: 0, startDate: '2026-12-01', people: [], entries: [],
});

let data: Map<string, string>;
let full: boolean;
const storage = () => ({
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => {
    if (full) throw new Error('QuotaExceededError');
    data.set(k, v);
  },
});
const open = () => {
  const s = createStore(storage);
  s.reload();
  return s;
};

beforeEach(() => { data = new Map(); full = false; });

describe('store', () => {
  it('starts empty and keeps what is added', () => {
    const s = open();
    expect(s.getState()).toEqual({ status: 'ready', book: EMPTY_BOOK });
    expect(s.update((b) => addSite(b, site('a')))).toEqual({ ok: true });
    expect(open().getState()).toEqual({ status: 'ready', book: { sites: [site('a')] } });
  });

  it('builds on what another tab saved', () => {
    const one = open();
    const two = open();
    one.update((b) => addSite(b, site('a')));
    two.update((b) => addSite(b, site('b')));
    expect(open().getState()).toMatchObject({ book: { sites: [{ id: 'a' }, { id: 'b' }] } });
  });

  it('changes nothing when the browser cannot save', () => {
    const s = open();
    s.update((b) => addSite(b, site('a')));
    full = true;
    expect(s.update((b) => addSite(b, site('b')))).toMatchObject({ ok: false });
    expect(s.getState()).toMatchObject({ book: { sites: [{ id: 'a' }] } });
  });

  it('reports a failed change without saving', () => {
    const s = open();
    expect(s.update(() => { throw new Error('gone'); })).toEqual({ ok: false, message: 'gone' });
    expect(data.size).toBe(0);
  });

  it('never overwrites damaged data on its own', () => {
    data.set(STORAGE_KEY, '{"broken');
    const s = open();
    expect(s.getState()).toMatchObject({ status: 'damaged', raw: '{"broken' });
    expect(s.update((b) => addSite(b, site('a')))).toMatchObject({ ok: false });
    expect(data.get(STORAGE_KEY)).toBe('{"broken');
  });

  it('keeps a copy of damaged data when the user replaces it', () => {
    data.set(STORAGE_KEY, '{"broken');
    const s = open();
    expect(s.replaceAll({ sites: [site('a')] })).toEqual({ ok: true });
    expect(data.get(STORAGE_KEY)).toBe(serialise({ sites: [site('a')] }));
    expect([...data.values()]).toContain('{"broken');
  });

  it('leaves damaged data alone when there is no room for the copy', () => {
    data.set(STORAGE_KEY, '{"broken');
    const s = open();
    full = true;
    expect(s.replaceAll(EMPTY_BOOK)).toMatchObject({ ok: false });
    expect(data.get(STORAGE_KEY)).toBe('{"broken');
  });

  it('says when storage is turned off', () => {
    const s = createStore(() => { throw new Error('SecurityError'); });
    s.reload();
    expect(s.getState()).toEqual({ status: 'blocked' });
    expect(s.update((b) => b)).toMatchObject({ ok: false });
  });

  it('keeps entries on screen if storage is emptied while open', () => {
    const s = open();
    s.update((b) => addSite(b, site('a')));
    data.clear();
    s.update((b) => addSite(b, site('b')));
    expect(open().getState()).toMatchObject({ book: { sites: [{ id: 'a' }, { id: 'b' }] } });
  });
});
