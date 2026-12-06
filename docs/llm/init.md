# llm

The chat model tandem. One llama.cpp server holds the weights, one LiteLLM router in front of it answers OpenAI-compatible calls. The namespace decision is [ADR-0013](../../adrs/13-llm-namespace.md); the model swap is [ADR-0017](../../adrs/17-qwen4-replaces-qwen38.md). Both services join `common_network`; the namespace creates no network.

## Services

| Service | Container | DNS name | Port | Host publish | State |
|---|---|---|---|---|---|
| `qwen4` | `qwen4` | `qwen4` | 4001 | no | bind `/media/aleksey/HardDisk/gguf_models:/models`, read-only |
| `litellm-proxy` | `litellm-proxy-server` | `litellm-proxy-server` | 4000 | `127.0.0.1:4000` only, for the proxy's `lite-llm.` forward | `db_litellm` in the `common` Postgres |

The server image is `ghcr.io/ggml-org/llama.cpp:server-cuda12` and takes the whole card (`nvidia.com/gpu=all`, `-ngl -1`). The router image is `ghcr.io/berriai/litellm:main-latest` and reads [config.yaml](../../deploy/llm/config.yaml).

## The model

`Qwen4-35B-A3B`, quant `UD-Q4_K_M` from `unsloth/Qwen4-35B-A3B-GGUF`, Apache-2.0. A vision MoE: 35B parameters with 3B active.

A Qwen4 quant in that repository is two shards. Shard 1 of 2 holds the model, 23.66 GB. Shard 2 of 2 holds only the per-layer n-gram table (`per_layer_token_embd`, 128 x 160 M), 11.52 GB, and the `engram/` directory holds that same table at other precisions. `Qwen4-35B-A3B-engram-IQ4_NL.gguf_file` is the table the quant already ships, saved as slot 2 of 2 under the quant's file name.

| File | Size | Role |
|---|---|---|
| `UD-Q4_K_M/Qwen4-35B-A3B-UD-Q4_K_M-00001-of-00002.gguf` | 23.66 GB | weights, on the card |
| `UD-Q4_K_M/Qwen4-35B-A3B-UD-Q4_K_M-00002-of-00002.gguf` | 11.52 GB | n-gram table, in system RAM |
| `mmproj-F16.gguf` | 0.90 GB | vision projector |
| `MTP/mtp-Qwen4-35B-A3B-Q8_0.gguf` | 2.01 GB | MTP draft, on disk, not loaded |

`--override-tensor per_layer_token_embd=CPU` keeps the table out of VRAM: the card holds 23.66 GB of weights plus KV cache, not 35.18 GB. Moving the table to RAM costs host RAM, not throughput, because it is read per token.

The serving flags are [ADR-0018](../../adrs/18-qwen4-context-and-kv.md): 524288 context, `--parallel 1`, `-fa on`, `-ctk q4_0 -ctv q4_0`. The hybrid architecture puts attention in 10 of 41 layers, so the KV cache costs 5 KiB per token at `q4_0` and the whole 524288 depth takes 2.7 GB. That configuration uses 28861 MiB of the card and answers at about 30 t/s.

`--reasoning` is not set, so the server keeps the model's default: thinking on, `reasoning_effort=high`. A consumer that wants no thoughts passes `reasoning_effort=off` per request. Passing it at server start does not work: the chat template raises `Conflicting thinking settings` on every request that asks for no thinking, and the request fails with a 500.

The router holds keep-alive connections to `qwen4:4001` and does not re-resolve the name when the server is recreated: restart `litellm-proxy-server` after any `qwen4` recreation, or every completion fails with a 500 `Connection error` while the server is healthy. The failure and its diagnosis are in [ADR-0018](../../adrs/18-qwen4-context-and-kv.md).

The server serves text and images. The vision projector is `mmproj-F16.gguf`, a `qwen3vl_merger` CLIP encoder with 27 blocks and 768 px input; there is no audio encoder, so speech needs the `audio` namespace's ASR in front of it. Video is sent as `video_url` in the API and has no separate encoder: the request carries frames. `--image-max-tokens` is unset, so an image is capped at 2116 tokens, below the 4096 the model supports.

`config.yaml` maps a public model name to a server. The router resolves each `api_base` on `common_network`, so the name in that file has to be a container name on that network. `qwen3.6` names `qwen36:4002`; no such container runs, so that model group fails with a connection error until one joins the network.

## Env

[`.env`](../../deploy/llm/.env.example) carries `LLM_API_KEY`, `LITELLM_MASTER_KEY`, `UI_USERNAME`, `UI_PASSWORD`, `DATABASE_URL`, `STORE_MODEL_IN_DB`. Both services read `LLM_API_KEY`: llama.cpp as `--api-key`, the router through `os.environ/LLM_API_KEY`. The key is not in `config.yaml`.

`make doctor` in `deploy/llm/` fails when `LLM_API_KEY`, `LITELLM_MASTER_KEY` or `DATABASE_URL` is empty, or when the compose file does not parse.

## Network reach

The router and the server both join `common_network`, and nothing else. The router reaches the server as `qwen4:4001`. Every LLM consumer in the system — products and the gateway's owl chat — calls the router as `litellm-proxy-server:4000` on `common_network`; provider keys (DeepSeek included) live in the router's config, not with the caller. The old direct `qwen38:4001` upstream and the `llm.filenkov.store` host route are removed from the gateway: one entry point per meaning. `llm_network` is not joined: it was the old script's private bridge and carries no member.

## Schema

```mermaid
flowchart TB
  subgraph CM["common namespace - common_network"]
    PG[("postgres :5432")]
    LR["litellm-proxy-server :4000"]
    QS["qwen4 :4001<br/>llama.cpp"]
  end

  GW["auth-gateway"]
  PR["edge proxy"]
  RC["rag chat"]

  GW -->|"OpenAI chat"| LR
  RC -->|"chat/completions"| LR
  LR -->|"api_base qwen4:4001"| QS
  LR -->|"db_litellm"| PG
  PR -->|"lite-llm.filenkov.store"| LR
```
