export type EditionId = 'classic' | 'baby' | 'deluxe';
export type EventKind =
  | 'tummy' | 'back' | 'tickle' | 'poke' | 'feed' | 'flip' | 'unflip' | 'dark' | 'light' | 'loud' | 'ir' | 'dance';

export interface Stats {
  tummy: number; back: number; tickle: number; feeds: number; flips: number; claps: number; dances: number; ir: number;
  eggs: string[];
}

export interface ToyState {
  id: string;
  name: string;
  edition: EditionId;
  palette: string;
  createdAt: number;
  lastSeen: number;
  ageMs: number;
  hunger: number; // 0 full .. 100 starving
  mood: number; // 0 grumpy .. 100 delighted
  energy: number; // 0 exhausted .. 100 rested
  sleeping: boolean;
  darkSleep?: boolean; // put to sleep by covering the light; stays asleep until uncovered
  sick: boolean;
  cureFeeds: number; // feeds still needed to cure sickness
  exposure: Record<string, number>;
  learned: string[];
  recentFeeds: number[];
  stats: Stats;
}

export interface Token { kind: 'babble' | 'word'; text: string }
export interface Utterance { tokens: Token[]; caption: string }

export interface Reaction {
  anim: 'happy' | 'giggle' | 'upset' | 'wake' | 'yawn' | 'eat' | 'burp' | 'listen' | 'dance' | 'none' | 'curious' | 'sleep';
  say: Utterance | null;
  taught: string[];
  egg?: string;
  note?: string;
}
