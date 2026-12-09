> **ID:** US-32
> **Status:** DONE
> **Specs:** [US-26](../us-26-models-namespace/init.md), [US-31](../us-31-models-stand-up/init.md), [llm](../../llm/init.md), [rag](../../rag/init.md), [audio](../../audio/init.md), [image](../../image/init.md), [gateway](../../auth-gateway/gateway/init.md)

## Overview

Consumers reach the models by DNS on `models_network` and only wait until the name answers. They do not start, stop, or influence a runtime. Switch remains the only orchestrator ([US-26](../us-26-models-namespace/init.md)).

The callers already name their targets. This story changes the network, not the names: `litellm-proxy-server`, `ocr`, `embedding`, `asr-worker`, `qwen-inference`.

## Locked decisions

| # | Decision |
|---|---|
| D1 | `rag` `processor` and `chat`, `audio-api`, `qwen-image`, and `qimg-orchestrator` join `models_network` (`external: true`) beside the networks they already use. Model containers are not attached back onto `rag_internal`, `audio_internal`, or `image_network`. |
| D2 | The gateway joins `models_network` only so owl chat can resolve `litellm-proxy-server`. It still does not join `common_network` ([gateway](../../auth-gateway/gateway/init.md)). It does not call Switch to start a model. |
| D3 | A consumer waits for DNS. `audio-api` already treats `asr-worker` as up or down ([audio](../../audio/init.md)); it does not gain a start or stop call. `processor` and `chat` do not gain one either. The diarizer has no request DNS today; this story does not invent a call to it. |
| D4 | URL values stay the ones the caller compose and [image](../../image/init.md) already set, including `http://qwen-inference:8010`. |

## Goals

- Each caller above resolves its model DNS name on `models_network` and does nothing when the name is absent except wait.
- [docs/init.md](../../init.md) links this hop instead of drawing a second copy of the runtime list.

## Non-goals

- Admin Off / CPU / GPU. That is [US-33](../us-33-models-admin/init.md).
- Changing the gateway's `switch` upstream. That address is owned by [upstreams](../../auth-gateway/external-contracts/upstreams.md) and moves in [US-33](../us-33-models-admin/init.md).
- Joining `qimg-processor` to `models_network`. It does not call inference ([image](../../image/init.md)).

## Depends on

- [US-31](../us-31-models-stand-up/init.md). The names must already exist on `models_network`.

## Not in this story

- Starting or stopping a model, including from `audio-api`, `processor`, `chat`, `qimg-orchestrator`, or the gateway.
- Rendering health on the admin Services section ([US-33](../us-33-models-admin/init.md)).

## User Story

**As** a product that calls a model, I want to reach it by the DNS name I already use on `models_network`, so that I wait for Switch to make it available and I never start it myself.

**Acceptance**

- The callers in D1 and the gateway resolve `litellm-proxy-server`, `ocr`, `embedding`, `asr-worker`, and `qwen-inference` on `models_network`, each only the names that caller already uses.
- No caller compose contains a Switch state change, a `docker start`, or a GPU request for these runtimes.
- When the DNS name does not answer, the caller waits. It does not boot the container.
- Model containers stay only on `models_network`.

## Definition of Done

- [x] `rag`, `audio`, `image`, and the gateway composes attach the callers in D1–D2 to `models_network` as `external: true`.
- [x] Existing URL keys are unchanged. [image](../../image/init.md) still names `http://qwen-inference:8010`.
- [x] A test or compose check shows a caller has no start/stop path onto these containers.
- [x] `qimg-processor` is not on `models_network`.
