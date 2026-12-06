> **ID:** US-20
> **Status:** DONE
> **Specs:** [ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md), [ADR-0018](../../../adrs/18-qwen4-context-and-kv.md), [ADR-0013](../../../adrs/13-llm-namespace.md), [llm/init.md](../../llm/init.md)

## Overview

The `llm` namespace serves `Qwen4-35B-A3B` instead of the dense `qwen3.8`. The swap is a compose edit, a router `model_list` edit and a docs update; the namespace shape — one card, one server, one router, `common_network`, no server publish — does not change. [ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md) owns the model facts; [ADR-0018](../../../adrs/18-qwen4-context-and-kv.md) owns the serving flags and the measurements behind them.

Two facts make this smaller than the 35 GB row in the repository suggests. The weights shard is 23.66 GB because the quant's second shard is only the engram table, and that table is parked in system RAM. The card therefore holds 23.66 GB of weights plus KV cache, not 35.18 GB.

The model files are on the model disk under `Qwen4-35B-A3B/`, not under the root-owned `Qwen/`.

## Locked decisions

| # | Decision | Owner |
|---|---|---|
| D1 | Quant `UD-Q4_K_M`. | [ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md) |
| D2 | Container `qwen4`, DNS `qwen4:4001`, router group `qwen4`. | [ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md) |
| D3 | Engram table in system RAM by `--override-tensor per_layer_token_embd=CPU`. | [ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md) |
| D4 | 524288 context, one slot, `-fa on`, `q4_0` KV, no MTP draft. | [ADR-0018](../../../adrs/18-qwen4-context-and-kv.md) |
| D5 | No host publish on the server; the router keeps `127.0.0.1:4000`. | [ADR-0013](../../../adrs/13-llm-namespace.md) |
| D6 | `qwen3.8` retires. One card, one server. | [ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md) |

## Goals

- `deploy/llm/docker-compose.yaml` serves `qwen4` in place of `qwen38`, from `/models/Qwen4-35B-A3B/...`, with the table on CPU and 524288 context.
- `deploy/llm/config.yaml` offers model group `qwen4` at `http://qwen4:4001`, and no group names a container that the compose does not start.
- `make doctor` in `deploy/llm/` still fails on an empty required key and still parses the compose file.
- The router answers a `chat/completions` request for `qwen4` through the named server, not through a fallback.

## Non-goals

- Deleting `/media/aleksey/HardDisk/gguf_models/HuiHui/qwen3.8`.
- Loading the MTP draft model.
- A larger context than 524288.
- Changing `qwen3.6`, which has no server and stays a connection error.
- Consumer-side testing of `rag/chat` and owl chat against the new answers.

## User Story

**As** the operator, I want the `llm` namespace to serve a Qwen4 vision MoE on the one card it has, so that the router answers every consumer from a current model without a second GPU and without a second network path.

**Acceptance**

- `podman compose config` in `deploy/llm/` parses.
- `qwen4` runs healthy and holds the model, with the engram table resident in the container's system RAM.
- `POST /v1/chat/completions` with `model: qwen4` at `127.0.0.1:4000` returns an answer with `LITELLM_MASTER_KEY` as the bearer.
- `GET /health` on `qwen4:4001` answers `ok`.
- No container other than the router publishes a host port.
- `qwen38` is not running.

## Definition of Done

- [x] The model files are on the model disk: 23.66 GB weights, 11.52 GB table as slot 2 of 2, 0.90 GB mmproj, 2.01 GB MTP draft.
- [x] `deploy/llm/docker-compose.yaml` and `config.yaml` carry the change.
- [x] `make doctor` passes.
- [x] `qwen4` starts, reports healthy, and answers a completion through the router.
- [x] The VRAM figure after load is recorded here.
- [x] [llm/init.md](../../llm/init.md), [docs/init.md](../../init.md), [adrs/init.md](../../../adrs/init.md) and the demo map carry the new fact.

## Verification recorded

The container was created from `deploy/llm/docker-compose.yaml` by `podman compose up -d` and reports `Up (healthy)`.

| Check | Result |
|---|---|
| `make doctor` | `doctor: ok` |
| `qwen4` health | `Up About a minute (healthy)` |
| VRAM after load | 28861 MiB of 32768 |
| Flags applied | `--ctx-size 524288`, `--parallel 1`, `-fa on`, `-ctk q4_0`, `-ctv q4_0` |
| Router round trip | `content: 'OK'`, 20 completion tokens, 35.99 t/s |
| Generation, 400-token prompt | 27.5 / 30.3 / 35.7 t/s, three runs |
| Needle in haystack, 10446 prompt tokens | code returned verbatim, 25.17 t/s |
| Model file sizes vs Hugging Face `Content-Length` | all four byte-exact |

Compose service names are `qwen4` and `litellm-proxy`; container names are `qwen4` and `litellm-proxy-server`. No `ports:` entry was added for `qwen4`.

Not run: a consumer test of `rag/chat` and owl chat against the new answers, and a load test at the full 524288 depth.
