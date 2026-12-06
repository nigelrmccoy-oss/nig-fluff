import type { Utterance } from '../core/types';

const FORMANTS: Record<string, [number, number]> = { a: [800, 1250], e: [520, 1900], i: [300, 2300], o: [520, 900], u: [320, 850] };
const vowelOf = (s: string): string => { const m = s.match(/ee|oo|ay|[aeiou]/); const v = m ? m[0] : 'a'; return v === 'ee' ? 'i' : v === 'oo' ? 'u' : v === 'ay' ? 'e' : v; };

/** Web Audio synth. All sounds are generated here: babble, IR chirps, burps, snores. No samples. */
export class Voice {
  ctx?: AudioContext;
  master?: GainNode;
  muted = false;
  useSpeech = true;
  ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.55;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp); comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }
  private out(): AudioNode { this.ensure(); return this.muted ? this.ctx!.createGain() : this.master!; }

  private noise(t: number, dur: number, hp: number, gain: number) {
    const c = this.ctx!; const n = Math.max(1, Math.floor(c.sampleRate * dur));
    const b = c.createBuffer(1, n, c.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(); s.buffer = b;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = c.createGain(); g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(this.out()); s.start(t);
  }

  /** One babble syllable: buzzy voice through two vowel formants, with a little consonant burst. */
  syllable(text: string, t0: number, pitch: number, dur = 0.16, up = 1) {
    const c = this.ensure(); const v = FORMANTS[vowelOf(text)];
    const o = c.createOscillator(); o.type = 'sawtooth';
    const f0 = 300 * pitch * (0.9 + Math.random() * 0.5);
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * (up > 0 ? 1.35 : 0.75), t0 + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    for (const fq of v) {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq * (0.95 + pitch * 0.05); bp.Q.value = 7;
      o.connect(bp); bp.connect(g);
    }
    g.connect(this.out()); o.start(t0); o.stop(t0 + dur + 0.02);
    if (/^(z|sh|f|s)/.test(text)) this.noise(t0, 0.05, 4000, 0.18); else if (/^(p|b|t|d)/.test(text)) this.noise(t0, 0.02, 800, 0.2);
  }

  /** Speak an utterance. Returns total ms and calls onTick for each token (for beak flaps). */
  speak(u: Utterance, pitch: number, onTick?: (i: number) => void): number {
    const c = this.ensure(); let t = c.currentTime + 0.02; let ms = 0;
    u.tokens.forEach((tok, i) => {
      const startMs = ms;
      setTimeout(() => onTick?.(i), startMs);
      if (tok.kind === 'babble') { this.syllable(tok.text, t, pitch, 0.17, i % 2 ? -1 : 1); t += 0.22; ms += 220; }
      else {
        const syn = typeof speechSynthesis !== 'undefined' && this.useSpeech && !this.muted;
        if (syn) {
          const s = new SpeechSynthesisUtterance(tok.text); s.pitch = Math.min(2, 1.6 * pitch); s.rate = 1.15; s.volume = 0.8;
          setTimeout(() => speechSynthesis.speak(s), startMs);
        } else {
          for (const ch of tok.text.replace(/[^aeiou]/g, '').slice(0, 3) || 'a') this.syllable(ch + 'n', t, pitch * 1.2, 0.13);
        }
        t += 0.55; ms += 550;
      }
    });
    return ms;
  }

  chirp(count = 5, base = 1800) { // IR chatter: tiny digital blips
    const c = this.ensure(); let t = c.currentTime + 0.01;
    for (let i = 0; i < count; i++) {
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = base + (i % 3) * 300 + Math.random() * 200;
      const g = c.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.setValueAtTime(0.0001, t + 0.05);
      o.connect(g); g.connect(this.out()); o.start(t); o.stop(t + 0.06); t += 0.075;
    }
    return count * 75;
  }
  burp() {
    const c = this.ensure(); const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.5);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    const g = c.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    o.connect(lp); lp.connect(g); g.connect(this.out()); o.start(t); o.stop(t + 0.6);
  }
  snore() {
    const c = this.ensure(); const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(90, t); o.frequency.linearRampToValueAtTime(70, t + 0.9);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + 0.95);
    o.connect(g); g.connect(this.out()); o.start(t); o.stop(t + 1);
  }
  clap() { const c = this.ensure(); this.noise(c.currentTime, 0.09, 1500, 0.5); }
  yawn(pitch: number) {
    const c = this.ensure(); const t = c.currentTime;
    for (let i = 0; i < 4; i++) this.syllable('ao', t + i * 0.2, pitch * (1.1 - i * 0.12), 0.28, -1);
  }
  fanfare(pitch: number) {
    const c = this.ensure(); const t = c.currentTime;
    [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => {
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = 392 * Math.pow(2, n / 12) * pitch;
      const g = c.createGain(); g.gain.setValueAtTime(0.15, t + i * 0.14); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.14 + 0.13);
      o.connect(g); g.connect(this.out()); o.start(t + i * 0.14); o.stop(t + i * 0.14 + 0.15);
    });
  }
}
