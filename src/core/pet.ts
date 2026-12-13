import type { EventKind, Reaction, ToyState, EditionId } from './types';
import { EDITIONS } from './editions';
import { teach, utter, englishLevel } from './words';

export const HOUR = 3600000;
export const OFFLINE_CAP_MS = 12 * HOUR;
const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

export function newStats() {
  return { tummy: 0, back: 0, tickle: 0, feeds: 0, flips: 0, claps: 0, dances: 0, ir: 0, eggs: [] as string[] };
}

export function createToy(o: { id: string; name: string; edition: EditionId; palette: string; now: number }): ToyState {
  return {
    id: o.id, name: o.name, edition: o.edition, palette: o.palette, createdAt: o.now, lastSeen: o.now, ageMs: 0,
    hunger: 20, mood: 60, energy: 90, sleeping: false, sick: false, cureFeeds: 0,
    exposure: {}, learned: [], recentFeeds: [], stats: newStats(),
  };
}

/** Let time pass. Offline gaps are capped (default 12 h) so a toy never dies from being left alone. */
export function applyElapsed(s: ToyState, dtMs: number, capMs = OFFLINE_CAP_MS): ToyState {
  const dt = Math.max(0, Math.min(dtMs, capMs));
  const h = dt / HOUR;
  const ed = EDITIONS[s.edition];
  s.ageMs += dt;
  const hungerBefore = s.hunger;
  s.hunger = clamp(s.hunger + ed.hungerPerHour * h);
  if (s.sleeping) {
    s.energy = clamp(s.energy + 14 * h);
    s.mood = clamp(s.mood + (60 - s.mood) * Math.min(1, h * 0.3));
    if (s.energy >= 98 && !s.darkSleep) s.sleeping = false;
  } else {
    s.energy = clamp(s.energy - 4 * ed.sleepy * h);
    const target = s.hunger > 70 ? 15 : s.sick ? 20 : 55;
    s.mood = clamp(s.mood + (target - s.mood) * Math.min(1, h * 0.5));
    if (s.energy < 12 || (dt > 3 * HOUR && s.energy < 35)) s.sleeping = true;
  }
  const isOffline = capMs !== Infinity && dt >= 10 * 60 * 1000;
  if (!s.sick && s.hunger >= 95 && dt >= 2 * HOUR) {
    if (isOffline && hungerBefore < 95) {
      s.hunger = 94;
    } else {
      s.sick = true;
      s.cureFeeds = 3;
    }
  }
  return s;
}

export function ageDays(s: ToyState): number { return s.ageMs / 86400000; }

export interface EggRule { name: string; test: (log: { ev: EventKind; t: number }[], now: number) => boolean }
const count = (log: { ev: EventKind; t: number }[], ev: EventKind, since: number) => log.filter(e => e.ev === ev && e.t >= since).length;

export const EGGS: EggRule[] = [
  { name: 'burp-attack', test: (l, n) => count(l, 'feed', n - 60000) >= 6 },
  { name: 'giggle-fit', test: (l, n) => count(l, 'tickle', n - 6000) >= 5 },
  { name: 'echo-song', test: (l, n) => count(l, 'loud', n - 5000) >= 3 },
  { name: 'secret-fanfare', test: (l, n) => {
      const seq = l.filter(e => e.t >= n - 9000 && ['tummy', 'back', 'feed'].includes(e.ev)).map(e => e.ev).join(',');
      return seq.endsWith('tummy,back,tummy,back,feed');
    } },
  { name: 'upside-down-lullaby', test: (l, n) => {
      const w = l.filter(e => e.t >= n - 8000);
      const i = w.findIndex(e => e.ev === 'flip');
      return i >= 0 && i + 2 < w.length && w[i].ev === 'flip' && w[i+1].ev === 'tummy' && w[i+2].ev === 'tummy';
    } },
];

export function detectEgg(log: { ev: EventKind; t: number }[], now: number): string | undefined {
  return EGGS.find(r => r.test(log, now))?.name;
}

