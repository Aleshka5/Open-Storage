> **ID:** US-29
> **Status:** DONE
> **Specs:** [US-26](../us-26-models-namespace/init.md), [audio](../../audio/init.md), [ADR-0012](../../../adrs/12-audio-namespace.md), [deploy/audio](../../../deploy/audio/docker-compose.yaml)

## Overview

The diarizer and the speech-to-text worker leave the `audio` compose. Compose service `diarizer` is container `audio-diarizer`. Compose service `asr-worker` is container `audio-asr-worker`. [audio](../../audio/init.md) owns what each worker does. `audio-api` already calls `asr-worker` by that DNS name; this story does not move that call.

This story is not a live cutover. It does not start the workers under Switch. [US-31](../us-31-models-stand-up/init.md) is the cutover this story named. Startup after the detach is [ADR-0021](../../../adrs/21-models-cutover.md).

## Locked decisions

| # | Decision |
|---|---|
| D1 | `deploy/audio/docker-compose.yaml` no longer defines `diarizer` or `asr-worker`, and no longer requests a GPU for them. |
| D2 | `audio-api`, `frontend`, and `qdrant` stay. `ASR_STREAM_URL` stays the value [deploy/audio](../../../deploy/audio/docker-compose.yaml) already sets. `audio-api` does not join `models_network` here. |
| D3 | The Redis GPU lease those workers use today is not a second orchestrator. This story does not rehome it. Switch becomes the only orchestrator in [US-31](../us-31-models-stand-up/init.md). |

## Goals

- The `audio` compose no longer starts `audio-diarizer` or `audio-asr-worker`.
- [audio](../../audio/init.md) links the contract for those two workers and still describes `audio-api`.

## Non-goals

- A new HTTP API for the diarizer. Changing phrase chat, nicks, or the voice-note product.
- Starting the workers on `models_network`. Dropping the speaker-embedding weights out of the diarizer into their own service.

## Depends on

- [US-26](../us-26-models-namespace/init.md).
- Not on the other detach stories.

## Not in this story

- The cutover ([US-31](../us-31-models-stand-up/init.md)).
- Teaching `audio-api` to wait on `models_network` ([US-32](../us-32-models-consumers/init.md)).

## User Story

**As** the operator, I want the diarizer and the ASR worker out of the `audio` compose before the single stack exists, so that `audio` no longer holds the card for them.

**Acceptance**

- `deploy/audio/docker-compose.yaml` has no `diarizer` service and no `asr-worker` service, and no `nvidia.com/gpu` device on a remaining service that existed only for those two.
- `audio-api` is still defined. Its ASR URL is unchanged. It does not join `models_network`.
- [audio](../../audio/init.md) says this detach is not the cutover.
- `deploy/models/` is not created here.

## Definition of Done

- [x] The audio compose parses without `diarizer` and without `asr-worker`.
- [x] Container names `audio-diarizer` and `audio-asr-worker` are not started by `deploy/audio`.
- [x] No consumer is repointed.
