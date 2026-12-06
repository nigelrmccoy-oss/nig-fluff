import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { FluffStore, sanitizeToy } from '../src/core/store';
import { createToy } from '../src/core/pet';

const toy = (id: string, name: string) => { const t = createToy({ id, name, edition: 'deluxe', palette: 'leopard', now: 5 }); t.learned = ['hello']; t.exposure = { hello: 3 }; return t; };

describe('persistence', () => {
  it('saves several toys and loads them back after reopening', async () => {
    const f = new IDBFactory();
    const a = await new FluffStore(f).open();
    await a.putToy(toy('1', 'Pip')); await a.putToy(toy('2', 'Moss')); await a.setMeta('active', '2');
    a.close();
    const b = await new FluffStore(f).open();
    const all = await b.listToys();
    expect(all.map(t => t.name)).toEqual(['Pip', 'Moss']);
    expect(all[0].learned).toEqual(['hello']); expect(all[0].edition).toBe('deluxe'); expect(all[0].palette).toBe('leopard');
    expect(await b.getMeta('active')).toBe('2');
    await b.deleteToy('1');
    expect((await b.listToys()).length).toBe(1);
  });
  it('exports to JSON and imports into a fresh database', async () => {
    const a = await new FluffStore(new IDBFactory()).open();
    await a.putToy(toy('9', 'Zed')); await a.setMeta('scene', 'picnic');
    const json = JSON.stringify(await a.exportAll());
    const b = await new FluffStore(new IDBFactory()).open();
    expect(await b.importAll(json)).toBe(1);
    expect((await b.getToy('9'))?.name).toBe('Zed');
    expect(await b.getMeta('scene')).toBe('picnic');
    await expect(b.importAll('{"format":"nope"}')).rejects.toThrow();
  });
  it('repairs missing or bad fields on import', () => {
    const t = sanitizeToy({ id: 'x', hunger: 999, edition: 'weird', palette: 'nope' })!;
    expect(t.hunger).toBe(100); expect(t.edition).toBe('classic'); expect(t.palette).toBe('cotton-candy');
    expect(sanitizeToy({ name: 'no id' })).toBeNull();
  });
});
