import type { Voice } from './voice';

export interface Track { name: string; bpm: number; lead: (number | null)[]; bass: number[]; wave: OscillatorType }
// Original tiny tunes (C pentatonic-ish). Numbers are semitones above C4.
export const TRACKS: Track[] = [
  { name: 'Candy Pop', bpm: 116, wave: 'square', lead: [0, 4, 7, 4, 9, 7, 4, 2, 0, 4, 7, 12, 9, 7, 4, 0], bass: [-12, -12, -5, -5] },
  { name: 'Fuzz Disco', bpm: 126, wave: 'sawtooth', lead: [7, null, 7, 12, null, 9, 7, null, 4, null, 4, 9, null, 7, 4, 2], bass: [-12, -7, -12, -5] },
  { name: 'Moon Skip', bpm: 98, wave: 'triangle', lead: [12, 9, 7, 9, 12, null, 14, null, 12, 9, 7, 4, 7, null, 4, null], bass: [-12, -8, -5, -8] },
];

export class Sequencer {
  private timer: number | undefined;
  private step = 0; private nextT = 0;
  playing = false; track = 0;
  constructor(private voice: Voice, private onBeat: (beat: number) => void) {}

  start(track = this.track) {
    this.stop(); this.track = track % TRACKS.length;
    const c = this.voice.ensure(); this.step = 0; this.nextT = c.currentTime + 0.05; this.playing = true;
    this.timer = window.setInterval(() => this.pump(), 40);
  }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = undefined; this.playing = false; }

  private note(freq: number, t: number, dur: number, wave: OscillatorType, gain: number) {
    const c = this.voice.ctx!; const o = c.createOscillator(); o.type = wave; o.frequency.value = freq;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.voice.master!); o.start(t); o.stop(t + dur + 0.02);
  }
  private pump() {
    const c = this.voice.ctx; if (!c || !this.playing) return;
    const tr = TRACKS[this.track]; const sd = 60 / tr.bpm / 2; // eighth notes
    while (this.nextT < c.currentTime + 0.15) {
      const i = this.step % 16; const n = tr.lead[i];
      if (!this.voice.muted) {
        if (n !== null) this.note(261.63 * Math.pow(2, n / 12), this.nextT, sd * 0.9, tr.wave, 0.09);
        if (i % 4 === 0) this.note(261.63 * Math.pow(2, tr.bass[(i / 4) % 4] / 12), this.nextT, sd * 1.8, 'triangle', 0.16);
        if (i % 2 === 1) this.note(6000, this.nextT, 0.03, 'square', 0.015);
      }
      if (i % 2 === 0) { const b = this.step / 2, d = Math.max(0, (this.nextT - c.currentTime) * 1000); setTimeout(() => this.onBeat(b), d); }
      this.nextT += sd; this.step++;
    }
  }
}
