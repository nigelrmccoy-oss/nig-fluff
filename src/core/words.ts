import type { EventKind, Token, ToyState, Utterance } from './types';
import { EDITIONS } from './editions';

// The toy's own made-up babble (not any real toy's vocabulary).
const ONSETS = ['m', 'b', 't', 'z', 'l', 'p', 'v', 'n', 'f', 'gl', 'sh', 'pr', 'tw', 'zl', 'dr'];
const NUCLEI = ['a', 'i', 'o', 'u', 'ee', 'oo', 'ay', 'e'];
const CODAS = ['', '', '', 'p', 'n', 'zz', 'k', 'm'];

export function babbleSyllable(rnd: () => number): string {
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  return pick(ONSETS) + pick(NUCLEI) + pick(CODAS);
}

// Words the toy can learn to say over days. Each event hints at related words.
export const WORDS = [
  'hello', 'love', 'happy', 'good', 'more', 'play', 'hungry', 'yummy', 'no', 'help', 'yes',
  'night', 'sleep', 'moon', 'sun', 'music', 'dance', 'friend', 'you', 'me', 'cuddle', 'again',
];

export const TOPIC_WORDS: Record<EventKind, string[]> = {
  tummy: ['hello', 'love', 'cuddle', 'happy'],
  back: ['good', 'happy', 'more', 'cuddle'],
  tickle: ['play', 'happy', 'again', 'more'],
  poke: ['hello', 'you', 'me'],
  feed: ['hungry', 'yummy', 'more'],
  flip: ['no', 'help'],
  unflip: ['yes', 'good'],
  dark: ['night', 'sleep', 'moon'],
  light: ['sun', 'hello'],
  loud: ['music', 'you', 'me'],
  ir: ['friend', 'you', 'me'],
  dance: ['dance', 'music', 'play', 'again'],
};

export function englishLevel(s: ToyState): number {
  const ed = EDITIONS[s.edition];
  const frac = s.learned.length / WORDS.length;
  const age = Math.min(1, s.ageMs / 86400000 / ed.learnDays);
  return Math.max(0, Math.min(1, 0.65 * frac + 0.35 * age * (frac > 0 ? 1 : 0.4)));
}

/** Teach one word for an event. Returns the newly learned word, if any. */
export function teach(s: ToyState, ev: EventKind, rnd: () => number): { learned?: string; heard?: string } {
  const cands = TOPIC_WORDS[ev].filter(w => !s.learned.includes(w));
  if (!cands.length) return {};
  cands.sort((a, b) => (s.exposure[a] ?? 0) - (s.exposure[b] ?? 0) || rnd() - 0.5);
  const w = cands[0];
  s.exposure[w] = (s.exposure[w] ?? 0) + 1;
  if (s.exposure[w] >= EDITIONS[s.edition].teachThreshold) {
    s.learned.push(w);
    return { learned: w, heard: w };
  }
  return { heard: w };
}

/** Build something to say: babble that shifts toward learned English words as the level rises. */
export function utter(s: ToyState, topic: EventKind, rnd: () => number, len = 0): Utterance {
  const level = englishLevel(s);
  const n = len || 2 + Math.floor(rnd() * 3);
  const tokens: Token[] = [];
  const known = s.learned;
  const topical = TOPIC_WORDS[topic].filter(w => known.includes(w));
  for (let i = 0; i < n; i++) {
    const useWord = known.length > 0 && rnd() < level * 0.9;
    if (useWord) {
      const pool = topical.length && rnd() < 0.7 ? topical : known;
      tokens.push({ kind: 'word', text: pool[Math.floor(rnd() * pool.length)] });
    } else tokens.push({ kind: 'babble', text: babbleSyllable(rnd) });
  }
  return { tokens, caption: tokens.map(t => (t.kind === 'word' ? t.text.toUpperCase() : t.text)).join(' ') };
}
