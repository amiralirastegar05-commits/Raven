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
  /** a rifle shot: crack, body, sub thump and a long tail in the space around you */
  shot(dist = 0, pan = 0, own = false, heavy = 0) {
    if (!this.ctx) return;
    const d = Math.max(0, Number.isFinite(dist) ? dist : 0);
    const far = Math.min(1, d / 95);
    const v = own ? 1 : Math.max(0.05, Math.min(1, 1 - far)) * 0.8;
    const p = pan;
    // 1. muzzle crack — a real report loses its top end with distance
    this.noise(0.028 + heavy * 0.01, "highpass", 8200 - far * 2600, 3100 - far * 1500, 0.5 * v * (1 - far * 0.5), 0, p, 0.1, 0.7);
    this.noise(0.07, "bandpass", 2400, 900, 0.4 * v, 0.004, p, 0.18, 1.4);
    // 2. the body of the report, muffled by distance
    this.noise(0.15 + heavy * 0.09, "lowpass", 4600 - far * 3100, 240, 0.9 * v, 0.006, p, 0.3, 0.9);
    // 3. chest thump
    this.tone(142 + heavy * 24 - far * 40, 34, 0.33 + heavy * 0.14, "sine", 0.8 * v, 0, p, 0.16);
    this.tone(94, 29, 0.42, "triangle", 0.34 * v, 0.006, p, 0.1);
    // 4. mechanical action — only for your own rifle
    if (own) {
      this.metal(2300 - heavy * 300, 0.05, 0.17, 0.11 + heavy * 0.06, p, 9);
      this.metal(1450, 0.06, 0.14, 0.29 + heavy * 0.08, p, 7);
      this.metal(3100, 0.035, 0.09, 0.5, p, 11);
    }
    // 5. the space answers back
    this.noise(1.1, "lowpass", 1600 - far * 700, 80, (0.15 + far * 0.13) * v, 0.05, p, 1.5, 0.7);
  }
  /** little supersonic snap when a round passes near your head */
  whiz(pan = 0) {
    this.noise(0.11, "bandpass", 4200, 700, 0.26, 0, pan, 0.22, 2.6);
    this.tone(2200, 620, 0.08, "sine", 0.06, 0, pan);
    this.noise(0.05, "highpass", 6200, 3600, 0.1, 0.03, pan, 0.2, 0.8);
  }
  scopeIn() {
    this.noise(0.2, "bandpass", 620, 2600, 0.14, 0, 0, 0.15, 2.4);
    this.metal(1200, 0.03, 0.08, 0.02, 0.1, 10);
  }
  scopeOut() {
    this.noise(0.16, "bandpass", 2600, 560, 0.12, 0, 0, 0.1, 2.4);
    this.metal(900, 0.03, 0.06, 0, -0.1, 9);
  }
  /** magazine work: out, in, bolt */
  reload(kind: "out" | "in" | "bolt" = "in") {
    if (kind === "out") {
      this.metal(2050, 0.05, 0.2, 0, 0, 12);
      this.noise(0.1, "lowpass", 1100, 300, 0.16, 0.035, 0, 0.2, 1);
    } else if (kind === "in") {
      this.metal(1650, 0.045, 0.24, 0, 0, 13);
      this.noise(0.13, "lowpass", 800, 190, 0.28, 0.02, 0, 0.25, 1);
      this.tone(170, 85, 0.15, "sine", 0.2, 0.012);
    } else {
      this.metal(2750, 0.045, 0.19, 0, 0, 15);
      this.metal(1750, 0.05, 0.17, 0.085, 0, 12);
      this.noise(0.06, "bandpass", 1300, 900, 0.1, 0.11, 0, 0, 4);
    }
  }
  hitMarker(head = false) {
    const f = head ? 2600 : 1750;
    this.noise(0.045, "bandpass", f, f * 0.7, 0.26, 0, 0, 0.08, 4);
    this.tone(f * 0.62, f * 0.55, 0.09, "triangle", 0.1, 0.004);
    this.noise(0.03, "highpass", 5200, 3600, 0.13, 0, 0, 0.06, 1);
    if (head) this.metal(3300, 0.06, 0.11, 0.03, 0, 14);
  }
  kill() {
    this.noise(0.18, "lowpass", 1500, 240, 0.16, 0, 0, 0.4, 1);
    this.metal(1250, 0.07, 0.15, 0, 0, 10);
    this.tone(560, 545, 0.16, "triangle", 0.15, 0, 0, 0.4);
    this.tone(840, 830, 0.22, "sine", 0.11, 0.06, 0, 0.45);
  }
  coin() {
    this.metal(2350, 0.05, 0.13, 0, 0, 18);
    this.tone(1760, 1750, 0.1, "triangle", 0.09, 0.015, 0, 0.3);
    this.metal(3140, 0.06, 0.09, 0.07, 0, 20);
  }
  /** grenade blast: crack, sub drop, wall of noise, debris rain */
  boom() {
    if (!this.ctx) return;
    this.noise(0.06, "highpass", 5200, 1800, 0.5, 0, 0, 0.3, 0.7);
    this.tone(104, 21, 1.35, "sine", 0.9, 0, 0, 0.2);
    this.tone(168, 42, 0.5, "triangle", 0.38, 0, 0, 0.1);
    this.noise(1.1, "lowpass", 3400, 50, 0.95, 0, 0, 0.5, 0.8);
    this.noise(0.35, "bandpass", 1500, 400, 0.28, 0.02, 0, 0.5, 1.2);
    for (let i = 0; i < 9; i++) {
      const d = 0.14 + Math.random() * 0.7;
      this.noise(0.05, "bandpass", 1800 + Math.random() * 2200, 900, 0.1 + Math.random() * 0.12, d, (Math.random() - 0.5) * 0.9, 0.5, 3);
      if (i % 3 === 0) this.tone(420 + Math.random() * 300, 240, 0.06, "triangle", 0.05, d + 0.02, (Math.random() - 0.5) * 0.8, 0.4);
    }
  }
  /** armor plate soaks a bullet */
  clank() {
    this.metal(2600, 0.06, 0.2, 0, 0.1, 16);
    this.noise(0.04, "highpass", 5000, 3200, 0.1, 0, -0.1, 0.1, 1);
  }
  /** armor pickup */
  armor() {
    this.noise(0.09, "bandpass", 950, 420, 0.18, 0, 0, 0.1, 2);
    this.metal(880, 0.06, 0.12, 0.02, 0, 8);
    this.warm(430, 660, 0.2, 0.14, 0.02, 0, 0.3, 1600);
  }
  hurt() {
    this.noise(0.25, "lowpass", 1100, 160, 0.5, 0, 0, 0.2, 0.9);
    this.tone(110, 55, 0.28, "sine", 0.4);
    this.tone(70, 40, 0.4, "triangle", 0.22, 0.02);
    this.noise(0.07, "bandpass", 700, 380, 0.16, 0.02, 0.15, 0.1, 1.6);
  }
  die() {
    this.tone(220, 38, 1.2, "sine", 0.34, 0, 0, 0.6);
    this.noise(0.9, "lowpass", 1600, 70, 0.4, 0, 0, 0.7, 0.7);
    this.noise(0.5, "bandpass", 3000, 900, 0.14, 0.05, 0.2, 0.4, 1.2);
    this.tone(62, 44, 0.5, "sine", 0.2, 0.42, 0, 0.3);
  }
  respawn() {
    this.impact(0.02, 0.07, 1400, 320, 0.2);
    this.warm(220, 620, 0.32, 0.16, 0.02, 0, 0.3, 1400);
    this.noise(0.2, "bandpass", 600, 2000, 0.09, 0.02, 0, 0.2, 1.5);
  }
  jump() {
    this.noise(0.1, "lowpass", 950, 320, 0.16, 0, 0, 0, 1.1);
    this.tone(180, 250, 0.1, "sine", 0.08);
    this.noise(0.07, "bandpass", 2400, 1400, 0.06, 0.02, 0.1, 0.05, 1.4);
  }
  land(heavy = false) {
    this.impact(heavy ? 0.03 : 0.02, heavy ? 0.2 : 0.11, heavy ? 950 : 780, 130, heavy ? 0.38 : 0.2);
    if (heavy) {
      this.tone(90, 50, 0.22, "sine", 0.28);
      this.noise(0.14, "bandpass", 1900, 800, 0.1, 0.01, 0, 0.1, 1.5);
    }
  }
  step(run: boolean) {
    const now = performance.now();
    if (now - this.lastStep < 55) return;
    this.lastStep = now;
    const pan = (Math.random() - 0.5) * 0.3;
    // grit of gravel / pavement under the boot, then the small body thump
    this.noise(0.06, "bandpass", 2600 + Math.random() * 900, 1200, run ? 0.11 : 0.075, 0, pan, 0.08, 1.4);
    this.noise(0.055, "lowpass", run ? 1300 : 900, 220, run ? 0.14 : 0.095, 0, pan, 0.08, 1.1);
    this.tone(68 + Math.random() * 22, 52, 0.06, "sine", run ? 0.09 : 0.055, 0, pan);
  }
  botStep(dist: number, pan: number) {
    if (dist > 34) return;
    const k = 1 - dist / 34;
    this.noise(0.05, "lowpass", 700, 200, 0.07 * k, 0, pan, 0.06, 1);
    this.noise(0.04, "bandpass", 2200, 1300, 0.03 * k, 0, pan, 0.05, 1.5);
  }
  /** parachute snaps open */
  chute() {
    this.noise(0.5, "lowpass", 1600, 200, 0.42, 0, 0, 0.4, 0.7);
    this.noise(0.14, "highpass", 2400, 1200, 0.2, 0.02, 0, 0.3, 1);
    for (let i = 0; i < 5; i++) this.noise(0.1, "bandpass", 1200 + Math.random() * 1400, 700, 0.09, 0.05 + i * 0.07, (Math.random() - 0.5) * 0.8, 0.3, 1.6);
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
    // prop wash: a thin airy band over the engine so it reads as a real aircraft
    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuf;
    air.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1500;
    bp.Q.value = 0.6;
    const ag = ctx.createGain();
    ag.gain.value = 0.12;
    air.connect(bp);
    bp.connect(ag);
    ag.connect(g);
    air.start();
    this.ambientNodes.push(src, lp, hum, hg, air, bp, ag);
  }
  click() {
    this.impact(0.012, 0.03, 1600, 520, 0.15);
    this.metal(1750, 0.025, 0.05, 0, 0, 9);
  }
  back() {
    this.impact(0.012, 0.04, 1200, 400, 0.13);
    this.metal(1250, 0.025, 0.04, 0, 0, 8);
  }
  buy() {
    this.metal(2600, 0.05, 0.12, 0, 0, 16);
    [523, 659, 784].forEach((f, i) => this.warm(f, f, 0.16, 0.16, i * 0.08, 0, 0.32, 2000));
    this.warm(1046, 1040, 0.4, 0.15, 0.24, 0, 0.45, 2600);
  }
  error() {
    this.warm(180, 118, 0.2, 0.12, 0, 0, 0.1, 700);
    this.noise(0.1, "lowpass", 500, 120, 0.1);
  }
  beep(final = false) {
    this.impact(0.008, 0.02, 2000, 900, 0.07);
    this.warm(final ? 880 : 660, final ? 872 : 652, final ? 0.42 : 0.13, 0.17, 0.004, 0, 0.32, final ? 2600 : 2000);
  }
  tick() {
    this.metal(2600, 0.02, 0.11, 0, 0, 16);
    this.noise(0.012, "highpass", 7000, 5000, 0.07, 0, 0, 0, 1);
  }
  /** bomb plant / countdown / explosion */
  bombPlant() {
    this.metal(1400, 0.06, 0.2, 0, 0, 11);
    this.noise(0.1, "lowpass", 900, 260, 0.16, 0.03, 0, 0.2, 1);
  }
  bombBeep(urgency = 0) {
    this.warm(1140 + urgency * 460, 1120 + urgency * 430, 0.09, 0.14, 0, 0, 0.35, 2400);
    this.metal(2500, 0.02, 0.05, 0, 0, 12);
  }
  targetHit(score = 1) {
    this.metal(2200 + score * 300, 0.05, 0.16, 0, 0, 12);
    this.noise(0.04, "bandpass", 2600, 1800, 0.16, 0, 0, 0.1, 4);
    this.tone(700 + score * 200, 660 + score * 180, 0.1, "triangle", 0.1, 0.02, 0, 0.3);
  }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => {
      this.warm(f, f, 0.3, 0.14, i * 0.12, 0, 0.4, 2400);
      this.tone(f * 2, f * 2, 0.26, "sine", 0.05, i * 0.12, 0, 0.4);
    });
    this.warm(1318, 1310, 0.75, 0.12, 0.5, 0, 0.6, 3000);
    this.noise(0.6, "bandpass", 5000, 2200, 0.05, 0.48, 0, 0.5, 1);
  }
  lose() {
    [392, 330, 262].forEach((f, i) => {
      this.warm(f, f * 0.985, 0.4, 0.13, i * 0.2, 0, 0.4, 1500);
      this.noise(0.3, "lowpass", 900, 200, 0.06, i * 0.2, 0, 0.4, 1);
    });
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
