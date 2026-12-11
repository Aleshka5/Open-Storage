// Worklet flush (US-37 D6): unfinished samples leave the processor before stop resolves,
// and a short final frame is forwarded.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRAME_BYTES } from './flow';
import { FLUSH_TIMEOUT_MS, WORKLET_SOURCE, WorkletRecorder, splitPcmFrames } from './recorder';

describe('splitPcmFrames', () => {
  it('keeps full 100 ms frames and a short tail', () => {
    expect(splitPcmFrames(new ArrayBuffer(0))).toEqual([]);
    expect(splitPcmFrames(new Uint8Array(FRAME_BYTES).buffer).map((b) => b.byteLength)).toEqual([
      FRAME_BYTES,
    ]);
    expect(splitPcmFrames(new Uint8Array(FRAME_BYTES * 2).buffer).map((b) => b.byteLength)).toEqual([
      FRAME_BYTES,
      FRAME_BYTES,
    ]);
    expect(splitPcmFrames(new Uint8Array(100).buffer).map((b) => b.byteLength)).toEqual([100]);
    expect(splitPcmFrames(new Uint8Array(FRAME_BYTES + 4).buffer).map((b) => b.byteLength)).toEqual([
      FRAME_BYTES,
      4,
    ]);
  });
});

interface ProcessorPort {
  onmessage: ((ev: { data: unknown }) => void) | null;
  postMessage: (data: unknown, transfer?: unknown[]) => void;
}

function loadProcessor() {
  const posted: unknown[] = [];
  class AudioWorkletProcessor {
    port: ProcessorPort;
    constructor() {
      this.port = {
        onmessage: null,
        postMessage: (data: unknown) => {
          posted.push(data);
        },
      };
    }
  }
  let Ctor: (new () => {
    process(inputs: Array<Array<Float32Array | undefined> | undefined>): boolean;
    port: ProcessorPort;
  }) | undefined;
  const registerProcessor = (_name: string, ctor: NonNullable<typeof Ctor>) => {
    Ctor = ctor;
  };
  new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', WORKLET_SOURCE)(
    AudioWorkletProcessor,
    registerProcessor,
    16000,
  );
  if (!Ctor) throw new Error('pcm16k-processor did not register');
  return { processor: new Ctor(), posted };
}

describe('Pcm16kProcessor flush', () => {
  it('posts a short remainder, then flushed', () => {
    const { processor, posted } = loadProcessor();
    const samples = new Float32Array(1599);
    expect(processor.process([[samples]])).toBe(true);
    expect(posted).toEqual([]);

    processor.port.onmessage?.({ data: { type: 'flush' } });
    expect(posted).toHaveLength(2);
    expect(posted[0]).toBeInstanceOf(ArrayBuffer);
    expect((posted[0] as ArrayBuffer).byteLength).toBe(1599 * 2);
    expect(posted[1]).toEqual({ type: 'flushed' });
    expect(processor.process([[new Float32Array(10)]])).toBe(false);
    expect(posted).toHaveLength(2);
  });

  it('emits a full frame during process and only signals flushed when nothing is pending', () => {
    const { processor, posted } = loadProcessor();
    expect(processor.process([[new Float32Array(1600)]])).toBe(true);
    expect(posted).toHaveLength(1);
    expect((posted[0] as ArrayBuffer).byteLength).toBe(FRAME_BYTES);

    processor.port.onmessage?.({ data: { type: 'flush' } });
    expect(posted).toEqual([posted[0], { type: 'flushed' }]);
  });

  it('signals flushed when stop arrives with an empty buffer', () => {
    const { processor, posted } = loadProcessor();
    processor.port.onmessage?.({ data: { type: 'flush' } });
    expect(posted).toEqual([{ type: 'flushed' }]);
  });
});

describe('WorkletRecorder.stop', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function install() {
    const posts: unknown[] = [];
    const trackStop = vi.fn();
    const disconnect = vi.fn();
    const closeCtx = vi.fn();
    let port: {
      onmessage: ((ev: MessageEvent) => void) | null;
      close: ReturnType<typeof vi.fn>;
      postMessage: (data: unknown) => void;
    } | null = null;

    class FakePort {
      onmessage: ((ev: MessageEvent) => void) | null = null;
      close = vi.fn();
      postMessage = (data: unknown) => {
        posts.push(data);
      };
    }
    class FakeNode {
      port = new FakePort();
      disconnect = disconnect;
      connect() {}
      constructor() {
        port = this.port;
      }
    }
    class FakeCtx {
      audioWorklet = { addModule: vi.fn(async () => {}) };
      destination = {};
      createMediaStreamSource() {
        return { connect() {} };
      }
      close = closeCtx;
    }

    vi.stubGlobal('AudioContext', FakeCtx);
    vi.stubGlobal('AudioWorkletNode', FakeNode);
    if (typeof URL.createObjectURL !== 'function') {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        value: () => 'blob:pcm-worklet',
      });
      Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => {} });
    }
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: vi.fn(async () => ({
          getTracks: () => [{ stop: trackStop }],
        })),
      },
    });
    return {
      posts,
      trackStop,
      disconnect,
      closeCtx,
      port: () => {
        if (!port) throw new Error('worklet node was not created');
        return port;
      },
    };
  }

  it('forwards a short flush frame and resolves stop only after flushed', async () => {
    const env = install();
    const frames: number[] = [];
    const rec = new WorkletRecorder();
    await rec.start((pcm) => frames.push(pcm.byteLength));

    env.port().onmessage?.(new MessageEvent('message', { data: new ArrayBuffer(FRAME_BYTES) }));
    env.port().onmessage?.(new MessageEvent('message', { data: new ArrayBuffer(0) }));
    expect(frames).toEqual([FRAME_BYTES]);

    let done = false;
    const stopping = rec.stop().then(() => {
      done = true;
    });
    await Promise.resolve();
    expect(done).toBe(false);
    expect(env.posts).toEqual([{ type: 'flush' }]);
    expect(env.trackStop).not.toHaveBeenCalled();

    env.port().onmessage?.(new MessageEvent('message', { data: new ArrayBuffer(6) }));
    expect(frames).toEqual([FRAME_BYTES, 6]);
    expect(done).toBe(false);

    env.port().onmessage?.(new MessageEvent('message', { data: { type: 'flushed' } }));
    await stopping;
    expect(done).toBe(true);
    expect(env.trackStop).toHaveBeenCalledOnce();
    expect(env.disconnect).toHaveBeenCalledOnce();
    expect(env.closeCtx).toHaveBeenCalledOnce();
  });

  it('resolves stop on the flush timeout when the worklet never answers', async () => {
    const env = install();
    const rec = new WorkletRecorder();
    await rec.start(() => {});
    vi.useFakeTimers();

    let done = false;
    const stopping = rec.stop().then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(FLUSH_TIMEOUT_MS);
    await stopping;
    expect(done).toBe(true);
    expect(env.posts).toEqual([{ type: 'flush' }]);
    expect(env.trackStop).toHaveBeenCalledOnce();
  });
});
