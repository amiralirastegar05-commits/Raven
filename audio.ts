/* Procedural sound engine (WebAudio) — no external assets required. */

type AmbientKind = "wind" | "city" | "industrial" | "cyber" | "desert" | "none";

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
    } catch {
      this.ctx = null;
    }
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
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

  /* ---------- game sounds ---------- */
  /** a rifle shot: crack, body, sub thump and a long tail in the space around you */
  shot(dist = 0, pan = 0, own = false, heavy = 0) {
    if (!this.ctx) return;
    const v = own ? 1 : Math.max(0.04, 1 - dist / 90) * 0.8;
    const p = pan;
    // 1. the crack that hurts the ears up close
    this.noise(0.045, "highpass", 7200, 3200, 0.55 * v, 0, p, 0.15, 0.8);
    // 2. the body of the report
    this.noise(0.16 + heavy * 0.1, "lowpass", 4200, 280, 0.95 * v, 0, p, 0.3, 0.9);
    // 3. chest thump
    this.tone(150 + heavy * 20, 38, 0.3 + heavy * 0.15, "sine", 0.85 * v, 0, p, 0.15);
    // 4. mechanical action (bolt / slide) — only for your own rifle
    if (own) {
      this.noise(0.035, "bandpass", 2600, 2200, 0.22, 0.16 + heavy * 0.06, p, 0, 6);
      this.noise(0.045, "bandpass", 1500, 1100, 0.26, 0.3 + heavy * 0.08, p, 0, 5);
      this.noise(0.03, "highpass", 4200, 3600, 0.12, 0.5 + heavy * 0.08, p, 0, 1);
    }
    // 5. the room answers back
    this.noise(0.85, "lowpass", 1400, 90, 0.22 * v, 0.05, p, 1.4, 0.7);
  }
  /** little supersonic snap when a round passes near your head */
  whiz(pan = 0) {
    this.noise(0.09, "bandpass", 3200, 900, 0.3, 0, pan, 0.2, 2.2);
    this.tone(1800, 500, 0.07, "sine", 0.07, 0, pan);
  }
  scopeIn() {
    this.noise(0.2, "bandpass", 700, 2900, 0.16, 0, 0, 0.15, 2.2);
    this.tone(700, 950, 0.05, "sine", 0.06);
  }
  scopeOut() {
    this.noise(0.16, "bandpass", 2600, 600, 0.13, 0, 0, 0.1, 2.2);
  }
  /** magazine work: out, in, bolt */
  reload(kind: "out" | "in" | "bolt" = "in") {
    if (kind === "out") {
      this.noise(0.05, "bandpass", 2200, 1500, 0.3, 0, 0, 0, 5);
      this.tone(320, 190, 0.08, "sine", 0.16);
      this.noise(0.09, "lowpass", 900, 300, 0.18, 0.03, 0, 0.2, 1);
    } else if (kind === "in") {
      this.noise(0.035, "bandpass", 1800, 1200, 0.34, 0, 0, 0, 5);
      this.noise(0.12, "lowpass", 700, 200, 0.3, 0.02, 0, 0.25, 1);
      this.tone(180, 90, 0.14, "sine", 0.24, 0.01);
    } else {
      this.noise(0.04, "bandpass", 2800, 2000, 0.26, 0, 0, 0, 7);
      this.noise(0.05, "bandpass", 1600, 1200, 0.22, 0.08, 0, 0, 6);
    }
  }
  hitMarker(head = false) {
    this.noise(0.03, "bandpass", head ? 3600 : 2400, head ? 2600 : 1700, 0.3, 0, 0, 0.1, 3);
    this.tone(head ? 2100 : 1400, head ? 1900 : 1250, 0.07, "sine", 0.14);
    if (head) this.tone(2900, 2600, 0.1, "sine", 0.08, 0.04);
  }
  kill() {
    this.tone(880, 860, 0.14, "sine", 0.26, 0, 0, 0.4);
    this.tone(1320, 1310, 0.2, "sine", 0.22, 0.07, 0, 0.4);
    this.noise(0.25, "lowpass", 1200, 200, 0.16, 0, 0, 0.5, 1);
  }
  coin() {
    this.tone(1568, 1560, 0.09, "sine", 0.14, 0.02, 0, 0.3);
    this.tone(2093, 2080, 0.22, "sine", 0.11, 0.09, 0, 0.4);
  }
  /** grenade blast: sub drop, wall of noise, debris rain */
  boom() {
    if (!this.ctx) return;
    this.tone(95, 22, 1.3, "sine", 0.9, 0, 0, 0.2);
    this.tone(160, 45, 0.5, "triangle", 0.4, 0, 0, 0.1);
    this.noise(1.0, "lowpass", 3000, 55, 0.95, 0, 0, 0.5, 0.8);
    this.noise(0.3, "highpass", 3000, 900, 0.35, 0, 0, 0.6, 0.9);
    for (let i = 0; i < 7; i++) {
      const d = 0.12 + Math.random() * 0.65;
      this.noise(0.05, "bandpass", 1800 + Math.random() * 2200, 900, 0.12 + Math.random() * 0.12, d, (Math.random() - 0.5) * 0.9, 0.5, 3);
    }
  }
  /** armor plate soaks a bullet */
  clank() {
    this.noise(0.05, "bandpass", 2600, 1500, 0.24, 0, 0, 0.2, 6);
    this.tone(1400, 700, 0.1, "sine", 0.1);
  }
  /** armor pickup */
  armor() {
    this.noise(0.08, "bandpass", 900, 400, 0.2, 0, 0, 0.1, 2);
    this.tone(420, 700, 0.18, "sine", 0.18, 0.02, 0, 0.3);
  }
  hurt() {
    this.noise(0.25, "lowpass", 1100, 160, 0.5, 0, 0, 0.2, 0.9);
    this.tone(110, 55, 0.28, "sine", 0.4);
    this.tone(70, 40, 0.4, "triangle", 0.22, 0.02);
  }
  die() {
    this.tone(220, 38, 1.2, "sine", 0.34, 0, 0, 0.6);
    this.noise(0.9, "lowpass", 1600, 70, 0.4, 0, 0, 0.7, 0.7);
  }
  respawn() {
    this.tone(220, 620, 0.3, "sine", 0.22, 0, 0, 0.3);
    this.noise(0.2, "bandpass", 600, 2000, 0.1, 0, 0, 0.2, 1.5);
  }
  jump() {
    this.noise(0.09, "lowpass", 900, 300, 0.16, 0, 0, 0, 1);
    this.tone(180, 260, 0.1, "sine", 0.09);
  }
  land(heavy = false) {
    this.noise(heavy ? 0.18 : 0.1, "lowpass", heavy ? 900 : 700, 120, heavy ? 0.4 : 0.22, 0, 0, 0.1, 1);
    if (heavy) this.tone(90, 50, 0.2, "sine", 0.3);
  }
  step(run: boolean) {
    const now = performance.now();
    if (now - this.lastStep < 55) return;
    this.lastStep = now;
    const pan = (Math.random() - 0.5) * 0.3;
    this.noise(0.055, "lowpass", run ? 1300 : 900, 220, run ? 0.15 : 0.1, 0, pan, 0.08, 1.1);
    this.tone(70 + Math.random() * 25, 55, 0.06, "sine", run ? 0.1 : 0.06, 0, pan);
  }
  botStep(dist: number, pan: number) {
    if (dist > 34) return;
    this.noise(0.05, "lowpass", 700, 200, 0.07 * (1 - dist / 34), 0, pan, 0.06, 1);
  }
  /** parachute snaps open */
  chute() {
    this.noise(0.5, "lowpass", 1600, 200, 0.45, 0, 0, 0.4, 0.7);
    this.noise(0.14, "highpass", 2400, 1200, 0.2, 0.02, 0, 0.3, 1);
  }
  /** the plane door / engine bed while you ride */
  planeBed() {
    if (!this.ctx || !this.noiseBuf) return;
    this.stopAmbient();
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.6);
    g.connect(this.master!);
    this.ambientGain = g;
    this.ambientNodes.push(g);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    lp.Q.value = 0.7;
    src.connect(lp);
    lp.connect(g);
    src.start();
    const hum = ctx.createOscillator();
    hum.type = "sawtooth";
    hum.frequency.value = 62;
    const hg = ctx.createGain();
    hg.gain.value = 0.06;
    hum.connect(hg);
    hg.connect(lp);
    hum.start();
    this.ambientNodes.push(src, lp, hum, hg);
  }
  click() {
    this.tone(760, 620, 0.05, "sine", 0.09);
    this.noise(0.02, "highpass", 3200, 2400, 0.05, 0, 0, 0, 1);
  }
  back() {
    this.tone(420, 300, 0.07, "sine", 0.09);
  }
  buy() {
    this.tone(523, 523, 0.12, "sine", 0.24);
    this.tone(659, 659, 0.12, "sine", 0.24, 0.08);
    this.tone(784, 784, 0.12, "sine", 0.24, 0.16);
    this.tone(1046, 1046, 0.32, "sine", 0.22, 0.24, 0, 0.4);
  }
  error() {
    this.tone(180, 120, 0.18, "sawtooth", 0.12);
    this.noise(0.1, "lowpass", 500, 120, 0.1);
  }
  beep(final = false) {
    this.tone(final ? 1100 : 760, final ? 1080 : 740, final ? 0.45 : 0.13, "sine", 0.16, 0, 0, 0.2);
  }
  tick() {
    this.tone(980, 940, 0.05, "sine", 0.09);
  }
  /** bomb plant / countdown / explosion */
  bombPlant() {
    this.noise(0.08, "bandpass", 1400, 900, 0.22, 0, 0, 0.2, 4);
    this.tone(200, 140, 0.12, "sine", 0.14, 0.04);
  }
  bombBeep(urgency = 0) {
    this.tone(1200 + urgency * 500, 1150 + urgency * 450, 0.08, "sine", 0.16, 0, 0, 0.35);
  }
  targetHit(score = 1) {
    this.noise(0.04, "bandpass", 2600, 1800, 0.3, 0, 0, 0.1, 4);
    this.tone(900 + score * 260, 860 + score * 240, 0.09, "sine", 0.14, 0.02, 0, 0.3);
  }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.3, "sine", 0.26, i * 0.12, 0, 0.4));
    this.tone(1318, 1318, 0.7, "sine", 0.24, 0.5, 0, 0.6);
  }
  lose() {
    [392, 330, 262].forEach((f, i) => this.tone(f, f * 0.99, 0.38, "sine", 0.24, i * 0.2, 0, 0.4));
  }

  /* ---------- ambience ---------- */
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
