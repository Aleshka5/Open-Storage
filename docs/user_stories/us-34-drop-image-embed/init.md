> **ID:** US-34
> **Status:** DONE
> **Specs:** [models](../../models/init.md), [image](../../image/init.md), [services.yaml](../../../deploy/models/services.yaml), [ADR-0020](../../../adrs/20-models-namespace.md), [ADR-0021](../../../adrs/21-models-cutover.md)

## Overview

Image generation runs as the monolith only: catalogue id `image`, container `qwen-inference`, `INFERENCE_URL` `http://qwen-inference:8010`. Catalogue id `image-embed` (container `qwen-embed`, `POST /v1/encode`) is the text-encoder stage of the split pipeline. That path is not used. The row is an implementation Switch can still start, with its own GPU switch.

`image-vae` and `image-dit` are already absent from this catalogue. The rag runtime `embedding` (`POST /embed`, `POST /embed/image`) stays.

## Locked decisions

| # | Decision |
|---|---|
| D1 | Delete the `image-embed` row from [services.yaml](../../../deploy/models/services.yaml). Switch has no runtime, health probe, or GPU switch for `qwen-embed`. |
| D2 | The image product keeps one model process, `qwen-inference`. No caller in this repository gains a URL for `qwen-embed`. |
| D3 | A new ADR records that image generation in `models` is the monolith. It supersedes the sentences in [ADR-0020](../../../adrs/20-models-namespace.md) and [ADR-0021](../../../adrs/21-models-cutover.md) that still name `qwen-embed` as a runtime of this namespace. |
| D4 | [models](../../models/init.md) and [image](../../image/init.md) describe the catalogue without `qwen-embed`. The rag page stops naming catalogue `image-embed` as a live neighbour. |
| D5 | Done stories that mention the detach stay as history. They are not rewritten. |

## Goals

- The catalogue cannot start `qwen-embed`.
- The admin Services section no longer has an Image Gen embedder row, because that row was the catalogue entry.
- Current docs name `qwen-inference` as the only image-generation runtime.

## Non-goals

- Deleting `../Common/models/services/embedding` or editing `../Switch-Service`. Those trees are outside this repository.
- Removing `image-vae` or `image-dit` again. They are already omitted.
- Changing rag `embedding`, or the monolith row `image`.
- Rewriting [US-26](../us-26-models-namespace/init.md), [US-30](../us-30-detach-image-models/init.md), or [US-31](../us-31-models-stand-up/init.md).

## User Story

**As** the operator, I want the image-generation embedder gone from the catalogue, so that Switch starts only the monolith and the split encoder is not a second way to occupy the card.

**Acceptance**

- [services.yaml](../../../deploy/models/services.yaml) has no id `image-embed` and no container `qwen-embed`. Id `image` / `qwen-inference` remains. Id `embedding` remains.
- [models](../../models/init.md) does not list `qwen-embed`. [image](../../image/init.md) names `qwen-inference` as the model process and does not leave `qwen-embed` without an owner.
- The admin test no longer expects a Services row titled Image Gen embedder.
- An ADR states the monolith-only decision and is linked from [adrs/init.md](../../../adrs/init.md).

## Definition of Done

- [x] The catalogue row is gone.
- [x] [models](../../models/init.md) and [image](../../image/init.md) match that catalogue.
- [x] The ADR is accepted and indexed.
- [x] The admin test does not require the embedder row.
