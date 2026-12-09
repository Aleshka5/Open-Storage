> **ID:** US-30
> **Status:** DONE
> **Specs:** [US-26](../us-26-models-namespace/init.md), [image](../../image/init.md), [ADR-0019](../../../adrs/19-image-namespace.md), [deploy/image](../../../deploy/image/docker-compose.yaml), [Switch catalogue](../../../../Switch-Service/config/services.models-network.yaml)

## Overview

Image-generation inference and the image-generation embedder leave their current owners. Inference is container `qwen-inference`, Switch catalogue id `image`, called with `INFERENCE_URL` `http://qwen-inference:8010`. The embedder is catalogue id `image-embed`, container `qwen-embed`. [image](../../image/init.md) already keeps `qwen-inference` outside the image compose; the process is started by Switch from `../Common/models/services/inference`. `qwen-embed` is the catalogue entry built from `Common/models/services/embedding`, not the rag photo route detached in [US-28](../us-28-detach-rag-models/init.md).

This story is not a live cutover. The image product keeps `INFERENCE_URL`. Nothing here starts the `models` namespace. [US-31](../us-31-models-stand-up/init.md) is the cutover this story named. Startup after the detach is [ADR-0021](../../../adrs/21-models-cutover.md).

## Locked decisions

| # | Decision |
|---|---|
| D1 | Switch's catalogue no longer starts `image` (`qwen-inference`) or `image-embed` (`qwen-embed`) from the Common trees. Those trees are not deleted here. |
| D2 | `deploy/image/docker-compose.yaml` still does not define either process. `INFERENCE_URL` stays `http://qwen-inference:8010` on `qwen-image` and `qimg-orchestrator`. |
| D3 | `image-vae` (`qwen-vae`) and `image-dit` (`qwen-dit`) stay where the catalogue puts them. |

## Goals

- The old Switch catalogue is not the owner that starts `qwen-inference` or `qwen-embed`.
- [image](../../image/init.md) still says this namespace does not start inference, and says this detach is not the cutover.

## Non-goals

- Standing up `deploy/models/`. Changing `INFERENCE_URL`. Moving `qwen-image`, `qimg-processor`, or `qimg-orchestrator`.
- Detaching rag's `POST /embed/image`. That left with `rag-embedding` in [US-28](../us-28-detach-rag-models/init.md).

## Depends on

- [US-26](../us-26-models-namespace/init.md).
- Not on the other detach stories.

## Not in this story

- The cutover ([US-31](../us-31-models-stand-up/init.md)).
- Consumer waiting on `models_network` ([US-32](../us-32-models-consumers/init.md)).

## User Story

**As** the operator, I want image inference and the image-generation embedder out of their current owners before the single stack exists, so that Switch in `models` is the process that will start them.

**Acceptance**

- The catalogue entries `image` and `image-embed` are not started from `../Common/models`. `qwen-inference` and `qwen-embed` are not given a new owner in this story.
- `deploy/image` still has no inference service. `INFERENCE_URL` is unchanged. `image-vae` and `image-dit` are unchanged.
- [image](../../image/init.md) says this detach is not the cutover and links [US-26](../us-26-models-namespace/init.md).
- `deploy/models/` is not created here.

## Definition of Done

- [x] Nothing in `deploy/image` starts `qwen-inference` or `qwen-embed`.
- [x] The old catalogue is not left as the starter of those two ids.
- [x] `image-vae` and `image-dit` are still excluded, in writing, on [image](../../image/init.md) or this story's result note.
