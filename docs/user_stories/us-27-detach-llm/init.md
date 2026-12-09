> **ID:** US-27
> **Status:** DONE
> **Specs:** [US-26](../us-26-models-namespace/init.md), [llm](../../llm/init.md), [ADR-0013](../../../adrs/13-llm-namespace.md), [ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md), [deploy/llm](../../../deploy/llm/docker-compose.yaml)

## Overview

`qwen4` and LiteLLM leave the `llm` compose. `qwen4` is the llama.cpp server in [deploy/llm](../../../deploy/llm/docker-compose.yaml) (container `qwen4`). LiteLLM is the compose service `litellm-proxy` (container `litellm-proxy-server`). The Switch catalogue id `llm` still points at `qwen38`; that name is not a second server to detach.

This story is not a live cutover. It does not start the `models` namespace. [US-31](../us-31-models-stand-up/init.md) is the cutover this story named. Startup after the detach is [ADR-0021](../../../adrs/21-models-cutover.md).

## Locked decisions

| # | Decision |
|---|---|
| D1 | `deploy/llm/docker-compose.yaml` no longer defines `qwen4` or `litellm-proxy`. Their container names are free for [US-31](../us-31-models-stand-up/init.md). |
| D2 | Consumers keep today's router URL. This story does not join them to `models_network`. The URL's owner is [llm](../../llm/init.md). |
| D3 | Serving flags, the quant, and `db_litellm` stay owned by [llm](../../llm/init.md), [ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md), and [ADR-0018](../../../adrs/18-qwen4-context-and-kv.md). This story does not restate them. |

## Goals

- The `llm` compose no longer starts the server or the router.
- `docs/llm/init.md` says those two processes are no longer defined there, by linking [US-26](../us-26-models-namespace/init.md) rather than copying the new namespace.

## Non-goals

- Standing up `deploy/models/`. Repointing owl chat or `rag/chat`. Deleting `docs/llm/` or revoking [ADR-0013](../../../adrs/13-llm-namespace.md).
- Treating catalogue id `llm` / `qwen38` as the process being removed.

## Depends on

- [US-26](../us-26-models-namespace/init.md). The ADR is linked before this compose edit.
- Not on [US-28](../us-28-detach-rag-models/init.md), [US-29](../us-29-detach-audio-models/init.md), or [US-30](../us-30-detach-image-models/init.md).

## Not in this story

- The cutover. [US-31](../us-31-models-stand-up/init.md) starts these processes, and only after every detach has landed.
- Consumer DNS. That is [US-32](../us-32-models-consumers/init.md).

## User Story

**As** the operator, I want `qwen4` and LiteLLM out of the `llm` compose before the single stack exists, so that the cutover does not run a second copy.

**Acceptance**

- `deploy/llm/docker-compose.yaml` has neither service. `qwen4` and `litellm-proxy-server` are not started by `deploy/llm`.
- No consumer compose gains `models_network` in this story. No `deploy/models/` file is added.
- The page [llm](../../llm/init.md) no longer describes these two as services of that compose, and it links the contract instead of restating it.
- The story states, in that page, that this detach is not the cutover.

## Definition of Done

- [x] The `llm` compose parses and does not define `qwen4` or `litellm-proxy`.
- [x] [llm](../../llm/init.md) links [US-26](../us-26-models-namespace/init.md) and does not claim the processes still run there.
- [x] `deploy/models/` does not exist yet. Consumer URLs are unchanged.
