/** Screen, camera and voice recording with the browser's own recorder. */

export type RecordMode = "screen" | "camera" | "voice";

/**
 * WebM comes first on purpose. Chrome can record MP4 too, but the picture breaks when a recorded
 * window changes size, and the first recording sometimes has no picture. Safari only records MP4.
 */
const VIDEO_KINDS = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
const VOICE_KINDS = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

export const pickKind = (video: boolean, works = (t: string) => MediaRecorder.isTypeSupported(t)) => (video ? VIDEO_KINDS : VOICE_KINDS).find(works);

const THING: Record<RecordMode, string> = { screen: "screen", camera: "camera", voice: "microphone" };

/** Turns the browser's error names into something a person can act on. */
export function explainAccess(name: string, thing: RecordMode): string {
  if (name === "NotAllowedError" || name === "SecurityError")
    return thing === "screen" ? "Nothing was shared, so the recording didn't start. Press Start again and pick what to record." : `Your browser blocked the ${THING[thing]}. Allow it with the icon next to the page's address, then try again.`;
  if (name === "NotFoundError" || name === "OverconstrainedError") return `No ${THING[thing]} was found. Plug one in or turn it on, then try again.`;
  if (name === "NotReadableError" || name === "AbortError") return `The ${THING[thing]} didn't start. Another app may be using it.`;
  return `This browser can't record your ${thing === "voice" ? "voice" : thing}. Try the newest Chrome, Edge or Firefox.`;
}

/** "screen-2026-12-12-1530" */
export function recordingName(mode: RecordMode, at: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${mode}-${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}`;
}

export class AccessError extends Error {}

const ask = async (thing: RecordMode, get: () => Promise<MediaStream>) => {
  try {
    return await get();
  } catch (e) {
    throw new AccessError(explainAccess(e instanceof DOMException ? e.name : "", thing));
  }
};

export interface Sources {
  stream: MediaStream;
  /** Reads how loud it is right now, from 0 to 1. Null without sound. */
  level: (() => number) | null;
  /** The shared screen or window, which the visitor can stop from the browser's own bar. */
  shared: MediaStreamTrack | null;
  stop: () => void;
}

/** Asks for the screen, camera or microphone and joins their sound into one track. Call it straight from a click. */
export async function openSources(o: { mode: RecordMode; mic: boolean; back: boolean }): Promise<Sources> {
  // Made before any waiting, while the browser still counts this as part of the click.
  const audio = new AudioContext();
  const opened: MediaStream[] = [];
  const stop = () => {
    for (const s of opened) for (const t of s.getTracks()) t.stop();
    if (audio.state !== "closed") void audio.close();
  };
  try {
    const voice = { echoCancellation: true, noiseSuppression: true };
    if (o.mode === "screen") {
      opened.push(await ask("screen", () => navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true, systemAudio: "include", surfaceSwitching: "include" } as DisplayMediaStreamOptions)));
      if (o.mic) opened.push(await ask("voice", () => navigator.mediaDevices.getUserMedia({ audio: voice })));
    } else if (o.mode === "camera") {
      opened.push(await ask("camera", () => navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: o.back ? "environment" : "user" } })));
      if (o.mic) opened.push(await ask("voice", () => navigator.mediaDevices.getUserMedia({ audio: voice })));
    } else opened.push(await ask("voice", () => navigator.mediaDevices.getUserMedia({ audio: voice })));

    const picture = opened.flatMap((s) => s.getVideoTracks());
    const sounds = opened.flatMap((s) => s.getAudioTracks());
    let level: Sources["level"] = null;
    const tracks: MediaStreamTrack[] = [...picture];
    if (sounds.length) {
      const meter = audio.createAnalyser();
      meter.fftSize = 1024;
      const out = audio.createMediaStreamDestination();
      for (const t of sounds) {
        const source = audio.createMediaStreamSource(new MediaStream([t]));
        source.connect(meter);
        source.connect(out);
      }
      // The recorder takes one sound track, so the computer's sound and your voice are mixed into one.
      tracks.push(sounds.length > 1 ? out.stream.getAudioTracks()[0] : sounds[0]);
      await audio.resume();
      const wave = new Float32Array(meter.fftSize);
      level = () => {
        meter.getFloatTimeDomainData(wave);
        let top = 0;
        for (const v of wave) top = Math.max(top, Math.abs(v));
        return Math.min(1, top * 1.6);
      };
    }
    return { stream: new MediaStream(tracks), level, shared: o.mode === "screen" ? picture[0] : null, stop };
  } catch (e) {
    stop();
    throw e;
  }
}
