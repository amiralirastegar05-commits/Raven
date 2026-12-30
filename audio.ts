/* Procedural sound engine (WebAudio) plus the recorded samples shipped in
   assets/sfx: a real reload, a dry trigger, the kill confirm and three
   headshot stingers. Everything else is still synthesised. */

import emptyUrl from "./assets/sfx/empty.mp3";
import head1 from "./assets/sfx/head1.mp3";
import head2 from "./assets/sfx/head2.mp3";
import head3 from "./assets/sfx/head3.mp3";
import killUrl from "./assets/sfx/kill.mp3";
import mgUrl from "./assets/sfx/mg.mp3";
import pistolUrl from "./assets/sfx/pistol.mp3";
import shotgunUrl from "./assets/sfx/shotgun.mp3";
import sniperUrl from "./assets/sfx/sniper.mp3";
import sniperMythicUrl from "./assets/sfx/sniper_mythic.mp3";
import reloadUrl from "./assets/sfx/reload.mp3";
import reload2Url from "./assets/sfx/reload2.mp3";

type AmbientKind = "wind" | "city" | "industrial" | "cyber" | "desert" | "none";

/** one entry per recorded family; a family may hold several takes */
const SAMPLES: Record<string, string[]> = {
  kill: [killUrl],
  head: [head1, head2, head3],
  reload: [reloadUrl, reload2Url],
  empty: [emptyUrl],
  /* the recorded gunshots: one family per gun class */
  "gun-pistol": [pistolUrl],
  "gun-mg": [mgUrl],
  "gun-shotgun": [shotgunUrl],
  "gun-sniper": [sniperUrl],
  "gun-mythisniper": [sniperMythicUrl],
};

/** which recorded take belongs to a weapon id */
export function gunFamily(id: string, mythic: boolean): string | null {
  if (id === "pistol") return "gun-pistol";
  if (id === "smg" || id === "ar") return "gun-mg";
  if (id === "sg") return "gun-shotgun";
  if (id === "knife" || id === "karambit") return null;
  return mythic ? "gun-mythisniper" : "gun-sniper";
}

class Sfx {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  fxBus: GainNode | null = null;
  reverb: ConvolverNode | null = null;
  reverbSend: GainNode | null = null;
  noiseBuf: AudioBuffer | null = null;
  volume = 0.8;
  ambientNodes: AudioNode[] = [];
  ambientGain: GainNode | null = null;
  ambientEnabled = true;
  lastStep = 0;
  /** decoded takes, keyed by "family:index" */
  private buffers = new Map<string, AudioBuffer>();
  private loading = false;

  init() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.volume;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      this.master.connect(comp);
      comp.connect(ctx.destination);
      this.fxBus = ctx.createGain();
      this.fxBus.connect(this.master);

      // noise buffer
      const len = ctx.sampleRate * 2;
      const nb = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = nb.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb;

