> **ID:** US-38
> **Status:** DONE
> **Specs:** [ADR-0026](../../../adrs/26-clef2-runtime-and-demo.md), [models](../../models/init.md), [demo](../../demo/init.md), [Switch catalogue](../../../../deploy/models/services.yaml)

## Overview

Clef-2 (`Cloudflare/clef-2`) is a multimodal **decision** model: a state (text or JSON, optionally images) plus a schema of typed questions (`noul`, `choice`, `score`) returns probabilities for every allowed option in one forward pass. It has no free-form text generation. Upstream `ggml-org/Clef-2-GGUF` ships it for llama.cpp (arch `clef2`, served at `POST /v1/systemone`), which needs llama.cpp master after PR #34533.

This story adds the catalogue id `clef2` as a Switch-managed runtime on `models_network` and replaces the `demo` namespace page with the Clef-2 demo UI on `demo.filenkov.store`.

## Locked decisions

| # | Decision |
|---|---|
| D1 | Catalogue id `clef2`, container `clef2`, image `registry.filenkov.store/models/llama-cpp-clef2:latest` — llama.cpp master (with `clef2` arch) built with CUDA 12 for `sm_70`. |
| D2 | Weights from `ggml-org/Clef-2-GGUF`: `Clef-2-Q4_K_M.gguf` + `mmproj-Clef-2-BF16.gguf`, stored under `/media/aleksey/HardDisk/gguf_models/Cloudflare/Clef2`, bind `/models:ro`. |
| D3 | `gpu` profile only, `preemptible: true`, command `--model ... --mmproj ... --host 0.0.0.0 --port 8092 --api-key ${LLM_API_KEY} -ngl -1 -c 32768 -b 32768 -ub 32768 -fa on -ctk q8_0 -ctv q8_0`. Health `http://127.0.0.1:14002/health` (container port 8092 published on `127.0.0.1:14002`). Measured: 30906 MiB VRAM, 5.9 GiB container RSS; claim 30720 MiB VRAM / 8192 MiB RAM. |
| D4 | `clef2` can be `gpu` only while `qwen4` is `off`: `qwen4` claims 28861 MiB and is not preemptible, so the Switch admission refuses the pair. No policy flag is added; the 409 is the rule. |
| D5 | `demo.filenkov.store` is the Clef-2 demo UI. The `demo` namespace keeps its name, network `demo_network`, container `demo-frontend`, DNS name `demo`, and its compose file; the infra map code and docs are removed. |
| D6 | nginx in `demo-frontend` serves the SPA and proxies `/api/systemone` to `http://clef2:8092/v1/systemone`. The container joins `models_network` as a client of `clef2`. The gateway policy stays `session` on `/**`, `public` on `/health`. No credential in the page: the container sets `Authorization: Bearer ${LLM_API_KEY}` on the proxied request only. |

## Goals

- `state clef2 gpu` in Switch starts the container, health goes green, `/v1/systemone` answers typed decisions.
- `https://demo.filenkov.store/` renders the Clef-2 page: state input, question builder, probabilities, example records.
- The page is usable signed-in and unauthenticated requests still go through the gateway sign-in.

## Non-goals

- Text generation, chat, or an OpenAI-compatible endpoint for Clef-2.
- Adding `clef2` to LiteLLM or to any product consumer.
- CPU profile.

## User Story

**As** a signed-in user, **I want** a page on `demo.filenkov.store` where I paste a state and a schema of typed questions and see Clef-2's probabilities, **so that** I can evaluate the decision model without writing code.

**Acceptance**

- `curl -H "X-Service-Token: $SWITCH_TOKEN" http://127.0.0.1:8095/api/services/clef2` shows `state: ready` after `state clef2 gpu`.
- `POST http://127.0.0.1:14002/v1/systemone` returns `answers` for `choice`, `noul`, `score` questions.
- `https://demo.filenkov.store/` loads the Clef-2 page, an anonymous request gets the gateway login, and the page's request to `/api/systemone` reaches `clef2:8092`.

## Definition of Done

- [x] Catalogue row `clef2` in [services.yaml](../../../../deploy/models/services.yaml) and synced to `Switch-Service/config/services.models-network.yaml`.
- [x] Image `registry.filenkov.store/models/llama-cpp-clef2:latest` published.
- [x] `demo` namespace rewritten: `src/demo/frontend`, `deploy/demo/docker-compose.yaml`, `docs/demo/init.md`, `docs/init.md`, [ADR-0026](../../../adrs/26-clef2-runtime-and-demo.md).
- [x] Verified with a real request against the running container and the page.
