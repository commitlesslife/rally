/**
 * Rally sound engine. Everything is synthesised with the Web Audio API at
 * runtime: no audio files, no licensing questions, tiny bundle.
 *
 * - UI sounds: short tape-deck flavoured blips.
 * - Music: an original, generative lo-fi loop (Rhodes-ish pads, soft drums,
 *   vinyl crackle) at 76 BPM. Opt-in only.
 */

export type UiSound = "click" | "key" | "pop" | "rec" | "rewind" | "skip" | "chime" | "error" | "tick";

const BPM = 76;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
// Fmaj9 → Em7 → Dm9 → Cmaj7 (MIDI notes)
const CHORDS: number[][] = [
  [53, 57, 60, 64, 67],
  [52, 55, 59, 62, 66],
  [50, 53, 57, 60, 64],
  [48, 52, 55, 59, 62],
];
const BASS = [41, 40, 38, 36];
// A sparse melody per bar (beat offset, midi) — repeats with light variation.
const MELODY: Array<Array<[number, number]>> = [
  [[0.5, 72], [1.5, 74], [2.5, 76]],
  [[1, 71], [2.5, 74]],
  [[0.5, 69], [1.5, 72], [3, 74]],
  [[1, 71], [2, 67]],
];

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private crackle: AudioBufferSourceNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextBarTime = 0;
  private barIndex = 0;
  musicPlaying = false;

  /** Must be called from a user gesture the first time (autoplay policy). */
  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0;
      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 2600; // warm, slightly muffled "tape" tone
      this.musicBus.connect(lowpass).connect(this.master);
      const len = this.ctx.sampleRate * 2;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  // ---------- primitives ----------

  private tone(
    freq: number,
    start: number,
    dur: number,
    opts: { type?: OscillatorType; gain?: number; to?: number; dest?: AudioNode; attack?: number } = {},
  ) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(freq, start);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, start + dur);
    const peak = opts.gain ?? 0.1;
    const attack = opts.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(opts.dest ?? this.master!);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private noiseBurst(
    start: number,
    dur: number,
    opts: { type?: BiquadFilterType; freq?: number; to?: number; gain?: number; q?: number; dest?: AudioNode } = {},
  ) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type ?? "bandpass";
    filter.frequency.setValueAtTime(opts.freq ?? 2000, start);
    if (opts.to) filter.frequency.exponentialRampToValueAtTime(opts.to, start + dur);
    filter.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.gain ?? 0.1, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter).connect(g).connect(opts.dest ?? this.master!);
    src.start(start, Math.random());
    src.stop(start + dur + 0.05);
  }

  // ---------- UI sounds ----------

  play(name: UiSound) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    switch (name) {
      case "click":
        this.tone(1400, t, 0.04, { type: "square", gain: 0.03 });
        break;
      case "tick":
        this.tone(2200, t, 0.025, { type: "square", gain: 0.02 });
        break;
      case "key": // chunky tape-deck key
        this.noiseBurst(t, 0.06, { type: "lowpass", freq: 900, gain: 0.25 });
        this.tone(140, t, 0.08, { gain: 0.15, to: 70 });
        break;
      case "pop":
        this.tone(420, t, 0.12, { gain: 0.12, to: 980 });
        break;
      case "rec":
        this.tone(988, t, 0.09, { type: "triangle", gain: 0.08 });
        this.tone(1318, t + 0.1, 0.12, { type: "triangle", gain: 0.08 });
        break;
      case "rewind":
        this.noiseBurst(t, 0.45, { type: "bandpass", freq: 600, to: 4200, gain: 0.12, q: 4 });
        this.tone(300, t, 0.45, { type: "sawtooth", gain: 0.015, to: 1400 });
        break;
      case "skip":
        this.tone(700, t, 0.16, { type: "triangle", gain: 0.08, to: 280 });
        break;
      case "chime":
        [72, 76, 79, 84].forEach((m, i) =>
          this.tone(midiToHz(m), t + i * 0.07, 0.5, { type: "triangle", gain: 0.07 }),
        );
        break;
      case "error":
        this.tone(220, t, 0.18, { type: "square", gain: 0.04, to: 160 });
        break;
    }
  }

  // ---------- music ----------

  startMusic() {
    const ctx = this.ensure();
    if (!ctx || this.musicPlaying) return;
    this.musicPlaying = true;
    this.nextBarTime = ctx.currentTime + 0.1;
    this.barIndex = 0;
    this.musicBus!.gain.cancelScheduledValues(ctx.currentTime);
    this.musicBus!.gain.setValueAtTime(this.musicBus!.gain.value, ctx.currentTime);
    this.musicBus!.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 2.5);
    this.startCrackle();
    this.timer = setInterval(() => this.schedule(), 100);
    this.schedule();
  }

  stopMusic() {
    const ctx = this.ctx;
    if (!ctx || !this.musicPlaying) return;
    this.musicPlaying = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.musicBus!.gain.cancelScheduledValues(ctx.currentTime);
    this.musicBus!.gain.setValueAtTime(this.musicBus!.gain.value, ctx.currentTime);
    this.musicBus!.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
    const crackle = this.crackle;
    this.crackle = null;
    setTimeout(() => crackle?.stop(), 900);
  }

  private startCrackle() {
    const ctx = this.ctx!;
    // Sparse random impulses = vinyl dust.
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() < 0.0009 ? (Math.random() * 2 - 1) * 0.6 : 0;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1500;
    const g = ctx.createGain();
    g.gain.value = 0.25;
    src.connect(hp).connect(g).connect(this.musicBus!);
    src.start();
    this.crackle = src;
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.musicPlaying) return;
    while (this.nextBarTime < ctx.currentTime + 0.6) {
      this.scheduleBar(this.nextBarTime, this.barIndex);
      this.nextBarTime += BAR;
      this.barIndex += 1;
    }
  }

  private scheduleBar(t: number, bar: number) {
    const bus = this.musicBus!;
    const chord = CHORDS[bar % 4]!;
    // Pad: soft triangles with slow attack, slightly detuned.
    chord.forEach((m, i) => {
      this.tone(midiToHz(m) * (1 + (i % 2 ? 0.003 : -0.003)), t, BAR * 0.98, {
        type: "triangle",
        gain: 0.035,
        attack: 0.35,
        dest: bus,
      });
    });
    // Bass on 1 and the "and" of 3.
    const bass = midiToHz(BASS[bar % 4]!);
    this.tone(bass, t, BEAT * 1.8, { gain: 0.12, attack: 0.02, dest: bus });
    this.tone(bass, t + BEAT * 2.5, BEAT * 1.2, { gain: 0.09, attack: 0.02, dest: bus });
    // Melody every other cycle, so it breathes.
    if (Math.floor(bar / 4) % 2 === 1) {
      for (const [beat, m] of MELODY[bar % 4]!) {
        this.tone(midiToHz(m), t + beat * BEAT, BEAT * 0.9, { type: "sine", gain: 0.045, attack: 0.02, dest: bus });
      }
    }
    // Drums: lazy, swung.
    for (let beat = 0; beat < 4; beat++) {
      const bt = t + beat * BEAT;
      if (beat === 0 || (beat === 2 && bar % 2 === 1)) {
        this.tone(130, bt, 0.28, { gain: 0.32, to: 45, dest: bus });
      }
      if (beat === 1 || beat === 3) {
        this.noiseBurst(bt, 0.18, { type: "bandpass", freq: 1800, gain: 0.09, q: 0.8, dest: bus });
      }
      // swung 8th hats
      this.noiseBurst(bt, 0.04, { type: "highpass", freq: 7000, gain: 0.035, dest: bus });
      this.noiseBurst(bt + BEAT * 0.62, 0.03, { type: "highpass", freq: 7500, gain: 0.022, dest: bus });
    }
  }
}

let engine: SoundEngine | null = null;
export function getSoundEngine(): SoundEngine {
  engine ??= new SoundEngine();
  return engine;
}