/** Apply one sensor event. Mutates and returns the reaction. `log` is the recent event list (this event is already in it). */
export function interact(
  s: ToyState, ev: EventKind, now: number, rnd: () => number = Math.random,
  log: { ev: EventKind; t: number }[] = [{ ev, t: now }],
): Reaction {
  const r: Reaction = { anim: 'none', say: null, taught: [] };
  const wasSleeping = s.sleeping;
  const wake = (grumpy: boolean) => {
    if (!s.sleeping) return false;
    s.sleeping = false; s.darkSleep = false; s.mood = clamp(s.mood - (grumpy ? 8 : 0)); r.anim = 'wake'; r.say = utter(s, ev, rnd, 2); return true;
  };
  const learn = () => {
    const t = teach(s, ev, rnd);
    if (t.learned) { r.taught.push(t.learned); r.note = `learned "${t.learned}"`; }
  };

  switch (ev) {
    case 'tummy': s.stats.tummy++; if (wake(true)) break; s.mood = clamp(s.mood + 6); learn(); r.anim = 'happy'; r.say = utter(s, ev, rnd); break;
    case 'back': s.stats.back++; if (wake(true)) break; s.mood = clamp(s.mood + 8); s.energy = clamp(s.energy - 0.5); learn(); r.anim = 'happy'; r.say = utter(s, ev, rnd); break;
    case 'poke': if (wake(true)) break; s.mood = clamp(s.mood + 1); learn(); r.anim = 'curious'; r.say = utter(s, ev, rnd, 2); break;
    case 'tickle': s.stats.tickle++; if (wake(true)) break; s.mood = clamp(s.mood + 9); s.energy = clamp(s.energy - 1); learn(); r.anim = 'giggle'; r.say = utter(s, ev, rnd, 3); break;
    case 'feed':
      if (s.sleeping) { r.anim = 'sleep'; break; }
      s.stats.feeds++; s.recentFeeds = [...s.recentFeeds.filter(t => t > now - 60000), now];
      s.hunger = clamp(s.hunger - 25); s.mood = clamp(s.mood + 3); learn(); r.anim = 'eat'; r.say = utter(s, ev, rnd, 2);
      if (s.sick) { s.cureFeeds -= 1; if (s.cureFeeds <= 0) { s.sick = false; s.mood = clamp(s.mood + 15); r.note = 'feeling better!'; } }
      break;
    case 'flip': s.stats.flips++; if (wake(true)) break; s.mood = clamp(s.mood - 8); learn(); r.anim = 'upset'; r.say = utter(s, ev, rnd, 3); break;
    case 'unflip': s.mood = clamp(s.mood + 2); learn(); if (!s.sleeping) { r.anim = 'happy'; r.say = utter(s, ev, rnd, 2); } break;
    case 'dark': learn(); if (!s.sleeping) { s.sleeping = true; s.darkSleep = true; r.anim = 'sleep'; r.say = utter(s, ev, rnd, 2); } break;
    case 'light': s.darkSleep = false; if (s.sleeping && s.energy < 40) { wake(true); } else if (s.sleeping) { wake(false); } else { r.anim = 'wake'; } learn(); break;
    case 'loud': s.stats.claps++; if (wake(true)) break; s.mood = clamp(s.mood + 2); learn(); r.anim = 'listen'; r.say = utter(s, ev, rnd, 2); break;
    case 'ir': s.stats.ir++; if (s.sleeping) break; s.mood = clamp(s.mood + 5); learn(); r.anim = 'happy'; r.say = utter(s, ev, rnd, 3); break;
    case 'dance': s.stats.dances++; if (s.sleeping) break; s.mood = clamp(s.mood + 8); s.energy = clamp(s.energy - 4); learn(); r.anim = 'dance'; r.say = utter(s, ev, rnd, 3); break;
  }
  const egg = wasSleeping && !s.sleeping ? undefined : detectEgg(log, now);
  if (egg) {
    r.egg = egg;
    if (!s.stats.eggs.includes(egg)) s.stats.eggs.push(egg);
    r.anim = egg === 'burp-attack' ? 'burp' : egg === 'upside-down-lullaby' ? 'sleep' : egg === 'giggle-fit' ? 'giggle' : 'dance';
  }
  return r;
}

export function status(s: ToyState): string {
  if (s.sleeping) return 'sleeping';
  if (s.sick) return 'sick';
  if (s.hunger > 75) return 'hungry';
  if (s.mood > 75) return 'delighted';
  if (s.mood < 30) return 'grumpy';
  return 'content';
}
export { englishLevel };
