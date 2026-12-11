// Microphone capture via AudioWorklet → 16 kHz mono PCM s16le.
// The worklet emits 100 ms frames (3200 bytes). On stop it posts any unfinished
// samples first; the main thread forwards that short frame, then stop() resolves
// so the socket can send the PCM before the stop JSON.
// (chat-and-player.md §«Voice note»): getUserMedia with echoCancellation,
// noiseSuppression, autoGainControl.

import type { VoiceNoteRecorder } from './flow';
import { FRAME_BYTES } from './flow';

/** Client binary frames stay under 64 KB (asr-worker/api.md). A short tail is far below that. */
const MAX_CLIENT_FRAME_BYTES = 64 * 1024;

/** How long stop() waits for the worklet flush signal before releasing the mic anyway. */
export const FLUSH_TIMEOUT_MS = 200;

// AudioWorklet processor code. Resamples the incoming AudioBuffer into 16 kHz
// mono and emits 1600-sample (100 ms) s16le frames. A `flush` message posts whatever
// is still pending — even when shorter than 1600 samples — then `{ type: 'flushed' }`.
const WORKLET_SOURCE = `
class Pcm16kProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._pending = new Float32Array(0);
    this._flushing = false;
    this.port.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || msg.type !== 'flush' || this._flushing) return;
      this._flushing = true;
      if (this._pending.length > 0) {
        const pending = new Float32Array(this._pending);
        this._pending = new Float32Array(0);
        const pcm = floatToS16(pending);
        this.port.postMessage(pcm.buffer, [pcm.buffer]);
      }
      this.port.postMessage({ type: 'flushed' });
    };
  }
  process(inputs) {
    if (this._flushing) return false;
    const input = inputs[0];
    const channel = input && input[0] ? input[0] : null;
    if (!channel) return true;
    const inRate = sampleRate;
    const target = 16000;
    let samples = channel;
    if (inRate !== target) {
      // Simple resampling by linear interpolation (good enough for 16 kHz ASR).
      const ratio = inRate / target;
      const outLen = Math.round(samples.length / ratio);
      const out = new Float32Array(outLen);
      for (let i = 0; i < outLen; i++) {
        const src = i * ratio;
        const i0 = Math.floor(src);
        const i1 = Math.min(i0 + 1, samples.length - 1);
        const t = src - i0;
        out[i] = samples[i0] * (1 - t) + samples[i1] * t;
      }
      samples = out;
    }
    this._pending = this._pending.length
      ? mergeFloat(this._pending, samples)
      : new Float32Array(samples);
    while (this._pending.length >= 1600) {
      const chunk = this._pending.subarray(0, 1600);
      const pcm = floatToS16(chunk);
      this.port.postMessage(pcm.buffer, [pcm.buffer]);
      this._pending = this._pending.subarray(1600);
    }
    return true;
  }
}
function mergeFloat(a, b) {
  const out = new Float32Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}
function floatToS16(f32) {
  const out = new Int16Array(f32.length);
  for (let i = 0; i < f32.length; i++) {
    const s = Math.max(-1, Math.min(1, f32[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}
registerProcessor('pcm16k-processor', Pcm16kProcessor);
`;

export { WORKLET_SOURCE };

/**
 * Full 100 ms frames, then a short tail when the buffer is not an exact multiple.
 * An empty buffer yields nothing. A lone short buffer (the flush) is kept whole.
 */
export function splitPcmFrames(buffer: ArrayBuffer): ArrayBuffer[] {
  const data = new Uint8Array(buffer);
  const out: ArrayBuffer[] = [];
  let off = 0;
  for (; off + FRAME_BYTES <= data.byteLength; off += FRAME_BYTES) {
    out.push(data.slice(off, off + FRAME_BYTES).buffer);
  }
  const tail = data.byteLength - off;
  if (tail > 0 && tail < MAX_CLIENT_FRAME_BYTES) {
    out.push(data.slice(off).buffer);
  }
  return out;
}

function isFlushed(data: unknown): data is { type: 'flushed' } {
  return (
    typeof data === 'object' &&
    data !== null &&
    !(data instanceof ArrayBuffer) &&
    (data as { type?: unknown }).type === 'flushed'
  );
}

export class WorkletRecorder implements VoiceNoteRecorder {
  private ctx: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private stream: MediaStream | null = null;
  private onFrame: ((pcm: ArrayBuffer) => void) | null = null;
  private stopPromise: Promise<void> | null = null;
  private finishFlush: (() => void) | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  async start(onFrame: (pcm: ArrayBuffer) => void): Promise<void> {
    this.stopPromise = null;
    this.onFrame = onFrame;
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    this.ctx = new AudioContext();
    const blob = new Blob([WORKLET_SOURCE], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    await this.ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);

    this.node = new AudioWorkletNode(this.ctx, 'pcm16k-processor');
    this.node.port.onmessage = (ev: MessageEvent<unknown>) => {
      if (isFlushed(ev.data)) {
        this.finishFlush?.();
        return;
      }
      if (!(ev.data instanceof ArrayBuffer)) return;
      const emit = this.onFrame;
      if (!emit) return;
      for (const frame of splitPcmFrames(ev.data)) emit(frame);
    };
    const source = this.ctx.createMediaStreamSource(this.stream);
    source.connect(this.node);
    this.node.connect(this.ctx.destination);
  }

  stop(): Promise<void> {
    if (!this.stopPromise) this.stopPromise = this.flushAndRelease();
    return this.stopPromise;
  }

  private flushAndRelease(): Promise<void> {
    return this.awaitFlush().finally(() => this.teardown());
  }

  private awaitFlush(): Promise<void> {
    const node = this.node;
    if (!node) return Promise.resolve();
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (this.flushTimer !== null) {
          clearTimeout(this.flushTimer);
          this.flushTimer = null;
        }
        resolve();
      };
      this.finishFlush = finish;
      this.flushTimer = setTimeout(finish, FLUSH_TIMEOUT_MS);
      try {
        node.port.postMessage({ type: 'flush' });
      } catch {
        // The port is already gone; stop still proceeds without a tail frame.
        finish();
      }
    });
  }

  private teardown(): void {
    if (this.flushTimer !== null) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.finishFlush = null;
    const node = this.node;
    const ctx = this.ctx;
    const stream = this.stream;
    this.node = null;
    this.ctx = null;
    this.stream = null;
    this.onFrame = null;
    if (node) {
      node.port.onmessage = null;
      try {
        node.port.close();
      } catch {
        // Already closed.
      }
      try {
        node.disconnect();
      } catch {
        // Already disconnected.
      }
    }
    stream?.getTracks().forEach((t) => t.stop());
    if (ctx) void ctx.close();
  }
}
