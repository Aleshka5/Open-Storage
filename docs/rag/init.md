# rag

Retrieval-augmented chat over a user's own documents: upload, OCR, chunk, embed, index, ask. The namespace was moved in from the repository `RAG-Chat` by [US-16](../user_stories/us-16-rag-namespace/init.md); the decision is [ADR-0009](../../adrs/9-rag-namespace.md). Mongo, MinIO and RabbitMQ are the [common](../common/init.md) services.

[docker-compose.yaml](../../deploy/rag/docker-compose.yaml) does not define OCR or embedding. Compose service `ocr` (container `rag-ocr`) and compose service `embedding` (container `rag-embedding`) are not started here. Text `POST /embed` and photo `POST /embed/image` both leave with that one embedding process. `POST /ocr` leaves with `rag-ocr`. The call contract stays [external contract](external-contract.md). Where the processes go is [US-26](../user_stories/us-26-models-namespace/init.md). This detach is not the cutover. [US-31](../user_stories/us-31-models-stand-up/init.md) is.

`processor` keeps `EMBEDDING_URL` `http://embedding:8091` and `OCR_URL` `http://ocr:8090`. `chat` keeps `EMBEDDING_URL` `http://embedding:8091`. `processor` and `chat` join `models_network` (`external: true`) beside `rag_internal` and `common_network` and wait ([US-32](../user_stories/us-32-models-consumers/init.md)). This compose does not start a model. [ADR-0021](../../adrs/21-models-cutover.md) dropped aliases, so `embedding` and `ocr` do not resolve to containers `rag-embedding` and `rag-ocr`. That DNS mismatch stays open. Runtime behaviour is [US-26](../user_stories/us-26-models-namespace/init.md). Photo `POST /embed/image` is the rag route on `rag-embedding`.

## Services

| Service | Code | Role in the block | Does not |
|---|---|---|---|
| `rag-edge` | `rag-edge` | The one inbound path. Splits `/api/files` to the file collector, `/api/chats` to chat, everything else to the frontend. Streams SSE unbuffered. | Own a user, store a document, verify a JWT |
| `file-collector` | `file-collector` | Upload, list, content, delete. Writes the object to the `storage` bucket and the row to Mongo, then emits an event. | OCR, chunk, embed |
| `processor` | `processor` | Consumes the document event: extract text, OCR a scan, chunk, embed, upsert into Qdrant, mark `ready`. | Serve HTTP, decide identity |
| `deletion-worker` | `deletion-worker` | Consumes the delete event: Qdrant points, the object, the rows. | Serve HTTP |
| `chat` | `chat` | Retrieve, call the model, stream SSE, keep the chat. `GET /api/chats/image-search` also lives here. | Write or delete a document |
| `frontend` | `frontend` | The Vite React UI, served by nginx. Shell and theme: [frontend design](frontend/design.md). | Hold a session, call anything but its own origin |
| `rag-qdrant` | — | Qdrant `v1.13.4`, two collections (`QDRANT_COLLECTION`, `QDRANT_IMAGES_COLLECTION`). | Leave this namespace |

## Schema

`A -->|label| B` reads: A calls B; the label is the call. Rounded boxes run from this namespace; square boxes are neighbours.

