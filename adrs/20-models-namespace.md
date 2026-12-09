# ADR-0020 Model runtimes, LiteLLM, and Switch are the models namespace

## Status

Accepted

This decision does not move a container, does not edit a compose file, and does not edit an AS-IS page. The running attachments stay the ones in [llm](../docs/llm/init.md), [rag](../docs/rag/init.md), [audio](../docs/audio/init.md), and [image](../docs/image/init.md).

Where a runtime is defined after the cutover is [ADR-0021](21-models-cutover.md). The product compose does not start inference. The table below is the placement this decision recorded and did not move.

## Decision

One namespace owns the model runtimes, LiteLLM, and Switch: `models`. One env file, one compose file, one network, per [repository layout](../docs/repository-layout.md). Code `src/models/`, deploy `deploy/models/`, docs `docs/models/`. Those directories are not created here. [US-26](../docs/user_stories/us-26-models-namespace/init.md) is this contract. The cutover is [US-31](../docs/user_stories/us-31-models-stand-up/init.md).

| Fact | Value |
|---|---|
| Namespace | `models` |
| Network | `models_network` for every models container. `common_network` only when that container's own env already calls a common data service by DNS. Not `rag_network`, `rag_internal`, `audio_network`, `audio_internal`, `image_network`, `open_network`, or `deploy_auth_network` |
| Orchestrator | Switch, container `switch`. It starts and stops inference runtimes only. It does not start or stop LiteLLM |
| Router | LiteLLM, compose service `litellm-proxy`, container `litellm-proxy-server`. Not a Switch catalogue row |
| Bookkeeping | `db_litellm` in the `common` Postgres. `litellm-proxy-server` joins `common_network` to reach it |

A consumer does not start, stop, or otherwise influence an inference runtime. It waits until the DNS name answers. LiteLLM is not an inference runtime. The compose file starts it, and Switch leaves it alone.

Runtimes, by the names already in this tree and in the Switch catalogue ([services.models-network.yaml](../../Switch-Service/config/services.models-network.yaml)). The "where the name is today" column is the placement this ADR recorded. Live starter and DNS are [ADR-0021](21-models-cutover.md).

| Runtime | Where the name is today | Container |
|---|---|---|
| `qwen4` | [deploy/llm](../deploy/llm/docker-compose.yaml), llama.cpp (`ghcr.io/ggml-org/llama.cpp:server-cuda12`), not vLLM. [ADR-0017](17-qwen4-replaces-qwen38.md) | `qwen4` |
| `ocr` | [deploy/rag](../deploy/rag/docker-compose.yaml) service `ocr`, DNS alias `ocr` | `rag-ocr` |
| `embedding` | same compose, service `embedding`. One process: text `POST /embed` and photo `POST /embed/image` ([rag](../docs/rag/init.md)) | `rag-embedding` |
| `diarizer` | [deploy/audio](../deploy/audio/docker-compose.yaml) service `diarizer`. The speaker embedder stays inside this process ([audio](../docs/audio/init.md)) | `audio-diarizer` |
| `asr-worker` | same compose, service `asr-worker` | `audio-asr-worker` |
| catalogue `image` | not in [deploy/image](../deploy/image/docker-compose.yaml). Called as `INFERENCE_URL` `http://qwen-inference:8010` | `qwen-inference` |
| catalogue `image-embed` | Switch catalogue. Not the rag photo route | `qwen-embed` |

Catalogue id `llm` still names container `qwen38`. That is not a second server. The server this namespace takes is `qwen4`.

Catalogue ids `image-vae` (container `qwen-vae`) and `image-dit` (container `qwen-dit`) stay out.

[US-27](../docs/user_stories/us-27-detach-llm/init.md) through [US-30](../docs/user_stories/us-30-detach-image-models/init.md) detach owners. They are not the cutover. [US-31](../docs/user_stories/us-31-models-stand-up/init.md) is, and it waits until all four have landed.

[ADR-0013](13-llm-namespace.md) put `qwen4` and `litellm-proxy-server` on `common_network` and rejected `models_network` because that network belonged to Switch-Service. [ADR-0009](9-rag-namespace.md) rejected OCR and embedding on `models_network` for the same reason. The new argument is that `models_network` becomes this namespace's own network, and Switch moves in with the runtimes. Those two ADRs stay the record of the stacks they shipped. This decision does not edit them.

[image/init.md](../docs/image/init.md) names `qwen-inference:8010` and leaves that process outside the image block. The key `INFERENCE_URL` is set in [deploy/image/docker-compose.yaml](../deploy/image/docker-compose.yaml), not on that page. [docs/init.md](../docs/init.md) has no `models` namespace. None of those pages is edited here.

## Rejected

Joining `common_network` from a container whose env does not already call a common data service. Joining a consumer network. A third network. A consumer that starts or stops a model. Treating the four detaches as the live cutover. Bringing `image-vae` or `image-dit` into the namespace. A separate runtime for the speaker embedder inside `audio-diarizer`. Moving a `qwen38` server beside `qwen4`. Serving `qwen4` with vLLM. An admin control ([US-33](../docs/user_stories/us-33-models-admin/init.md)). Creating `src/models/`, `deploy/models/`, `docs/models/`, or a Switch, LiteLLM, or model container in this decision.

## Cost

A models container joins `common_network` only to reach a common data service it already calls. `litellm-proxy-server` joins it for `db_litellm` in the common Postgres. `audio-diarizer` and `asr-worker` join it because their env calls `mongo`, `minio`, `rabbit`, and `redis`. `qwen4`, `ocr`, `embedding`, `qwen-inference`, `qwen-embed`, and `switch` do not call one, so they stay on `models_network` only.

`src/models/`, `deploy/models/`, and `docs/models/` are the layout and do not exist until a later story creates them. Until [US-31](../docs/user_stories/us-31-models-stand-up/init.md), the live containers stay where the current namespace pages and the Switch catalogue put them.

## Risk

Two descriptions were true until the cutover. The running compose files this ADR named followed [ADR-0013](13-llm-namespace.md), [ADR-0009](9-rag-namespace.md), [ADR-0012](12-audio-namespace.md), and [ADR-0019](19-image-namespace.md). This decision names the namespace they move into. Reading it as a change to those compose files is a mistake. After the cutover, [ADR-0021](21-models-cutover.md) is the starter: product compose does not start inference. Catalogue id `llm` still pointed at `qwen38` while this repository ran `qwen4`; the live catalogue id is `qwen4`. `qwen-inference` and `qwen-embed` were still started outside this repository when this ADR shipped. The Postgres path is the `common_network` join on `litellm-proxy-server`, not a third network. A third network still contradicts this decision.
