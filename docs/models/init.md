# models

Every models container joins `models_network`. A models container joins `common_network` only to reach a common data service it already calls. `litellm-proxy-server` joins it for `db_litellm` in the common Postgres. `audio-diarizer` and `asr-worker` join it for `mongo`, `minio`, `rabbit`, and `redis`. `qwen4`, `ocr`, `embedding`, `qwen-inference`, and `switch` do not call one, so they stay on `models_network` only. The decision is [ADR-0021](../../adrs/21-models-cutover.md). The namespace contract is [US-26](../user_stories/us-26-models-namespace/init.md) and [ADR-0020](../../adrs/20-models-namespace.md). This page does not copy their runtime behaviour.

`deploy/models/docker-compose.yaml` starts container `switch` and container `litellm-proxy-server`. Switch does not start or stop LiteLLM. The catalogue [services.yaml](../../deploy/models/services.yaml) defines inference runtimes only. Switch inserts each new inference row as `off`. `make up` does not start an inference runtime. The first start is [US-33](../user_stories/us-33-models-admin/init.md).

## Divergence

[US-31](../user_stories/us-31-models-stand-up/init.md) says the compose defines the processes in D2 and is the first starter of those container names. [US-26](../user_stories/us-26-models-namespace/init.md) keeps DNS aliases `ocr`, `embedding`, and `asr-worker` beside containers `rag-ocr`, `rag-embedding`, and `audio-asr-worker`. [ADR-0021](../../adrs/21-models-cutover.md) chooses otherwise. The catalogue defines the runtimes, the compose starts only Switch, and the DNS name is the container name. Those three consumer hosts are the container names `ocr`, `embedding`, and `asr-worker`. There is no network alias. The US-31 checkbox for the first starter stays open.

[docs/init.md](../init.md) links the consumer hop to [US-32](../user_stories/us-32-models-consumers/init.md) and links this page. Its diagram draws `models` as that hop and still draws the `llm` tandem.

[ADR-0019](../../adrs/19-image-namespace.md) still says Switch-Service starts `qwen-inference` from `../Common/models/services/inference`. This catalogue defines id `image` / `qwen-inference`. This compose does not start it. Image generation here is the monolith only ([ADR-0022](../../adrs/22-image-monolith-only.md)).

## Services

| Catalogue id | Container | Behaviour |
|---|---|---|
| `qwen4` | `qwen4` | llama.cpp, not vLLM. [llm](../llm/init.md) |
| `ocr` | `ocr` | [rag](../rag/init.md). DNS on `models_network` is this container name. `models_network` only |
| `embedding` | `embedding` | Text `POST /embed` and photo `POST /embed/image` on this one process. [rag](../rag/init.md). DNS on `models_network` is this container name. `models_network` only |
| `diarizer` | `audio-diarizer` | [audio](../audio/init.md). The speaker embedder stays in this process. No consumer DNS; the name stays `audio-diarizer`. `models_network` and `common_network` |
| `asr-worker` | `asr-worker` | [audio](../audio/init.md). DNS on `models_network` is this container name. `models_network` and `common_network` |
| `image` | `qwen-inference` | [image](../image/init.md). Monolith only: [ADR-0022](../../adrs/22-image-monolith-only.md) |

The catalogue omits `litellm-proxy`, `qwen38`, `image-vae`, and `image-dit`. `litellm-proxy-server` is the compose service in the same file as Switch. It joins `models_network` and `common_network` for `db_litellm`. [llm](../llm/init.md).

The detached composes recorded no memory claim for `litellm-proxy`, `ocr`, `embedding`, or `diarizer`. Those claims are 0. Where they also set no cgroup limit, Switch still applies its default headroom on top of that 0. `asr-worker` is the exception: a claim of 0 made the limit 2048 MiB and the kernel OOM-killed it while NeMo loaded the model. Its claim is 8192 MiB.

`diarizer` and `asr-worker` still name `mongo`, `minio`, `rabbit`, and `redis` in their env, so those two containers join `common_network`. `litellm-proxy-server` names `postgres` via `DATABASE_URL` and joins `common_network` for `db_litellm`. Switch does not own that container. The Redis GPU lease is not a second switch. No container joins a third network.

## Schema

`switch` and `litellm-proxy-server` are the processes this compose runs. The other boxes are catalogue rows. Switch does not start them, and it does not start LiteLLM.

```mermaid
flowchart TB
  subgraph MN["models_network"]
    SW(["switch"])
    LL(["litellm-proxy-server"])
    Q4["qwen4"]
    OCR["ocr"]
    EM["embedding"]
    DI["audio-diarizer"]
    ASR["asr-worker"]
    QI["qwen-inference"]
  end
  subgraph CN["common_network"]
    PG["postgres"]
    MO["mongo"]
    MI["minio"]
    RB["rabbit"]
    RD["redis"]
  end
  LL --- PG
  DI --- MO
  DI --- MI
  DI --- RB
  DI --- RD
  ASR --- MO
  ASR --- MI
  ASR --- RB
  ASR --- RD
  SW -.-> Q4
  SW -.-> OCR
  SW -.-> EM
  SW -.-> DI
  SW -.-> ASR
  SW -.-> QI
```