```mermaid
flowchart TB
  B(["Browser"])

  subgraph NS["rag namespace - rag_network, rag_internal"]
    E(["rag-edge :8080"])
    FC(["file-collector :8081"])
    PR(["processor"])
    DW(["deletion-worker"])
    CH(["chat :8082"])
    FE(["frontend :3000"])
    QD[("rag-qdrant :6333")]
  end

  subgraph NE["auth-gateway owns - rag_network"]
    G["Gateway"]
  end

  subgraph CM["common namespace - common_network"]
    MG[("mongo :27017")]
    MN[("minio :9000")]
    RQ[("rabbit :5672")]
  end

  LLM["OpenAI-compatible model"]
  EM["embedding:8091<br/>not started here"]
  OC["ocr:8090<br/>not started here"]

  B -->|"TLS 443, one cookie on .filenkov.store"| G
  G -->|"proxy, port 8080, identity v1 headers"| E
  E -->|"/api/files"| FC
  E -->|"/api/chats"| CH
  E -->|"everything else"| FE
  PR -->|"POST /embed, POST /embed/image"| EM
  CH -->|"POST /embed"| EM
  PR -->|"POST /ocr"| OC
  PR -->|"upsert"| QD
  DW -->|"delete points"| QD
  CH -->|"search"| QD
  CH -->|"stream"| LLM
  FC -->|"row, event"| MG
  FC -->|"PUT object"| MN
  FC -->|"publish"| RQ
  PR -->|"consume"| RQ
  DW -->|"consume"| RQ
```

## Networks

| Network | Why | Source |
|---|---|---|
| `rag_network` | The edge hop: the gateway reaches `rag-edge:8080` by name and it is the only inbound path. The services trust identity v1 headers only under this condition. Created by this namespace. | [ADR-0009](../../adrs/9-rag-namespace.md), [identity v1](../auth-gateway/external-contracts/identity-v1.md) |
| `rag_internal` | Service-to-service inside the stack: edge to collector, chat, frontend; processor, deletion-worker, and chat to Qdrant. Not reachable from outside. This compose does not attach `ocr` or `embedding`. | [ADR-0009](../../adrs/9-rag-namespace.md) |
| `common_network` (external) | Mongo `mongo:27017`, MinIO `minio:9000`, RabbitMQ `rabbit:5672`. Joined by file-collector, processor, deletion-worker and chat. | [common](../common/init.md), [ADR-0008](../../adrs/8-common-data-services.md) |
| `models_network` (external) | `processor` and `chat` wait for DNS. This compose does not start a runtime. | [US-32](../user_stories/us-32-models-consumers/init.md), [US-26](../user_stories/us-26-models-namespace/init.md) |

No container publishes a host port. `processor` and `chat` join `models_network`. No other container in this file does. No container joins `llm_network`.

The gateway side of the edge hop is declared in `deploy/auth-gateway/docker-compose.yaml` under the same name, `rag_network`, `external: true`: the gateway joins the network this namespace creates. Until `rag-rag-edge` runs on it, `GET https://rag.filenkov.store/health` answers `502 {"error":"bad_gateway"}` because the upstream does not exist yet; that is the expected answer for a host whose upstream is not up, not a mismatch. The decision is [ADR-0011](../../adrs/11-gateway-joins-rag-network.md).

## Identity this block consumes

The gateway authenticates `rag.filenkov.store` and forwards the request with the caller attached. The edge and every service behind it read `X-Auth-Subject` as the user key and `X-Auth-Roles` for the role family `svc:rag:{admin,family,blocked}`. The header set, the strip list and the header-trust condition are owned by [identity v1](../auth-gateway/external-contracts/identity-v1.md); the host, upstream and policy by [upstreams](../auth-gateway/external-contracts/upstreams.md) and the gateway config.

`X-Auth-Subject` must be a canonical lower-case UUID and stable per person, because `user_id` in Mongo and in Qdrant is that value. This is the external condition recorded in [US-16](../user_stories/us-16-rag-namespace/init.md) D6. The gateway writes `sub` from the verified token unchanged (`oidc/verifier.go`), and a Keycloak realm created from `src/auth-gateway/idp/realm.json` issues a random UUID as `sub`, so the condition holds on a realm built from that file and not on one whose users were migrated from another idp. `rag_common/auth.py` accepts any UUID text and rejects everything else with `401`.

## Mismatches

This compose does not start `rag-ocr` or `rag-embedding`. These still describe them as running here:

