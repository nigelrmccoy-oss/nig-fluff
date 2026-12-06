import type { ToyState } from './types';
import { EDITIONS } from './editions';

/** Two toys chatter over IR: each word one knows that the other doesn't gives the listener some exposure. */
export function irExchange(a: ToyState, b: ToyState): { aToB: string[]; bToA: string[] } {
  const give = (from: ToyState, to: ToyState) => {
    const out: string[] = [];
    for (const w of from.learned) {
      if (to.learned.includes(w)) continue;
      to.exposure[w] = (to.exposure[w] ?? 0) + 1;
      out.push(w);
      if (to.exposure[w] >= EDITIONS[to.edition].teachThreshold) to.learned.push(w);
    }
    return out;
  };
  return { aToB: give(a, b), bToA: give(b, a) };
}
