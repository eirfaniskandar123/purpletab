/** Voice cleanup's way in and out of files: the sound as one long row of numbers, and back into a recording or a video. */
import { AudioSample, Quality } from "mediabunny";
import { placer, RATE } from "@/lib/ai/voice";
import { convert, ensureAudioEncoder, type Job, MediaCancelled, MediaError, type MediaInfo } from "./engine";

const LOW = "Your device ran out of memory. Close some tabs, or cut the recording into parts first.";

/** Reads a file's sound with one channel, 48,000 numbers a second. `length` is where it really ends. */
export async function readVoice(file: Blob, info: MediaInfo, job: Job): Promise<{ sound: AudioBuffer; length: number }> {
  if (!info.audio) throw new MediaError("This video has no sound.");
  let sound: AudioBuffer;
  try {
    sound = new AudioBuffer({ length: Math.ceil((info.duration + 0.5) * RATE), sampleRate: RATE, numberOfChannels: 1 });
  } catch {
    throw new MediaError(LOW);
  }
  const to = sound.getChannelData(0);
  const place = placer();
  let length = 0;
  const process = (s: AudioSample) => {
    const at = place(s.timestamp, s.numberOfFrames);
    const n = Math.min(s.numberOfFrames, to.length - at);
    if (n > 0) {
      s.copyTo(to.subarray(at, at + n), { planeIndex: 0, format: "f32-planar", frameCount: n });
      length = Math.max(length, at + n);
    }
    // Only the numbers are wanted. One silent sample keeps the converter content.
    return new AudioSample({ data: new Float32Array(1), format: "f32-planar", numberOfChannels: 1, sampleRate: RATE, timestamp: s.timestamp });
  };
  await convert(file, "wav", { video: { discard: true }, audio: { codec: "pcm-s16", numberOfChannels: 1, sampleRate: RATE, forceTranscode: true, process } }, job, "audio");
  if (!length) throw new MediaError("There's no sound in this file.");
  return { sound, length };
}

/** Whether the picture can go into the new file untouched. If not, only the sound is offered: a video that quietly loses quality isn't "as it is". */
export async function pictureCopies(file: Blob, info: MediaInfo): Promise<boolean> {
  if (!info.video) return false;
  const { ALL_FORMATS, BlobSource, Conversion, Input, MkvOutputFormat, Mp4OutputFormat, NullTarget, Output, WebMOutputFormat } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const format = info.ext === "webm" ? new WebMOutputFormat() : info.ext === "mkv" ? new MkvOutputFormat() : new Mp4OutputFormat();
    const c = await Conversion.init({ input, output: new Output({ format, target: new NullTarget() }), tracks: "primary", showWarnings: false, copy: { mode: "forced" }, audio: { discard: true } });
    const ok = !c.discardedTracks.some((t) => t.track.type === "video");
    await c.cancel();
    return ok;
  } catch {
    return false;
  } finally {
    input.dispose();
  }
}

/** Saves the file with new sound. `soundAt` gives the cleaned numbers from one place on. A video keeps its picture, bit for bit. */
export async function saveVoice(file: Blob, ext: string, soundAt: (from: number, count: number) => Float32Array, job: Job): Promise<Blob> {
  const video = ["mp4", "webm", "mkv"].includes(ext);
  const quality = new Quality({ bitrate: 128_000 });
  const shape = { numberOfChannels: 1, sampleRate: RATE, quality };
  const codec = ext === "wav" ? ("pcm-s16" as const) : ext === "mp3" ? ("mp3" as const) : ext === "webm" ? ("opus" as const) : ("aac" as const);
  if (codec === "mp3" || codec === "aac") await ensureAudioEncoder(codec, shape);
  const place = placer();
  const process = (s: AudioSample) => {
    const n = s.numberOfFrames;
    return new AudioSample({ data: soundAt(place(s.timestamp, n), n) as Float32Array<ArrayBuffer>, format: "f32-planar", numberOfChannels: 1, sampleRate: RATE, timestamp: s.timestamp });
  };
  if (job.signal?.aborted) throw new MediaCancelled();
  return convert(file, ext, { ...(!video && { video: { discard: true } }), audio: { codec, ...(codec !== "pcm-s16" && { quality }), numberOfChannels: 1, sampleRate: RATE, forceTranscode: true, process } }, job, video ? "either" : "audio");
}
