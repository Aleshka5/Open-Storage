> **ID:** US-31
> **Status:** TODO
> **Specs:** [US-26](../us-26-models-namespace/init.md), [ADR-0021](../../../adrs/21-models-cutover.md), [repository layout](../../repository-layout.md), [llm](../../llm/init.md), [rag](../../rag/init.md), [audio](../../audio/init.md), [image](../../image/init.md), [Switch catalogue](../../../../Switch-Service/config/services.models-network.yaml)

## Overview

This story was written as the cutover. Startup of inference is [ADR-0021](../../../adrs/21-models-cutover.md): the models compose starts Switch and LiteLLM, and the catalogue defines the runtimes. Product composes do not start them. D2 below is not that cutover. The first-starter checkbox stays open.

One compose file was specified to start Switch, LiteLLM, and the runtimes detached in [US-27](../us-27-detach-llm/init.md) through [US-30](../us-30-detach-image-models/init.md). They join `models_network` only. Switch is the only process that starts and stops a runtime.

It does not run until all four detaches have landed, so a container name is not owned twice. Consumers are not repointed here.

## Locked decisions

| # | Decision |
|---|---|
| D1 | `deploy/models/` is one env file, one Makefile, one compose file. It creates `models_network`. Docs entry is `docs/models/init.md`, which links [US-26](../us-26-models-namespace/init.md) instead of copying each runtime's behaviour. |
| D2 | The compose's model processes are `qwen4`, `litellm-proxy` (container `litellm-proxy-server`), `ocr` (container `rag-ocr`), `embedding` (container `rag-embedding`), `diarizer` (container `audio-diarizer`), `asr-worker` (container `audio-asr-worker`), `qwen-inference` (catalogue id `image`), and `qwen-embed` (catalogue id `image-embed`), plus `switch`. DNS names consumers already use stay: `qwen4`, `litellm-proxy-server`, `ocr`, `embedding`, `asr-worker`, `qwen-inference`. |
| D3 | Switch's catalogue in this namespace lists those runtimes, including text and photo embedding on `embedding`, and `image` / `image-embed`. It does not list `qwen38`, `image-vae`, or `image-dit`. Only Switch starts them. The audio Redis GPU lease is not wired as a second switch. |
| D4 | No service joins `common_network` or a consumer-private network. The `db_litellm` cost stays [US-26](../us-26-models-namespace/init.md) D6. The router's loopback publish for `lite-llm.` stays the fact in [the system map](../../init.md); this story does not describe that host again. |

## Goals

- `make up` in `deploy/models/` is the single cutover: Switch and the named processes come up on `models_network`.
- `docs/init.md` gains the `models` block by linking `docs/models/init.md`.

## Non-goals

- Editing consumer URLs or attaching `rag`, `audio`, `image`, or the gateway to `models_network`. That is [US-32](../us-32-models-consumers/init.md).
- The admin Services controls. That is [US-33](../us-33-models-admin/init.md).
- Deleting `docs/llm/`, `../Common/models`, or the Switch-Service tree.

## Depends on

- [US-26](../us-26-models-namespace/init.md), [US-27](../us-27-detach-llm/init.md), [US-28](../us-28-detach-rag-models/init.md), [US-29](../us-29-detach-audio-models/init.md), and [US-30](../us-30-detach-image-models/init.md). All four detaches, not a subset.

## Not in this story

- Consumer DNS and the wait-only rule at the caller. That is [US-32](../us-32-models-consumers/init.md).
- Off / CPU / GPU in the admin UI. That is [US-33](../us-33-models-admin/init.md).

## User Story

**As** the operator, I want one namespace on `models_network` to be the cutover, so that Switch starts every detached runtime and LiteLLM, and no earlier story has already switched traffic.

**Acceptance**

- `deploy/models/docker-compose.yaml` defines the processes in D2, each attached only to `models_network`, and `podman compose config` succeeds.
- Switch is the process that starts those runtimes. The `llm`, `rag`, and `audio` composes still do not define them. `deploy/image` still does not define `qwen-inference`.
- `docs/models/init.md` lists the services and links the pages that own their behaviour. `docs/init.md` links that page.
- No consumer compose is edited.

## Definition of Done

- [ ] The four detach stories are already done. This compose is the first starter of these container names.
- [x] No container in the compose joins `common_network` or a consumer network.
- [x] The catalogue includes `embedding` (text and photo) and `image-embed`, and omits `image-vae`, `image-dit`, and `qwen38`.
- [x] `make doctor` in `deploy/models/` fails on an empty required key.
