import { describe, it, expect } from 'vitest';
import { createToy, applyElapsed, interact, HOUR, OFFLINE_CAP_MS, detectEgg } from '../src/core/pet';
import { englishLevel, utter, teach, WORDS } from '../src/core/words';
import { irExchange } from '../src/core/ir';

const mk = (edition: 'classic' | 'baby' | 'deluxe' = 'classic') => createToy({ id: 't', name: 'Pip', edition, palette: 'snow', now: 0 });
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe('hunger and time', () => {
  it('hunger rises with time and is capped offline', () => {
    const s = mk(); const h0 = s.hunger;
    applyElapsed(s, 2 * HOUR);
    expect(s.hunger).toBeCloseTo(h0 + 12, 1);
    const a = mk(); applyElapsed(a, 500 * HOUR);
    expect(a.ageMs).toBe(OFFLINE_CAP_MS);
  });
  it('starving for hours makes it sick, and feeding cures it', () => {
    const s = mk(); s.hunger = 96;
    applyElapsed(s, 3 * HOUR);
    expect(s.sick).toBe(true);
    for (let i = 0; i < 3; i++) interact(s, 'feed', i * 1000, seeded());
    expect(s.sick).toBe(false);
  });
  it('baby edition gets hungry faster than deluxe', () => {
    const b = mk('baby'), d = mk('deluxe');
    applyElapsed(b, 3 * HOUR); applyElapsed(d, 3 * HOUR);
    expect(b.hunger).toBeGreaterThan(d.hunger);
  });
  it('tired toys fall asleep and recover energy', () => {
    const s = mk(); s.energy = 8;
    applyElapsed(s, 1 * HOUR);
    expect(s.sleeping).toBe(true);
    applyElapsed(s, 5 * HOUR);
    expect(s.energy).toBeGreaterThan(50);
  });
  it('sleeping toy wakes by itself when rested (live-style steps)', () => {
    const s = mk(); s.sleeping = true; s.energy = 10;
    for (let i = 0; i < 2880; i++) applyElapsed(s, 10000, Infinity);
    expect(s.sleeping).toBe(false);
  });
  it('toy put to sleep by covering the light stays asleep until uncovered', () => {
    const s = mk(); s.energy = 100; interact(s, 'dark', 0, seeded());
    expect(s.sleeping).toBe(true);
    for (let i = 0; i < 50; i++) applyElapsed(s, 10000, Infinity);
    expect(s.sleeping).toBe(true);
    interact(s, 'light', 1, seeded()); expect(s.sleeping).toBe(false);
  });
  it('offline 12 h does not make a baby sick and caps hunger at 94', () => {
    const b = mk('baby'); b.hunger = 20;
    applyElapsed(b, 12 * HOUR);
    expect(b.sick).toBe(false);
    expect(b.hunger).toBeLessThanOrEqual(94);
  });
  it('offline 12 h does not make a classic sick and caps hunger at 94', () => {
    const c = mk('classic'); c.hunger = 20;
    applyElapsed(c, 12 * HOUR);
    expect(c.sick).toBe(false);
    expect(c.hunger).toBeLessThanOrEqual(94);
  });
  it('offline 12 h does not make a deluxe sick and caps hunger at 94', () => {
    const d = mk('deluxe'); d.hunger = 20;
    applyElapsed(d, 12 * HOUR);
    expect(d.sick).toBe(false);
    expect(d.hunger).toBeLessThanOrEqual(94);
  });
});

describe('interaction', () => {
  it('feeding lowers hunger; petting raises mood', () => {
    const s = mk(); s.hunger = 80; const m = s.mood;
    interact(s, 'feed', 0, seeded());
    expect(s.hunger).toBe(55);
    interact(s, 'back', 10, seeded());
    expect(s.mood).toBeGreaterThan(m);
  });
  it('flipping upside down upsets it; sleeping toy wakes grumpy', () => {
    const s = mk(); const m = s.mood;
    interact(s, 'flip', 0, seeded());
    expect(s.mood).toBeLessThan(m);
    s.sleeping = true; s.mood = 50;
    const r = interact(s, 'tummy', 5, seeded());
    expect(s.sleeping).toBe(false); expect(r.anim).toBe('wake'); expect(s.mood).toBe(42);
  });
  it('darkness puts it to sleep', () => {
    const s = mk(); interact(s, 'dark', 0, seeded());
    expect(s.sleeping).toBe(true);
  });
  it('easter eggs fire from sequences', () => {
    const log = Array.from({ length: 6 }, (_, i) => ({ ev: 'feed' as const, t: 1000 * i }));
    expect(detectEgg(log, 6000)).toBe('burp-attack');
    const fan = (['tummy', 'back', 'tummy', 'back', 'feed'] as const).map((ev, i) => ({ ev, t: i * 500 }));
    expect(detectEgg(fan, 2500)).toBe('secret-fanfare');
    const s = mk();
    const l = Array.from({ length: 5 }, (_, i) => ({ ev: 'tickle' as const, t: i * 400 }));
    expect(interact(s, 'tickle', 1600, seeded(), l).egg).toBe('giggle-fit');
    expect(s.stats.eggs).toContain('giggle-fit');
  });
  it('upside-down-lullaby fires only for flip,tummy,tummy in order', () => {
    const l1 = (['flip', 'tummy', 'tummy'] as const).map((ev, i) => ({ ev, t: i * 200 }));
    expect(detectEgg(l1, 400)).toBe('upside-down-lullaby');
    const l2 = (['flip', 'tummy', 'back', 'tummy'] as const).map((ev, i) => ({ ev, t: i * 200 }));
    expect(detectEgg(l2, 600)).toBeUndefined();
    const l3 = (['tummy', 'flip', 'tummy'] as const).map((ev, i) => ({ ev, t: i * 200 }));
    expect(detectEgg(l3, 400)).toBeUndefined();
  });
});

describe('learning to talk', () => {
  it('starts as pure babble', () => {
    const s = mk(); const u = utter(s, 'tummy', seeded(3), 4);
    expect(u.tokens.every(t => t.kind === 'babble')).toBe(true);
    expect(englishLevel(s)).toBe(0);
  });
  it('words need repeated exposure, faster for babies', () => {
    const c = mk('classic'), b = mk('baby');
    for (let i = 0; i < 6; i++) { teach(c, 'feed', () => 0.5); teach(b, 'feed', () => 0.5); }
    expect(b.learned.length).toBeGreaterThan(c.learned.length);
  });
  it('English share rises with learned words and age', () => {
    const s = mk(); s.learned = WORDS.slice(0, 12); s.ageMs = 25 * 86400000;
    expect(englishLevel(s)).toBeGreaterThan(0.5);
    let words = 0, total = 0; const r = seeded(7);
    for (let i = 0; i < 200; i++) for (const t of utter(s, 'tummy', r, 3).tokens) { total++; if (t.kind === 'word') words++; }
    expect(words / total).toBeGreaterThan(0.4);
    const young = mk(); young.learned = ['hello'];
    let w2 = 0, t2 = 0; for (let i = 0; i < 200; i++) for (const t of utter(young, 'tummy', r, 3).tokens) { t2++; if (t.kind === 'word') w2++; }
    expect(w2 / t2).toBeLessThan(words / total);
  });
  it('IR chatter passes words between toys', () => {
    const a = mk(), b = mk('baby'); a.learned = ['hello', 'love'];
    irExchange(a, b); irExchange(a, b);
    expect(b.learned).toEqual(expect.arrayContaining(['hello', 'love']));
  });
});
