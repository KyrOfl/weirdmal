// One mono WAV, with quiet gaps between effects. Times are in milliseconds.
//                   start, length, gain, minimum interval
export const clips = {
  arrow:    [   0, 155, 0.20, 200],
  laser:    [ 175, 115, 0.15, 155],
  cannon:   [ 310, 220, 0.26, 310],
  beam:     [ 550, 230, 0.17, 240],
  freeze:   [ 800, 440, 0.21, 500],
  blast:    [1260, 410, 0.24, 360],
  upgrade:  [1690, 380, 0.32, 180],
  squid:    [2090, 570, 0.34, 550],
  giant:    [2680, 620, 0.39, 550],
  dragon:   [3320, 840, 0.29, 650],
  rush:     [4180, 290, 0.22, 380],
  shield:   [4490, 475, 0.28, 360],
  fire:     [4985, 660, 0.29, 550],
  build:    [5665, 145, 0.29,  85],
  block:    [5830, 230, 0.33, 150],
  consumer: [6080, 210, 0.24, 200],
  burst:    [6310, 245, 0.18, 320],
} as const;
export type Cue = keyof typeof clips;

const weapons = new Set<Cue>(["arrow", "laser", "cannon", "beam", "blast", "burst"]);
const entrances = new Set<Cue>(["squid", "giant", "dragon"]);

async function loadAudio(ctx: AudioContext, url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Audio unavailable");
  return ctx.decodeAudioData(await response.arrayBuffer());
}

export class SoundPlayer {
  private context?: AudioContext;
  private output?: GainNode;
  private buffer?: AudioBuffer;
  private loading = false;
  private volume = 0;
  private inMenu = false;
  private theme?: AudioBuffer;
  private loadingTheme = false;
  private music?: { source: AudioBufferSourceNode; gain: GainNode };
  private ready = new Map<Cue, number>();
  private active = new Set<AudioBufferSourceNode>();
  private quietUntil = 0;
  private nextShot = 0;

  // Only called from a user gesture, including on mobile Safari.
  unlock() {
    if (!this.volume || typeof AudioContext === "undefined") return;
    if (!this.context) {
      try {
        this.context = new AudioContext();
        this.output = this.context.createGain();
        this.output.gain.value = this.volume;
        this.output.connect(this.context.destination);
      } catch {
        return;
      }
    }
    const ctx = this.context;
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    this.syncMusic();
    if (this.buffer || this.loading) return;
    this.loading = true;
    void loadAudio(ctx, "/defense/effects.wav")
      .then((data) => { this.buffer = data; })
      .catch(() => { /* Keep gameplay available if audio fails to load. */ })
      .finally(() => { this.loading = false; });
  }

  setMenu(visible: boolean) {
    this.inMenu = visible;
    this.syncMusic();
  }

  private syncMusic() {
    const ctx = this.context;
    if (!ctx || !this.output) return;
    if (!this.inMenu || !this.volume) {
      if (this.music) {
        const { source, gain } = this.music;
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
        source.stop(ctx.currentTime + 0.35);
        this.music = undefined;
      }
      return;
    }
    if (this.music || this.loadingTheme) return;
    if (!this.theme) {
      this.loadingTheme = true;
      void loadAudio(ctx, "/defense/orbit.wav")
        .then((data) => {
          this.theme = data;
          this.loadingTheme = false;
          // A map may have been selected while the loop was decoding.
          this.syncMusic();
        })
        .catch(() => { this.loadingTheme = false; });
      return;
    }
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = this.theme;
    source.loop = true;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.26, ctx.currentTime, 0.45);
    source.connect(gain).connect(this.output);
    source.start();
    this.music = { source, gain };
  }

  setVolume(value: number) {
    this.volume = value;
    if (!value) this.stop();
    if (this.context && this.output) {
      this.output.gain.setTargetAtTime(value, this.context.currentTime, 0.012);
    }
    this.syncMusic();
  }

  play = (cue: Cue) => {
    const ctx = this.context;
    if (!this.volume || !this.buffer || !this.output || ctx?.state !== "running") return;
    // Audio time stays at real speed even when the simulation runs at 3×.
    const now = ctx.currentTime;
    const weapon = weapons.has(cue);
    const shot = weapon && cue !== "blast" && cue !== "burst";
    if (shot && now < this.nextShot) return;
    if (now < (this.ready.get(cue) ?? 0) || (weapon && this.active.size >= 4)) return;
    if (shot) this.nextShot = now + 0.085;
    const [offset, length, level, interval] = clips[cue];
    this.ready.set(cue, now + interval / 1000);
    if (entrances.has(cue) || cue === "upgrade") this.quietUntil = now + 0.6;
    const sound = ctx.createBufferSource();
    sound.buffer = this.buffer;
    if (weapon) sound.playbackRate.value = 0.95 + Math.random() * 0.1;
    const gain = ctx.createGain();
    const busy = weapon && (now < this.quietUntil || this.active.size >= 2);
    gain.gain.value = level * (busy ? 0.5 : 1);
    sound.connect(gain).connect(this.output);
    this.active.add(sound);
    sound.onended = () => this.active.delete(sound);
    sound.start(now, offset / 1000, length / 1000);
  };

  stop() {
    for (const source of this.active) source.stop();
    this.active.clear();
    this.ready.clear();
    this.quietUntil = 0;
    this.nextShot = 0;
  }

  dispose() {
    this.setMenu(false);
    this.stop();
    void this.context?.close();
    this.context = undefined;
    this.output = undefined;
  }
}
