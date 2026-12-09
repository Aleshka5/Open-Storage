# llm

[docker-compose.yaml](../../deploy/llm/docker-compose.yaml) does not define the llama.cpp server or the LiteLLM router. `qwen4` is an inference runtime Switch starts. `litellm-proxy` (container `litellm-proxy-server`) is a compose service in [deploy/models](../../deploy/models/docker-compose.yaml). Switch does not start or stop it. The contract is [US-26](../user_stories/us-26-models-namespace/init.md) and [ADR-0021](../../adrs/21-models-cutover.md). This detach is not the cutover. [US-31](../user_stories/us-31-models-stand-up/init.md) is.

[ADR-0013](../../adrs/13-llm-namespace.md) and [ADR-0017](../../adrs/17-qwen4-replaces-qwen38.md) still record the tandem this namespace shipped. They are not revoked. [docs/init.md](../init.md) still lists both processes under `llm`. [ADR-0020](../../adrs/20-models-namespace.md) still points at this compose as where `qwen4` is defined. Those pages were not edited with this detach.

Catalogue id `llm` still names `qwen38`. That name is not the process removed from this compose.

## Router URL

Consumers keep `litellm-proxy-server:4000`. The gateway's owl chat and `rag` `chat` call that name. Both join `models_network` and wait ([US-32](../user_stories/us-32-models-consumers/init.md)). The name matches the container. Runtime behaviour is [US-26](../user_stories/us-26-models-namespace/init.md). Provider keys (DeepSeek included) live in the router config, not with the caller. The old direct `qwen38:4001` upstream and the `llm.filenkov.store` host route are removed from the gateway: one entry point per meaning.

## The model

The quant, the serving flags, and `db_litellm` stay recorded here. This compose does not run the server or the router.

`Qwen4-35B-A3B`, quant `UD-Q4_K_M` from `unsloth/Qwen4-35B-A3B-GGUF`, Apache-2.0. A vision MoE: 35B parameters with 3B active. The swap is [ADR-0017](../../adrs/17-qwen4-replaces-qwen38.md).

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

The router holds keep-alive connections to `qwen4:4001` and does not re-resolve the name when the server is recreated: restart `litellm-proxy-server` after any `qwen4` recreation, or every completion fails with a 500 `Connection error` while the server is healthy. The failure and its diagnosis are in [ADR-0018](../../adrs/18-qwen4-context-and-kv.md). This compose does not start either process.

The server serves text and images. The vision projector is `mmproj-F16.gguf`, a `qwen3vl_merger` CLIP encoder with 27 blocks and 768 px input; there is no audio encoder, so speech needs the `audio` namespace's ASR in front of it. Video is sent as `video_url` in the API and has no separate encoder: the request carries frames. `--image-max-tokens` is unset, so an image is capped at 2116 tokens, below the 4096 the model supports.

[config.yaml](../../deploy/llm/config.yaml) remains beside the compose file. This compose does not mount it. It maps a public model name to a server and names `qwen4:4001`. `qwen3.6` names `qwen36:4002`; no such container is defined in this file.

`db_litellm` stays in the `common` Postgres. [`.env.example`](../../deploy/llm/.env.example) still names `DATABASE_URL` for that database, plus `LLM_API_KEY`, `LITELLM_MASTER_KEY`, `UI_USERNAME`, `UI_PASSWORD`, and `STORE_MODEL_IN_DB`. This compose does not interpolate those keys. `make doctor` in `deploy/llm/` still fails when `LLM_API_KEY`, `LITELLM_MASTER_KEY`, or `DATABASE_URL` is empty, or when the compose file does not parse. That check is the Makefile, which this change does not edit.

## Schema

```mermaid
flowchart TB
  subgraph LLM["llm compose"]
    EMPTY["no qwen4<br/>no litellm-proxy"]
  end

  GW["auth-gateway"]
  RC["rag chat"]
  URL["litellm-proxy-server:4000<br/>models_network"]

  GW -->|"OpenAI chat"| URL
  RC -->|"chat/completions"| URL
```
