# audio

A recording becomes a chronological chat of phrases. A voice note is recognized while the person is speaking. Speakers start as numbers. A nick exists only after the owner assigns it. The namespace was moved in from the repository `ASR-Service` by [US-18](../user_stories/us-18-audio-namespace/init.md); the decision is [ADR-0012](../../adrs/12-audio-namespace.md). Mongo, MinIO and RabbitMQ are the [common](../common/init.md) services this compose uses.

[docker-compose.yaml](../../deploy/audio/docker-compose.yaml) does not define `diarizer` (container `audio-diarizer`) or `asr-worker` (container `audio-asr-worker`), and it does not request a GPU for them. What each worker does stays on this page. The contract for those two workers is [US-26](../user_stories/us-26-models-namespace/init.md). This detach is not the cutover. [US-31](../user_stories/us-31-models-stand-up/init.md) is. `audio-api` joins `models_network` (`external: true`) beside the networks it already uses and waits ([US-32](../user_stories/us-32-models-consumers/init.md)). It does not gain a start or stop call. This compose does not call the diarizer. `ASR_STREAM_URL` stays `ws://asr-worker:8020/v1/stream`. [ADR-0021](../../adrs/21-models-cutover.md) dropped aliases, so `asr-worker` does not resolve to container `audio-asr-worker`. That DNS mismatch stays open. The Redis GPU lease those workers used is not set on a remaining service.

## Services

| Service | Code | Role in the block | Does not |
|---|---|---|---|
| `audio-api` | `audio-api` | The HTTP and WebSocket API. Upload, phrases, Range audio, voice notes, nicks, the voice index. | Run a model, check a role, verify a JWT |
| `frontend` | `frontend` | The Vite React UI, served by nginx. Shell and calls: [frontend/design.md](frontend/design.md). | Hold a session, call anything but its own origin |
| `qdrant` | — | Qdrant `v1.13.4`, collection `audio_voices`. | Leave `audio_internal`, join `common_network` |

`diarizer` consumes diarization and embedding messages. It writes `norm.wav`, speaker rows, and the note embedding. The speaker-embedding weights stay in that process. `asr-worker` consumes transcription messages and the note PCM stream. It writes phrase text. Neither serves a public route or reads an identity header. This compose does not start either container.

Endpoint behaviour is still owned by `../ASR-Service/docs/backend/audio-api/api.md`. This page does not copy it.

## Schema

`A -->|label| B` reads: A calls B; the label is the call. Rounded boxes run from this namespace; square boxes are neighbours.

```mermaid
flowchart TB
  B(["Browser"])

  subgraph PUB["audio_network"]
    API(["audio-api :8000"])
    FE(["frontend :80"])
  end

  subgraph INT["audio_internal"]
    QD[("qdrant :6333")]
  end

  subgraph NE["auth-gateway owns - audio_network"]
    G["Gateway"]
  end

  subgraph CM["common namespace - common_network"]
    MG[("mongo :27017")]
    MN[("minio :9000")]
    RQ[("rabbit :5672")]
  end

  ASR["asr-worker:8020"]

  B -->|"TLS 443, one cookie on .filenkov.store"| G
  G -->|"/health and /api/**, identity v1"| API
  G -->|"other paths, session"| FE
  API -->|"PCM stream"| ASR
  API -->|"search, upsert"| QD
  API -->|"row"| MG
  API -->|"object"| MN
  API -->|"publish"| RQ
```

`audio-api` also joins `audio_internal`, `common_network`, and `models_network`. `frontend` is only on `audio_network`. `qdrant` is only on `audio_internal`. `asr-worker` is not a service in this compose. The PCM URL is still `ws://asr-worker:8020/v1/stream`. That host is not container `audio-asr-worker`.

## Networks

| Network | Why | Source |
|---|---|---|
| `audio_network` (external to the gateway) | The gateway reaches `audio-api:8000` and `frontend:80` by those names. | [ADR-0012](../../adrs/12-audio-namespace.md), [upstreams](../auth-gateway/external-contracts/upstreams.md) |
| `audio_internal` | `audio-api` to `qdrant:6333`. This compose does not start `asr-worker`. | [ADR-0012](../../adrs/12-audio-namespace.md), [deploy/audio](../../deploy/audio/docker-compose.yaml) |
| `common_network` (external) | Mongo `mongo:27017` database `audio`, MinIO `minio:9000` bucket `audio`, RabbitMQ `rabbit:5672`. No remaining service sets the Redis GPU lease. | [common](../common/init.md), [ADR-0008](../../adrs/8-common-data-services.md) |
| `models_network` (external) | `audio-api` waits for DNS. This compose does not start `asr-worker`. | [US-32](../user_stories/us-32-models-consumers/init.md), [US-26](../user_stories/us-26-models-namespace/init.md) |

No container publishes a host port. Compose service names in this file are `audio-api`, `frontend`, and `qdrant`. Gateway upstream strings stay `audio-api:8000` and `frontend:80`. Container names are `audio-audio-api`, `audio-frontend`, and `audio-qdrant`. This file does not start `audio-diarizer` or `audio-asr-worker`.

The Qdrant volume is `audio_ns_qdrant`. It is created empty. It is not the old project volume `audio_qdrant_storage`. This compose does not define `audio_ns_hf`. This namespace does not dump or delete the Mongo database `audio` or the MinIO bucket `audio`.

This compose does not set `HF_TOKEN`. It does not pass the namespace env file into `audio-api`.

## Identity this block consumes

