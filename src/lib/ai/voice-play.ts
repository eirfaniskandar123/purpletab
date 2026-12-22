import { RATE } from "./voice";

/** Plays the recording before and after at the same time, and turns one up and the other down. So a switch lands on the same word. */
export class VoicePlayer {
  private ctx: AudioContext | null = null;
  private gains: GainNode[] = [];
  private nodes: AudioBufferSourceNode[] = [];
  private startedAt = 0;
  private from = 0;
  private wet = 1;
  private turn = 0;
  readonly seconds: number;

  constructor(
    private before: AudioBuffer,
    private after: AudioBuffer,
    length: number,
    private onEnd: () => void,
  ) {
    this.seconds = length / RATE;
  }

  get playing() {
    return this.nodes.length > 0;
  }
  get at() {
    if (!this.playing || !this.ctx) return this.from;
    return Math.min(this.seconds, Math.max(this.from, this.from + this.ctx.currentTime - this.startedAt));
  }

  /** `wet` is how much of the cleaned sound is heard, 0 to 1. */
  mix(wet: number) {
    this.wet = wet;
    if (!this.ctx) return;
    // A short glide, or there would be a click.
    this.gains[0].gain.setTargetAtTime(1 - wet, this.ctx.currentTime, 0.012);
    this.gains[1].gain.setTargetAtTime(wet, this.ctx.currentTime, 0.012);
  }

  async play(from = this.at) {
    const me = ++this.turn;
    this.halt();
    this.from = from >= this.seconds - 0.05 ? 0 : Math.max(0, from);
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.gains = [1 - this.wet, this.wet].map((v) => {
        const g = this.ctx!.createGain();
        g.gain.value = v;
        g.connect(this.ctx!.destination);
        return g;
      });
    }
    await this.ctx.resume();
    if (me !== this.turn || !this.ctx) return;
    this.startedAt = this.ctx.currentTime + 0.02;
    this.nodes = [this.before, this.after].map((buffer, i) => {
      const n = this.ctx!.createBufferSource();
      n.buffer = buffer;
      n.connect(this.gains[i]);
      n.start(this.startedAt, this.from, this.seconds - this.from);
      return n;
    });
    this.nodes[0].onended = () => {
      if (me !== this.turn) return;
      this.halt();
      this.from = 0;
      this.onEnd();
    };
  }

  private halt() {
    for (const n of this.nodes) {
      n.onended = null;
      n.stop();
      n.disconnect();
    }
    this.nodes = [];
  }

  pause() {
    this.from = this.at;
    this.turn++;
    this.halt();
  }

  seek(to: number) {
    const s = Math.max(0, Math.min(this.seconds, to));
    if (this.playing) void this.play(s).catch(() => this.onEnd());
    else this.from = s;
  }

  close() {
    this.turn++;
    this.halt();
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
