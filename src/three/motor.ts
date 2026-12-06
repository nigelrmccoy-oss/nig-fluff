/** One motor, one cam shaft. Position 0..1 is one full turn; every cam-driven part is a function of it. */
export interface Step { to: number; speed?: number; hold?: number }

const wrap = (x: number) => x - Math.round(x);
const bump = (p: number, c: number, w: number) => { const d = Math.abs(wrap(p - c)); return d >= w ? 0 : 0.5 * (1 + Math.cos((Math.PI * d) / w)); };

export interface CamPose { lidsClosed: number; mouth: number; earDroop: number; earUp: number; lean: number }

export function camPose(p: number): CamPose {
  return {
    lidsClosed: Math.max(bump(p, 0.1, 0.05), bump(p, 0.62, 0.14), bump(p, 0.45, 0.04) * 0.5),
    mouth: Math.max(bump(p, 0.25, 0.08), bump(p, 0.45, 0.05) * 0.6, bump(p, 0.82, 0.08) * 0.8),
    earDroop: Math.max(bump(p, 0.45, 0.1), bump(p, 0.62, 0.16)),
    earUp: bump(p, 0.8, 0.1),
    lean: bump(p, 0.62, 0.14) * 0.35 - bump(p, 0.8, 0.1) * 0.15,
  };
}

export const CLIPS: Record<string, Step[]> = {
  blink: [{ to: 0.1, speed: 7 }, { to: 0, speed: 7 }],
  happy: [{ to: 0.25, speed: 3, hold: 0.35 }, { to: 0.8, speed: 2, hold: 0.5 }, { to: 0, speed: 2 }],
  giggle: [{ to: 0.25, speed: 4 }, { to: 0.8, speed: 4 }, { to: 0.25, speed: 4 }, { to: 0.8, speed: 4 }, { to: 0.25, speed: 4 }, { to: 0, speed: 3 }],
  upset: [{ to: 0.45, speed: 2, hold: 0.3 }, { to: 0.62, speed: 1.2, hold: 1.1 }, { to: 0, speed: 1 }],
  wake: [{ to: 0.8, speed: 2.5, hold: 0.9 }, { to: 0, speed: 1.5 }],
  yawn: [{ to: 0.25, speed: 0.8, hold: 1.2 }, { to: 0.1, speed: 2 }, { to: 0, speed: 1 }],
  eat: [{ to: 0.25, speed: 5 }, { to: 0, speed: 5 }, { to: 0.25, speed: 5 }, { to: 0, speed: 5 }, { to: 0.25, speed: 5 }, { to: 0, speed: 4 }],
  burp: [{ to: 0.8, speed: 3, hold: 0.3 }, { to: 0.25, speed: 5, hold: 0.9 }, { to: 0, speed: 2 }],
  listen: [{ to: 0.8, speed: 2.5, hold: 1.3 }, { to: 0, speed: 1.5 }],
  curious: [{ to: 0.8, speed: 3, hold: 0.5 }, { to: 0, speed: 2 }],
  sleep: [{ to: 0.62, speed: 0.6, hold: 1e9 }],
  sick: [{ to: 0.45, speed: 0.5, hold: 1e9 }],
};

export class Motor {
  pos = 0; private queue: Step[] = []; private holdLeft = 0; name = '';
  play(name: string) { this.name = name; this.queue = (CLIPS[name] ?? []).map(s => ({ ...s })); this.holdLeft = 0; }
  playSteps(steps: Step[]) { this.name = 'custom'; this.queue = steps.map(s => ({ ...s })); this.holdLeft = 0; }
  get busy() { return this.queue.length > 0; }
  /** The cam homes by the shortest way, like the home switch finding its notch. */
  update(dt: number) {
    const s = this.queue[0]; if (!s) { if (Math.abs(this.pos) > 1e-3) this.pos += Math.max(-3 * dt, Math.min(3 * dt, -this.pos)); return; }
    const err = s.to - this.pos;
    if (Math.abs(err) > 1e-3) { const v = (s.speed ?? 3) * dt; this.pos += Math.max(-v, Math.min(v, err)); return; }
    if (this.holdLeft === 0 && s.hold) this.holdLeft = s.hold;
    if (this.holdLeft > 0) { this.holdLeft -= dt; if (this.holdLeft > 0) return; }
    this.holdLeft = 0; this.queue.shift();
  }
}