The gateway authenticates `audio.filenkov.store` and forwards the caller. `audio-api` reads `X-Auth-Subject` and requires a canonical lower-case UUID (`8-4-4-4-12`; upper-case hex is stored lower-case). A missing subject, a non-UUID, or a request that carries only a pre-v1 user-id header is `401` with `error_code` `IDENTITY_MISSING`. `audio-api` does not read roles. The header set is owned by [identity v1](../auth-gateway/external-contracts/identity-v1.md). The host policy, including `microphone=(self)`, is owned by the gateway config and [upstreams](../auth-gateway/external-contracts/upstreams.md).

`X-Auth-Subject` must be a canonical lower-case UUID because object keys are `u/{uuid}/` and Mongo stores that value as `owner_user_id`. This is the external condition in [US-18](../user_stories/us-18-audio-namespace/init.md) D4, the same kind of condition as [US-16](../user_stories/us-16-rag-namespace/init.md) D6. The edge as it stands writes the Keycloak `sub`, which is not a UUID. This namespace does not change that issuer. Workers keep `owner_user_id` from the queue message.

## Mismatches

The legacy tree `../ASR-Service` is not rewritten. Rows below are what that tree says and what this namespace requires.

| # | Where (legacy file) | Legacy doc says | This namespace requires |
|---|---|---|---|
| 1 | `docs/external_contracts/auth-gateway/route-and-headers.md`, `docs/adrs/ADR-001-gateway-identity-headers.md`, `constitution.md` | The pre-v1 user header is the only user key. The pre-v1 role header is unused for access | `X-Auth-Subject` only ([identity v1](../auth-gateway/external-contracts/identity-v1.md)). No role check in `audio-api` |
| 2 | `docs/external_contracts/auth-gateway/route-and-headers.md` | On 2026-11-01 the host was absent. `/api/*` is `auth: session`. `role_field: global_role`. Shared `Permissions-Policy` blocks the microphone | The gateway config already has the host: `/health` public, `/api/**` is `service(audio, family, admin)`, other paths `session`, `microphone=(self)`. Upstream strings have no `http://` prefix |
| 3 | `docs/external_contracts/auth-gateway/route-and-headers.md` | Rate limit 180 requests per minute per IP | The gateway default in `config.yaml` is 600 per minute. The audio host does not override it. This story does not change that file |
| 4 | `deploy/docker-compose.yml`, `README.md` | Qdrant is on `common_network`. `audio-api` joins `deploy_auth_network` (compose key `auth_network`). Container names are `audio_qdrant`, `audio_api`, `audio_frontend` | `audio_network`, `audio_internal`, `common_network`. `audio-api` also joins `models_network`. Qdrant only on `audio_internal`. Containers `audio-audio-api`, `audio-frontend`, `audio-qdrant`. This compose does not define `diarizer` or `asr-worker` |
| 5 | `deploy/docker-compose.yml`, service `config.py` | `S3_ACCESS_KEY` and `S3_SECRET_KEY` default to a well-known MinIO pair. `RABBITMQ_URL` defaults to a URL with `guest` userinfo | No credential default in committed files. Required keys are empty in `.env.example` and `make doctor` fails while they are empty |
| 6 | `deploy/docker-compose.yml` | Volumes `qdrant_storage` and `hf_home` on the old compose project `audio` | Volume `audio_ns_qdrant`, started empty. This compose does not define `audio_ns_hf`. The old volumes are not mounted |
| 7 | `docs/backend/audio-api/api.md` | Owns the endpoint table, including the pre-v1 header name | Not copied. `src/audio/audio-api/tests/test_api_contract.py` still reads this legacy file, because `docs/backend/audio-api/api.md` does not exist in this repository |

The gateway compose joins `audio_network` as `external: true`, the same attachment as `rag_network` ([ADR-0011](../../adrs/11-gateway-joins-rag-network.md)).

## Pages this detach does not edit

| Where | Still says | This compose |
|---|---|---|
| [ADR-0012](../../adrs/12-audio-namespace.md) | `diarizer` and `asr-worker` are services here, on `audio_internal` and `common_network`, with a Hugging Face volume and a Redis GPU lease | Those services are absent. No GPU device. No `audio_ns_hf`. No GPU lease on a remaining service |
| [ADR-0020](../../adrs/20-models-namespace.md) | Points at this compose as where `diarizer` and `asr-worker` are defined | They are not defined here. The contract is [US-26](../user_stories/us-26-models-namespace/init.md) |
| [docs/init.md](../init.md) | `audio: audio-api, diarizer, asr-worker, frontend, qdrant` | This compose defines `audio-api`, `frontend`, `qdrant` |
| [images.md](../images.md) | Image names include `audio/diarizer` and `audio/asr-worker` | This compose does not build those images |
| [Makefile](../../deploy/audio/Makefile) | `SERVICES`, `BUILT_SERVICES`, `IMAGE_REPOS`, and `test` still name both workers. `REQUIRED_ENV` includes `HF_TOKEN`. The header still says this file creates the weight volume | Compose does not define those services, does not interpolate `HF_TOKEN`, and does not define `audio_ns_hf` |
| [.env.example](../../deploy/audio/.env.example) | GPU worker keys, including `HF_TOKEN` and `GPU_LEASE_URL` | Compose does not interpolate those keys. `ASR_STREAM_URL` in that example matches this compose |

## What this page does not own

- The page shell and its calls: [frontend/design.md](frontend/design.md).
- A service's endpoints: the legacy `docs/backend/audio-api/api.md` until this namespace has its own API contract page.
- Where a request enters: [docs/init.md](../init.md), [upstreams](../auth-gateway/external-contracts/upstreams.md).
- The header names: [identity v1](../auth-gateway/external-contracts/identity-v1.md).
- The models-namespace contract: [US-26](../user_stories/us-26-models-namespace/init.md).
- The cutover: [US-31](../user_stories/us-31-models-stand-up/init.md).