      // reverb impulse
      const rl = Math.floor(ctx.sampleRate * 1.6);
      const ib = ctx.createBuffer(2, rl, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const ch = ib.getChannelData(c);
        for (let i = 0; i < rl; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 2.6);
      }
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = ib;
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 0.28;
      this.reverbSend.connect(this.reverb);
      this.reverb.connect(this.master);
      void this.loadSamples();
    } catch {
      this.ctx = null;
    }
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }

  /** how many recorded takes are decoded (used by the offline check) */
  get loadedSamples() {
    return this.buffers.size;
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  private out(pan = 0, reverb = 0): { node: AudioNode; send: AudioNode | null } | null {
    if (!this.ctx || !this.fxBus) return null;
    const g = this.ctx.createGain();
    let tail: AudioNode = g;
    if (pan !== 0 && (this.ctx as AudioContext).createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      tail = p;
    }
    tail.connect(this.fxBus);
    if (reverb > 0 && this.reverbSend) {
      const s = this.ctx.createGain();
      s.gain.value = reverb;
      tail.connect(s);
      s.connect(this.reverbSend);
    }
    return { node: g, send: null };
  }

  tone(freq: number, end: number, dur: number, type: OscillatorType, vol: number, delay = 0, pan = 0, reverb = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = this.out(pan, reverb);
    if (!o) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + dur);
    const g = o.node as GainNode;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noise(dur: number, ftype: BiquadFilterType, f0: number, f1: number, vol: number, delay = 0, pan = 0, reverb = 0, q = 1) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf) return;
    const o = this.out(pan, reverb);
    if (!o) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = ftype;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = o.node as GainNode;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  /* ---------- sound primitives ---------- */
  /** resonant metal: magazine bodies, bolts, rails, buckles, plate hits */
  metal(freq: number, dur: number, vol: number, delay = 0, pan = 0, q = 14) {
    this.noise(dur, "bandpass", freq, freq * 0.72, vol, delay, pan, 0.05, q);
    this.tone(freq * 1.02, freq * 0.93, dur * 1.7, "triangle", vol * 0.3, delay, pan, 0.08);
    this.tone(freq * 1.71, freq * 1.58, dur * 1.2, "sine", vol * 0.16, delay, pan);
  }
  /** broadband transient followed by a short body: taps, boots, impacts, fabric */
  impact(attack: number, body: number, f0: number, f1: number, vol: number, delay = 0, pan = 0) {
    this.noise(Math.max(0.008, attack), "highpass", 6400, 3800, vol * 0.55, delay, pan, 0, 0.9);
    this.noise(body, "lowpass", f0, f1, vol, delay + 0.003, pan, 0.16, 1.1);
    this.tone(f1 * 2.1, f1 * 0.85, body * 1.6, "sine", vol * 0.45, delay, pan);
  }
  /** filtered analogue voice — round and warm instead of a bare sine beep */
  warm(freq: number, end: number, dur: number, vol: number, delay = 0, pan = 0, reverb = 0, cutoff = 2200) {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = this.out(pan, reverb);
    if (!o) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 0.9;
    lp.frequency.setValueAtTime(cutoff, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(140, cutoff * 0.32), t + dur);
    const g = o.node as GainNode;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lp);
    lp.connect(g);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /* ---------- game sounds ---------- */
  /* ---------------- recorded takes ---------------- */
  /** the packed build inlines every take as a data: URI, and the page policy
      (connect-src 'self' https: wss: blob:) refuses to *fetch* one — so the
      bytes are unwrapped here instead of going through the network stack */
  private async bytesOf(src: string): Promise<ArrayBuffer> {
    const comma = src.indexOf(",");
    if (src.startsWith("data:") && comma > 0) {
      const b64 = src.slice(comma + 1).replace(/\s/g, "");
      const bin = atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out.buffer;
    }
    const res = await fetch(src);
    return await res.arrayBuffer();
  }

  private async loadSamples() {
    const ctx = this.ctx;
    if (!ctx || this.loading) return;
    this.loading = true;
    for (const [family, list] of Object.entries(SAMPLES)) {
      for (let i = 0; i < list.length; i++) {
        const key = family + ":" + i;
        if (this.buffers.has(key)) continue;
        try {
          const buf = await ctx.decodeAudioData(await this.bytesOf(list[i]));
          this.buffers.set(key, buf);
        } catch {
          /* a missing take simply keeps the synthesised fallback */
        }
      }
    }
    this.loading = false;
  }

  /** plays one take of a family; returns false when nothing is decoded yet */
  private sample(family: string, opts: { gain?: number; rate?: number; pan?: number } = {}): boolean {
    const ctx = this.ctx;
    if (!ctx || !this.fxBus) return false;
    const list = SAMPLES[family];
    if (!list) return false;
    const take = Math.floor(Math.random() * list.length);
    const buf = this.buffers.get(family + ":" + take) || this.buffers.get(family + ":0");
    if (!buf) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = opts.rate ?? 1;
    const g = ctx.createGain();
    g.gain.value = opts.gain ?? 0.9;
    let tail: AudioNode = g;
    const pan = opts.pan ?? 0;
    if (pan !== 0 && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      tail = p;
    }
    src.connect(g);
    tail.connect(this.fxBus);
    src.start();
    return true;
  }

  /** family: the take recorded for this gun class (null = synthesised only) */
  shot(dist = 0, pan = 0, own = false, family: string | null = null) {
    if (!this.ctx) return;
    if (family) {
      // the recorded takes are hot, so everything is trimmed to sit under the HUD
      const gain = own ? 0.46 : Math.max(0.04, 1 - dist / 70) * 0.4;
      if (this.sample(family, { gain, pan, rate: 0.97 + Math.random() * 0.06 })) {
        if (own) {
          this.noise(0.05, "bandpass", 2400, 2000, 0.09, 0.38, 0, 0, 4);
          this.noise(0.06, "bandpass", 1500, 1200, 0.11, 0.52, 0, 0, 4);
        }
        return;
      }
    }
    const v = own ? 0.5 : Math.max(0.04, 1 - dist / 70) * 0.38;
    this.noise(0.35, "lowpass", 5200, 260, 0.9 * v, 0, pan, 0.9);
    this.noise(0.08, "highpass", 3000, 1800, 0.7 * v, 0, pan, 0.4);
    this.tone(170, 38, 0.32, "sine", 0.95 * v, 0, pan, 0.7);
    this.tone(900, 120, 0.1, "sawtooth", 0.25 * v, 0, pan);
    if (own) {
      // bolt action
      this.noise(0.05, "bandpass", 2400, 2000, 0.35, 0.38, 0, 0, 4);
      this.noise(0.06, "bandpass", 1500, 1200, 0.4, 0.52, 0, 0, 4);
    }
  }
  scopeIn() {
    this.noise(0.22, "bandpass", 500, 2600, 0.22, 0, 0, 0.2, 1.5);
    this.tone(1400, 1800, 0.05, "square", 0.05);
  }
  scopeOut() {
    this.noise(0.18, "bandpass", 2400, 500, 0.16, 0, 0, 0.1, 1.5);
  }
  hitMarker(head = false) {
    this.tone(head ? 1900 : 1300, head ? 2400 : 1000, 0.09, "square", 0.22);
    if (head) this.tone(2600, 2900, 0.1, "square", 0.18, 0.05);
  }
  kill() {
    if (this.sample("kill", { gain: 0.85, rate: 0.97 + Math.random() * 0.06 })) return;
    this.tone(660, 660, 0.12, "triangle", 0.4);
    this.tone(990, 990, 0.18, "triangle", 0.4, 0.09);
    this.tone(1320, 1320, 0.3, "triangle", 0.35, 0.18, 0, 0.3);
  }
  /** the small skull that pops up after a headshot also gets its own sting */
  headshot() {
    if (this.sample("head", { gain: 0.8, rate: 0.98 + Math.random() * 0.05 })) return;
    this.hitMarker(true);
  }
  /** seating a fresh magazine */
  reloadSound() {
    if (this.sample("reload", { gain: 0.8 })) return;
    this.clank();
  }
  /** trigger pulled on an empty chamber */
  empty() {
    if (this.sample("empty", { gain: 0.75, rate: 0.98 + Math.random() * 0.05 })) return;
    this.click();
  }
  coin() {
    this.tone(1568, 1568, 0.08, "square", 0.12, 0.2);
    this.tone(2093, 2093, 0.22, "square", 0.12, 0.28);
  }
  /** grenade blast */
  boom() {
    this.noise(0.9, "lowpass", 1800, 60, 0.9, 0, 0, 0.4);
    this.tone(120, 30, 0.7, "sawtooth", 0.6, 0, 0, 0.3);
    this.tone(70, 24, 1.1, "sine", 0.5, 0.02);
  }
  /** armor plate soaks a bullet */
  clank() {
    this.tone(2200, 900, 0.12, "square", 0.22);
    this.noise(0.06, "highpass", 3200, 1800, 0.18);
  }
  /** armor pickup */
  armor() {
    this.tone(520, 1040, 0.16, "triangle", 0.25);
    this.tone(780, 1560, 0.22, "sine", 0.16, 0.06);
  }
  hurt() {
    this.tone(120, 50, 0.22, "sawtooth", 0.5);
    this.noise(0.15, "lowpass", 900, 200, 0.5);
  }
  die() {
    this.tone(400, 40, 1.1, "sawtooth", 0.4, 0, 0, 0.5);
    this.noise(0.8, "lowpass", 1500, 80, 0.5, 0, 0, 0.5);
  }
  respawn() {
    this.tone(300, 900, 0.35, "sine", 0.3, 0, 0, 0.3);
    this.tone(600, 1800, 0.35, "triangle", 0.15, 0.05);
  }
  jump() {
    this.tone(260, 520, 0.14, "triangle", 0.18);
  }
  land() {
    this.noise(0.1, "lowpass", 700, 150, 0.25);
  }
  step(run: boolean) {
    const now = performance.now();
    if (now - this.lastStep < 60) return;
    this.lastStep = now;
    this.noise(0.06, "lowpass", run ? 1100 : 800, 250, run ? 0.16 : 0.1, 0, (Math.random() - 0.5) * 0.3);
  }
  botStep(dist: number, pan: number) {
    if (dist > 30) return;
    this.noise(0.05, "lowpass", 800, 250, 0.08 * (1 - dist / 30), 0, pan);
  }
  click() {
    this.tone(880, 660, 0.06, "square", 0.1);
  }
  back() {
    this.tone(500, 330, 0.08, "square", 0.1);
  }
  buy() {
    this.tone(523, 523, 0.1, "triangle", 0.3);
    this.tone(659, 659, 0.1, "triangle", 0.3, 0.08);
    this.tone(784, 784, 0.1, "triangle", 0.3, 0.16);
    this.tone(1046, 1046, 0.3, "triangle", 0.3, 0.24, 0, 0.3);
  }
  error() {
    this.tone(200, 150, 0.2, "sawtooth", 0.2);
  }
  beep(final = false) {
    this.tone(final ? 1100 : 700, final ? 1100 : 700, final ? 0.5 : 0.15, "square", 0.2);
  }
  tick() {
    this.tone(1000, 1000, 0.05, "square", 0.1);
  }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.25, "triangle", 0.3, i * 0.12, 0, 0.3));
    this.tone(1318, 1318, 0.7, "triangle", 0.3, 0.5, 0, 0.5);
  }
  lose() {
    [392, 330, 262].forEach((f, i) => this.tone(f, f * 0.98, 0.35, "triangle", 0.3, i * 0.2, 0, 0.3));
  }

  /* ---------- ambience ---------- */
  /* ---------------------------------------------------------------- */
  /* vehicle engine: one sustained note whose pitch and level follow    */
  /* the throttle, so a car finally sounds like a car                    */
  /* ---------------------------------------------------------------- */
  private eng: { osc: OscillatorNode; osc2: OscillatorNode; sub: OscillatorNode; filt: BiquadFilterNode; gain: GainNode; base: number; kind: string } | null = null;

  engine(kind: string) {
    if (this.eng) {
      if (this.eng.kind === kind) return;
      this.engineStop();
    }
    this.init();
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const base = kind === "bike" ? 62 : kind === "boat" ? 46 : kind === "tank" ? 36 : kind === "heli" ? 104 : 52;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.connect(this.master);
    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.value = kind === "heli" ? 1200 : kind === "bike" ? 700 : 520;
    filt.Q.value = 5;
    filt.connect(gain);
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = base;
    const osc2 = ctx.createOscillator();
    osc2.type = "square";
    osc2.frequency.value = base * 1.505;
    const sub = ctx.createOscillator();
    sub.type = "triangle";
    sub.frequency.value = base * 0.5;
    const g2 = ctx.createGain();
    g2.gain.value = 0.45;
    const g3 = ctx.createGain();
    g3.gain.value = 0.8;
    osc.connect(filt);
    osc2.connect(g2);
    g2.connect(filt);
    sub.connect(g3);
    g3.connect(gain);
    osc.start();
    osc2.start();
    sub.start();
    gain.gain.setTargetAtTime(0.075, ctx.currentTime, 0.12);
    this.eng = { osc, osc2, sub, filt, gain, base, kind };
  }

  /** speed: 0..1 of the top speed, throttle: -1..1 */
  engineLevel(kind: string, speed: number, throttle = 0) {
    this.engine(kind);
    const e = this.eng;
    const ctx = this.ctx;
    if (!e || !ctx) return;
    const t = ctx.currentTime;
    const f = e.base * (0.72 + speed * 0.95 + Math.max(0, throttle) * 0.12);
    e.osc.frequency.setTargetAtTime(f, t, 0.06);
    e.osc2.frequency.setTargetAtTime(f * 1.505, t, 0.06);
    e.sub.frequency.setTargetAtTime(f * 0.5, t, 0.08);
    e.filt.frequency.setTargetAtTime((e.kind === "heli" ? 1200 : 480) + speed * 900, t, 0.1);
    e.gain.gain.setTargetAtTime(0.055 + speed * 0.075, t, 0.12);
  }

  engineStop() {
    const e = this.eng;
    this.eng = null;
    if (!e || !this.ctx) return;
    const t = this.ctx.currentTime;
    e.gain.gain.setTargetAtTime(0.0001, t, 0.1);
    for (const o of [e.osc, e.osc2, e.sub]) {
      try {
        o.stop(t + 0.45);
      } catch {
        /* already stopped */
      }
    }
  }

  stopAmbient() {
    this.ambientNodes.forEach((n) => {
      try {
        (n as OscillatorNode).stop?.();
      } catch {
        /* ignore */
      }
      try {
        n.disconnect();
      } catch {
        /* ignore */
      }
    });
    this.ambientNodes = [];
    this.ambientGain = null;
  }

  startAmbient(kind: AmbientKind) {
    this.stopAmbient();
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noiseBuf || !this.ambientEnabled || kind === "none") return;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 2);
    g.connect(this.master);
    this.ambientGain = g;
    this.ambientNodes.push(g);

    const addNoise = (type: BiquadFilterType, f: number, q: number, vol: number, lfoRate: number, lfoDepth: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf!;
      src.loop = true;
      const fl = ctx.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const vg = ctx.createGain();
      vg.gain.value = vol;
      src.connect(fl);
      fl.connect(vg);
      vg.connect(g);
      if (lfoRate > 0) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = lfoRate;
        const lg = ctx.createGain();
        lg.gain.value = lfoDepth;
        lfo.connect(lg);
        lg.connect(fl.frequency);
        lfo.start();
        this.ambientNodes.push(lfo, lg);
      }
      src.start();
      this.ambientNodes.push(src, fl, vg);
    };
    const addOsc = (type: OscillatorType, f: number, vol: number, lfoRate = 0, lfoDepth = 0) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 400;
      const vg = ctx.createGain();
      vg.gain.value = vol;
      o.connect(lp);
      lp.connect(vg);
      vg.connect(g);
      if (lfoRate > 0) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = lfoRate;
        const lg = ctx.createGain();
        lg.gain.value = lfoDepth;
        lfo.connect(lg);
        lg.connect(vg.gain);
        lfo.start();
        this.ambientNodes.push(lfo, lg);
      }
      o.start();
      this.ambientNodes.push(o, lp, vg);
    };

    if (kind === "wind" || kind === "desert") {
      addNoise("bandpass", kind === "wind" ? 500 : 380, 0.8, 0.9, 0.12, 220);
      addNoise("highpass", 3000, 0.5, 0.05, 0.3, 500);
    } else if (kind === "city") {
      addNoise("lowpass", 300, 0.5, 0.7, 0.07, 80);
      addOsc("sawtooth", 55, 0.05, 0.2, 0.02);
    } else if (kind === "industrial") {
      addOsc("sawtooth", 50, 0.1, 0.13, 0.03);
      addOsc("sawtooth", 50.6, 0.08);
      addNoise("lowpass", 200, 0.7, 0.5, 0.05, 40);
    } else if (kind === "cyber") {
      addOsc("sine", 55, 0.18, 0.2, 0.06);
      addOsc("sine", 82.4, 0.1, 0.13, 0.04);
      addOsc("triangle", 110, 0.06, 0.31, 0.03);
      addNoise("bandpass", 4000, 6, 0.03, 0.2, 800);
    }
  }
}

export const sfx = new Sfx();
