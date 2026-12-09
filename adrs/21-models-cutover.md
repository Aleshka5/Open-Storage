# ADR-0021 The models cutover is a catalogue, and the compose starts only Switch

## Status

Accepted

## Decision

[ADR-0020](20-models-namespace.md) names the `models` namespace. This decision is how [US-31](../docs/user_stories/us-31-models-stand-up/init.md) cuts over.

- The catalogue [services.yaml](../deploy/models/services.yaml) is the only definition of the inference runtimes. It does not list LiteLLM.
- [docker-compose.yaml](../deploy/models/docker-compose.yaml) starts Switch, container `switch`, and LiteLLM, container `litellm-proxy-server`. Switch does not start or stop LiteLLM.
- Switch stores each new inference runtime as `off`. `make up` starts Switch and LiteLLM, and does not start an inference runtime. The first start of an inference runtime is [US-33](../docs/user_stories/us-33-models-admin/init.md).
- The DNS name is the container name. There is no compose network alias.
- Every models container joins `models_network`. It also joins `common_network` only to reach a common data service its own env already calls. `litellm-proxy-server` joins it for `db_litellm` in the common Postgres. `audio-diarizer` and `asr-worker` join it for `mongo`, `minio`, `rabbit`, and `redis`. No third network.

## Rejected

Defining `qwen4`, `ocr`, `embedding`, `diarizer`, `asr-worker`, `qwen-inference`, or `qwen-embed` as compose services. Putting LiteLLM in the Switch catalogue. DNS aliases that differ from the container name. A third network, or `common_network` on a container that does not already call a common data service.

## Cost

Two sentences in [US-31](../docs/user_stories/us-31-models-stand-up/init.md) are not what this cutover does. The compose does not define the processes in D2, and it is not the first starter of those container names. D2's aliases `ocr`, `embedding`, and `asr-worker` are dropped. The US-31 checkbox for the first starter stays open.

## Risk

A Switch process that loads this catalogue stops a container it manages whose desired state is `off`. Starting this Switch while a live container still uses one of these names is that stop. `db_litellm` is reached by `litellm-proxy-server` on `common_network`. That join is the paid exception, not a third network.