- [ADR-0009](../../adrs/9-rag-namespace.md) places OCR and embedding in this namespace on `rag_internal`.
- [ADR-0020](../../adrs/20-models-namespace.md) still points at this compose for containers `rag-ocr` and `rag-embedding`.
- [docs/init.md](../init.md) still lists `embedding` and `ocr` under `rag`.
- [README](README.md) still counts `rag-embedding` and `rag-ocr` among the nine containers.
- [external contract](external-contract.md) still reaches `embedding:8091` and `ocr:8090` on `rag_internal`. The route rows stay there.
- [Makefile](../../deploy/rag/Makefile) `IMAGE_REPOS` matches this compose. `test` still runs `embedding` and `ocr`. Those images are published by `publish-ocr-embedding` ([ADR-0023](../../adrs/23-cuda-image-tag.md)) and are not started here. `up` is `compose up -d` with no service list, so it follows this compose file.
- `deploy/rag/.env.example` still lists `EMBEDDING_PORT`, `EMBEDDING_GGUF`, `EMBEDDING_MMPROJ`, `EMBEDDING_CONTEXT`, `EMBEDDING_MAX_IMAGES`, `EMBEDDING_MAX_IMAGE_BYTES`, `OCR_PORT`, `OCR_MODEL`, and `HF_TOKEN`. This compose no longer interpolates them. The compose sets `EMBEDDING_URL` and `OCR_URL` as literals; it does not read those two keys from the env file.

The legacy tree `~/projects/RAG-Chat` is written against a different identity: `docs/gateway.md` there states that the gateway injects `X-Auth-User-Id` and `X-Auth-Role` (value `global_role`), and `file-collector`'s README says the same. Identity v1 injects `X-Auth-Subject` and `X-Auth-Roles`. The rows below are what the legacy tree says and does, and what this namespace requires.

| # | Where (legacy file) | Legacy doc says | Code does | This namespace requires |
|---|---|---|---|---|
| 1 | `docs/gateway.md`, `services/file-collector/README.md`, `services/chat/README.md` | `X-Auth-User-Id` is the only user key; `X-Auth-Role: BLOCKED` is `403` | `rag_common/auth.py`, `chat/auth.py` read exactly those two | `X-Auth-Subject`, `X-Auth-Roles` ([identity v1](../auth-gateway/external-contracts/identity-v1.md)) |
| 2 | `docs/gateway.md` | The user id is "the User-Service UUID"; a non-UUID is `401` | `canonical_uuid` refuses anything else | A UUID, from the edge (US-16 D6) |
| 3 | `docs/gateway.md` | The gateway writes the host block into "deploy/gateway.yaml" | That file is not in this repository | [upstreams](../auth-gateway/external-contracts/upstreams.md), gateway `config.yaml` |
| 4 | `docker-compose.yml` | Networks are `rag_internal` and `rag_edge` | Also joins `common_network`, `models_network`, `llm_network` | `rag_network`, `rag_internal`, `common_network`. `processor` and `chat` also join `models_network` |
| 5 | `docker-compose.yml` | MinIO and RabbitMQ are external; Mongo and Qdrant are local | One local `rag-mongo` with the `rag-mongo` alias | Mongo from [common](../common/init.md); Qdrant local as `rag-qdrant` |
| 6 | `AGENTS.md` (legacy) | Says "Auth Gateway and LLM are not moved into this repository" | — | Holds: the move is the code, not the edge |
| 7 | `services/*/node_modules`, `.venv`, `.pytest_cache`, `.ruff_cache` | — | A large amount of it is tracked in the legacy repository | Excluded by `src/rag`'s ignore rules |

## What this page does not own

- A service's behaviour: `rag-edge`, `chat`, and the rest of the table above.
- Endpoints: the old tree's `docs/openapi.yaml` and `docs/api.md` until this namespace's API contract page exists.
- Dependencies and what each must satisfy: [external-contract.md](external-contract.md).
- Where a request enters: [docs/init.md](../init.md), [upstreams](../auth-gateway/external-contracts/upstreams.md).
