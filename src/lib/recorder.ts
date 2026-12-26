import { wavFrom } from "../../shared/wav";

// Records 16 kHz mono WAV on every phone. The built-in recorder makes a different format in
// each browser, and not all of them play each other's.
const RATE = 16_000;
const WORKLET = `registerProcessor("tap", class extends AudioWorkletProcessor {
  process(inputs) { if (inputs[0][0]) this.port.postMessage(inputs[0][0].slice(0)); return true; }
});`;

export type Recorder = { stop: () => ArrayBuffer; cancel: () => void };

/** What iPhones need to hear before they'll use the microphone, and again before they play loudly. */
function audioMode(type: "play-and-record" | "playback") {
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = type;
}

/** Must be called from a tap. `onLevel` gets the loudness about 25 times a second. */
export async function record(onLevel: (level: number) => void): Promise<Recorder> {
  audioMode("play-and-record");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  } catch (e) {
    audioMode("playback");
    throw e;
  }
  const context = new AudioContext();
  await context.resume();
  const module = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
  await context.audioWorklet.addModule(module);
  URL.revokeObjectURL(module);
  const source = context.createMediaStreamSource(stream);
  const tap = new AudioWorkletNode(context, "tap");
  const chunks: Float32Array[] = [];
  const every = Math.round(context.sampleRate / 25);
  let sum = 0;
  let seen = 0;
  tap.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
    chunks.push(data);
    for (const x of data) sum += x * x;
    seen += data.length;
    if (seen >= every) {
      onLevel(Math.sqrt(sum / seen));
      sum = seen = 0;
    }
  };
  source.connect(tap);
  // Some browsers only run a node that leads somewhere. It sends out silence.
  tap.connect(context.destination);

  const close = () => {
    tap.port.onmessage = null;
    source.disconnect();
    for (const track of stream.getTracks()) track.stop();
    void context.close();
    audioMode("playback");
  };
  return {
    cancel: close,
    stop: () => {
      close();
      return toWav(chunks, context.sampleRate);
    },
  };
}

function toWav(chunks: Float32Array[], from: number): ArrayBuffer {
  const all = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.length;
  }
  const step = from / RATE;
  const samples = new Int16Array(Math.floor(all.length / step));
  for (let i = 0; i < samples.length; i++) {
    // The average of the samples each new one replaces, which avoids a harsh whistle.
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    let total = 0;
    for (let j = start; j < end; j++) total += all[j];
    samples[i] = Math.max(-1, Math.min(1, total / (end - start))) * 32_767;
  }
  return wavFrom(new Uint8Array(samples.buffer), RATE).buffer;
}
