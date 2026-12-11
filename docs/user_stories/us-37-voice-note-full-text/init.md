> **ID:** US-37
> **Status:** DONE
> **Specs:** [audio](../../audio/init.md), [ADR](../../audio/adrs/1-voice-note-text-is-the-utterance.md)

## Overview

A voice note is one phrase. `partial` and `final` `text` is the utterance so far. The decision is the [ADR](../../audio/adrs/1-voice-note-text-is-the-utterance.md). The socket still sends one full `text`. The client replaces the bubble.

## Locked decisions

| # | Decision |
|---|---|
| D1 | `partial` and `final` `text` is the whole phrase so far: committed words plus the current right-edge hypothesis. The client keeps replacing that one field. |
| D2 | The PCM buffer stays the current window. The session does not keep the recording. |
| D3 | Commit uses word timestamps on the window. A word is committed when its end is at or before the window end minus the 2 s right context, and its start is at or after the audio already committed. A committed word is not revised. |
| D4 | `final` pads the tail with 2 s of silence, decodes that once, and commits every word that ends inside the real audio. The pad is not audio and does not extend `end_ms`. |
| D5 | An empty hypothesis does not clear committed text. |
| D6 | The microphone flushes the unfinished PCM frame before the `stop` frame. |

## Goals

- A note longer than the window keeps every committed span in the phrase, including after `final`.
- The last words survive `stop`, including audio that was still sitting in the recorder.
- `end_ms` on `final` is still the full received audio. The buffer ceiling stays a window constant.

## Non-goals

- A second phrase per note, or a batch pass over the stored object.
- Changing the socket frame types, close codes, or the poll merge.
- Keeping the whole PCM in the worker.

## User Story

**As** a person recording a voice note, **I want** the phrase after I stop to contain everything that was recognized while I was speaking, **so that** the saved note is the whole utterance.

**Acceptance**

- Past the first window, each `partial` still starts with the words from earlier windows.
- `final` is that prefix plus the tail. It is not a fresh decode of the last window alone.
- A 60 s session persists text that covers each committed chunk. The buffer stays within the window ceiling.
- Pressing stop sends the samples still waiting in the worklet, then `stop`.

## Definition of Done

- [x] `StreamSession` commits by word time and `final` cannot drop the prefix. The 60 s test locks that.
- [x] The stream model port returns word times for the window. The GPU model fills them.
- [x] The recorder flushes the pending frame before `stop`.
