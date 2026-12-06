import type { EditionId } from './types';

export interface Edition {
  id: EditionId; label: string; blurb: string;
  scale: number; eyeScale: number; teachThreshold: number; learnDays: number; hungerPerHour: number;
  pitch: number; crest: boolean; sleepy: number;
}

export const EDITIONS: Record<EditionId, Edition> = {
  classic: { id: 'classic', label: 'Classic', blurb: 'The all-rounder. Learns words at a steady pace.', scale: 1, eyeScale: 1, teachThreshold: 3, learnDays: 21, hungerPerHour: 6, pitch: 1.0, crest: false, sleepy: 1 },
  baby: { id: 'baby', label: 'Baby', blurb: 'Small, big-eyed and squeaky. Learns fast but gets hungry and sleepy sooner.', scale: 0.82, eyeScale: 1.18, teachThreshold: 2, learnDays: 10, hungerPerHour: 9, pitch: 1.4, crest: false, sleepy: 1.4 },
  deluxe: { id: 'deluxe', label: 'Deluxe', blurb: 'Bigger, with a head crest and a deeper voice. Slow learner, tireless dancer.', scale: 1.08, eyeScale: 1, teachThreshold: 3, learnDays: 28, hungerPerHour: 5, pitch: 0.88, crest: true, sleepy: 0.7 },
};
export const EDITION_IDS = Object.keys(EDITIONS) as EditionId[];

export type Pattern = 'solid' | 'spots' | 'stripes' | 'tipped';
export interface Palette {
  id: string; label: string; fur: string; belly: string; inner: string; beak: string; feet: string;
  pattern: Pattern; patternColor: string; iris: string;
}

export const PALETTES: Palette[] = [
  { id: 'cotton-candy', label: 'Cotton Candy', fur: '#ff8fc8', belly: '#fff0f7', inner: '#ffb3d6', beak: '#ffb347', feet: '#ffb347', pattern: 'solid', patternColor: '#ff8fc8', iris: '#3a1d6e' },
  { id: 'blueberry', label: 'Blueberry', fur: '#4f7dff', belly: '#dce8ff', inner: '#9db8ff', beak: '#ffcf40', feet: '#ffcf40', pattern: 'solid', patternColor: '#4f7dff', iris: '#10204f' },
  { id: 'lime-soda', label: 'Lime Soda', fur: '#8be04e', belly: '#f6ffd0', inner: '#c8f59a', beak: '#ff8a3d', feet: '#ff8a3d', pattern: 'solid', patternColor: '#8be04e', iris: '#16401a' },
  { id: 'grape-fizz', label: 'Grape Fizz', fur: '#9b5cf0', belly: '#efe0ff', inner: '#c9a4ff', beak: '#ffd54a', feet: '#ffd54a', pattern: 'solid', patternColor: '#9b5cf0', iris: '#220b4f' },
  { id: 'sunny', label: 'Sunny Yellow', fur: '#ffd84a', belly: '#fff7d6', inner: '#ffe58f', beak: '#ff7a2f', feet: '#ff7a2f', pattern: 'solid', patternColor: '#ffd84a', iris: '#4a2a05' },
  { id: 'snow', label: 'Snow Cloud', fur: '#f4f6ff', belly: '#ffffff', inner: '#ffd3e6', beak: '#ffa7c7', feet: '#ffa7c7', pattern: 'solid', patternColor: '#f4f6ff', iris: '#1f2f5a' },
  { id: 'leopard', label: 'Leopard Spots', fur: '#e8a33d', belly: '#fff0cf', inner: '#ffd9a0', beak: '#5a3a1a', feet: '#5a3a1a', pattern: 'spots', patternColor: '#6b3f12', iris: '#2d1a05' },
  { id: 'zebra-mint', label: 'Zebra Mint', fur: '#e9fff6', belly: '#ffffff', inner: '#bff0dc', beak: '#5fd3b5', feet: '#5fd3b5', pattern: 'stripes', patternColor: '#2b2b3a', iris: '#102a2a' },
  { id: 'tangerine', label: 'Tangerine Tips', fur: '#ff9a3c', belly: '#ffe9cf', inner: '#ffc88f', beak: '#3aa0ff', feet: '#3aa0ff', pattern: 'tipped', patternColor: '#c2410c', iris: '#3a1405' },
  { id: 'cosmos', label: 'Midnight Cosmos', fur: '#2f3580', belly: '#aab6ff', inner: '#6f7cff', beak: '#ffe14a', feet: '#ffe14a', pattern: 'spots', patternColor: '#b8c4ff', iris: '#1a1a5a' },
];
export const paletteById = (id: string): Palette => PALETTES.find(p => p.id === id) ?? PALETTES[0];
