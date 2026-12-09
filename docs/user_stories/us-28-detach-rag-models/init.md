> **ID:** US-28
> **Status:** DONE
> **Specs:** [US-26](../us-26-models-namespace/init.md), [rag](../../rag/init.md), [ADR-0009](../../../adrs/9-rag-namespace.md), [deploy/rag](../../../deploy/rag/docker-compose.yaml)

## Overview

OCR and the embedding service leave the `rag` compose. Compose service `ocr` is container `rag-ocr`. Compose service `embedding` is container `rag-embedding`. That one embedding process serves text (`POST /embed`) and photo (`POST /embed/image`); both leave with it. [rag](../../rag/init.md) owns that split of duties.

This story is not a live cutover. Processor and chat keep their current URLs. [US-31](../us-31-models-stand-up/init.md) is the cutover this story named. Startup after the detach is [ADR-0021](../../../adrs/21-models-cutover.md).

## Locked decisions

| # | Decision |
|---|---|
| D1 | `deploy/rag/docker-compose.yaml` no longer defines `ocr` or `embedding`. Containers `rag-ocr` and `rag-embedding` are not started here. |
| D2 | `processor` and `chat` stay in `rag`. Their URL keys stay as [deploy/rag](../../../deploy/rag/docker-compose.yaml) sets them today. This story does not attach `rag` to `models_network`. |
| D3 | `rag-edge`, `file-collector`, `processor`, `deletion-worker`, `chat`, `frontend`, and `rag-qdrant` stay. |

## Goals

- The `rag` compose no longer starts OCR or embedding.
- [rag](../../rag/init.md) links the contract for those two processes and still describes the rest of the block.

## Non-goals

- Moving image-generation embedding (`image-embed` / `qwen-embed`). That is [US-30](../us-30-detach-image-models/init.md).
- Changing chunking, batch size, or the chat product. Starting `deploy/models/`.

## Depends on

- [US-26](../us-26-models-namespace/init.md).
- Not on the other detach stories.

## Not in this story

- The cutover ([US-31](../us-31-models-stand-up/init.md)).
- Pointing `processor` and `chat` at `models_network` ([US-32](../us-32-models-consumers/init.md)).

## User Story

**As** the operator, I want OCR and both embedding routes out of the `rag` compose before the single stack exists, so that `rag` no longer runs those models.

**Acceptance**

- `deploy/rag/docker-compose.yaml` has no `ocr` service and no `embedding` service. The other rag services are still defined.
- `processor` and `chat` are not given a new base URL and do not join `models_network`.
- [rag](../../rag/init.md) says this detach is not the cutover, and links [US-26](../us-26-models-namespace/init.md) for where the processes go.
- `deploy/models/` is not created here.

## Definition of Done

- [x] The rag compose parses without `ocr` and without `embedding`.
- [x] Text and photo embedding are both named as leaving with `rag-embedding`, with the routes left to [rag](../../rag/init.md).
- [x] No consumer network attachment changed.
