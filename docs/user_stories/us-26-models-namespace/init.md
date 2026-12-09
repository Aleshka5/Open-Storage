> **ID:** US-26
> **Status:** DONE
> **Specs:** [ADR-0020](../../../adrs/20-models-namespace.md), [ADR-0021](../../../adrs/21-models-cutover.md), [repository layout](../../repository-layout.md), [constitution](../../../constitution.md), [system map](../../init.md), [llm](../../llm/init.md), [rag](../../rag/init.md), [audio](../../audio/init.md), [image](../../image/init.md), [ADR-0013](../../../adrs/13-llm-namespace.md), [ADR-0009](../../../adrs/9-rag-namespace.md), [ADR-0012](../../../adrs/12-audio-namespace.md), [ADR-0019](../../../adrs/19-image-namespace.md)

## Overview

One new namespace owns the model runtimes, LiteLLM, and Switch. This story is that contract. It does not move a container.

Where a runtime starts after the cutover is [ADR-0021](../../../adrs/21-models-cutover.md) and [models](../../models/init.md). The product compose does not start inference. D2 below is this story's contract, not that placement.

The four detaches are [US-27](../us-27-detach-llm/init.md), [US-28](../us-28-detach-rag-models/init.md), [US-29](../us-29-detach-audio-models/init.md), and [US-30](../us-30-detach-image-models/init.md). None of them is a live cutover. The cutover is [US-31](../us-31-models-stand-up/init.md), and it depends on all four. Consumers wait on DNS in [US-32](../us-32-models-consumers/init.md). The existing admin Services section gains the switches in [US-33](../us-33-models-admin/init.md).

## Locked decisions

| # | Decision |
|---|---|
| D1 | Namespace `models`: code `src/models/`, deploy `deploy/models/`, docs `docs/models/`. One env file, one compose file, one network, per [repository layout](../../repository-layout.md). |
| D2 | That compose owns the runtimes below, LiteLLM (`litellm-proxy` / container `litellm-proxy-server`), and Switch (container `switch`). Switch is the only orchestrator. A consumer does not start, stop, or otherwise influence a model. It waits until the DNS name answers. |
| D3 | Every container in this namespace joins `models_network` and no other network. Not `common_network`. Not a consumer network (`rag_network`, `rag_internal`, `audio_network`, `audio_internal`, `image_network`, `open_network`, `deploy_auth_network`). |
| D4 | Runtimes, by the names already in the tree: `qwen4` (llama.cpp in [deploy/llm](../../../deploy/llm/docker-compose.yaml), not vLLM); `ocr` / `rag-ocr`; `embedding` / `rag-embedding` (text `POST /embed` and photo `POST /embed/image`, [rag](../../rag/init.md)); `diarizer` / `audio-diarizer`; `asr-worker` / `audio-asr-worker`; `qwen-inference` (Switch catalogue id `image`, called as `INFERENCE_URL` `http://qwen-inference:8010`, [image](../../image/init.md)); Switch catalogue id `image-embed` (container `qwen-embed`). Catalogue ids are in [services.models-network.yaml](../../../../Switch-Service/config/services.models-network.yaml). The catalogue id `llm` still names `qwen38`; the server to move is `qwen4`. |
| D5 | Catalogue ids `image-vae` and `image-dit` stay out. The speaker embedder inside `audio-diarizer` is not a separate runtime. |
| D6 | Bookkeeping stays `db_litellm` in the `common` Postgres ([llm](../../llm/init.md)). These containers still do not join `common_network` to reach `postgres`. The ADR states that cost. |
| D7 | [US-27](../us-27-detach-llm/init.md) through [US-30](../us-30-detach-image-models/init.md) are not the cutover. [US-31](../us-31-models-stand-up/init.md) is, and it waits until all four have landed. |

## Goals

- An ADR in `adrs/` states D1–D7, and [adrs/init.md](../../../adrs/init.md) links it before any later story edits a compose file. The number is chosen when the file is created.
- The ADR names Switch as the only orchestrator, `models_network` as the only attachment, and the `postgres` cost in D6.

## Non-goals

- Editing a compose file, moving a tree, or pointing a consumer at `models_network`.
- An admin control. That is [US-33](../us-33-models-admin/init.md).
- Bringing `image-vae` or `image-dit` into the namespace.

## Depends on

- Nothing. This is the first story of the sequence.

## Not in this story

- [US-27](../us-27-detach-llm/init.md) through [US-33](../us-33-models-admin/init.md).

## User Story

**As** the operator, I want the model stack decided as one namespace before anything is detached, so that Switch, LiteLLM, and the runtimes share one network and one cutover.

**Acceptance**

- [adrs/init.md](../../../adrs/init.md) links a new ADR, and that file exists before a compose file in this sequence changes.
- The ADR names `models`, the runtimes in D4, LiteLLM, Switch, `models_network` only, and the rejected `common_network` attachment for `db_litellm`.
- The ADR says a consumer only waits for DNS, and that the detaches are not the cutover.
- This story adds no application code and does not edit an AS-IS page.

## Definition of Done

- [x] The ADR exists and [adrs/init.md](../../../adrs/init.md) links it before [US-27](../us-27-detach-llm/init.md) changes a file.
- [x] The ADR records D6 as a cost, not as a second network.
- [x] `image-vae` and `image-dit` are named as excluded.
- [x] No compose file and no consumer URL changed in this story.
