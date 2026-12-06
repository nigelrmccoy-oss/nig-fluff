import type { ToyState } from './types';
import { createToy, newStats } from './pet';
import { EDITIONS, PALETTES } from './editions';

export const DB_NAME = 'nig-fluff';
export const SAVE_FORMAT = 'nig-fluff-save';
export const SAVE_VERSION = 1;

export interface SaveFile { format: string; version: number; exportedAt: number; toys: ToyState[]; meta: Record<string, unknown> }

const req = <T,>(r: IDBRequest<T>): Promise<T> => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

/** Fill in anything missing so older or hand-edited saves still load. */
export function sanitizeToy(raw: unknown, now = Date.now()): ToyState | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<ToyState>;
  if (typeof o.id !== 'string' || !o.id) return null;
  const base = createToy({ id: o.id, name: typeof o.name === 'string' && o.name ? o.name.slice(0, 24) : 'Fluff', edition: o.edition && o.edition in EDITIONS ? o.edition : 'classic', palette: PALETTES.some(p => p.id === o.palette) ? (o.palette as string) : PALETTES[0].id, now });
  const num = (v: unknown, d: number, lo = 0, hi = Infinity) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
  return {
    ...base,
    createdAt: num(o.createdAt, now), lastSeen: num(o.lastSeen, now), ageMs: num(o.ageMs, 0),
    hunger: num(o.hunger, 20, 0, 100), mood: num(o.mood, 60, 0, 100), energy: num(o.energy, 90, 0, 100),
    sleeping: !!o.sleeping, sick: !!o.sick, cureFeeds: num(o.cureFeeds, 0, 0, 10),
    exposure: o.exposure && typeof o.exposure === 'object' ? { ...o.exposure } : {},
    learned: Array.isArray(o.learned) ? o.learned.filter(w => typeof w === 'string') : [],
    recentFeeds: [], stats: { ...newStats(), ...(o.stats ?? {}), eggs: Array.isArray(o.stats?.eggs) ? o.stats!.eggs : [] },
  };
}

export class FluffStore {
  private db!: IDBDatabase;
  constructor(private factory: IDBFactory = indexedDB, private name = DB_NAME) {}

  async open(): Promise<this> {
    const r = this.factory.open(this.name, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('toys', { keyPath: 'id' });
      r.result.createObjectStore('meta');
    };
    this.db = await req(r);
    return this;
  }
  close() { this.db.close(); }

  async putToy(t: ToyState) { const tx = this.db.transaction('toys', 'readwrite'); await req(tx.objectStore('toys').put(t)); }
  async getToy(id: string): Promise<ToyState | undefined> { return req(this.db.transaction('toys').objectStore('toys').get(id)); }
  async listToys(): Promise<ToyState[]> {
    const all = (await req(this.db.transaction('toys').objectStore('toys').getAll())) as ToyState[];
    return all.sort((a, b) => a.createdAt - b.createdAt);
  }
  async deleteToy(id: string) { await req(this.db.transaction('toys', 'readwrite').objectStore('toys').delete(id)); }
  async setMeta(k: string, v: unknown) { await req(this.db.transaction('meta', 'readwrite').objectStore('meta').put(v, k)); }
  async getMeta<T = unknown>(k: string): Promise<T | undefined> { return req(this.db.transaction('meta').objectStore('meta').get(k)); }
  async allMeta(): Promise<Record<string, unknown>> {
    const st = this.db.transaction('meta').objectStore('meta');
    const keys = (await req(st.getAllKeys())) as string[];
    const out: Record<string, unknown> = {};
    for (const k of keys) out[k] = await req(this.db.transaction('meta').objectStore('meta').get(k));
    return out;
  }

  async exportAll(now = Date.now()): Promise<SaveFile> {
    return { format: SAVE_FORMAT, version: SAVE_VERSION, exportedAt: now, toys: await this.listToys(), meta: await this.allMeta() };
  }
  /** Import a save. Toys with an id that already exists are replaced. Returns the number of toys loaded. */
  async importAll(json: string | SaveFile): Promise<number> {
    const data: SaveFile = typeof json === 'string' ? JSON.parse(json) : json;
    if (!data || data.format !== SAVE_FORMAT || !Array.isArray(data.toys)) throw new Error('Not a Nig-Fluff save file');
    let n = 0;
    for (const raw of data.toys) { const t = sanitizeToy(raw); if (t) { await this.putToy(t); n++; } }
    if (data.meta && typeof data.meta === 'object') for (const [k, v] of Object.entries(data.meta)) await this.setMeta(k, v);
    return n;
  }
}
