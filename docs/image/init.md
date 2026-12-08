# image

The image product: a workspace that generates pictures. Three processes, one codebase, one published image. The namespace was moved in from `qwen-image-service` by [US-22](../user_stories/us-22-image-tree/init.md); the decision is [ADR-0019](../../adrs/19-image-namespace.md). Mongo, MinIO and RabbitMQ are the [common](../common/init.md) services. `qwen-inference` stays outside this block.

## Services

| Service | Process | Role in the block | Joins |
|---|---|---|---|
| `qwen-image` | gunicorn `wsgi:app` :8000 | The only inbound HTTP process | `image_network`, `common_network`, `models_network` |
| `qimg-processor` | `python -m qimg.processor` | Reads the intake queue and publishes gen | `common_network` |
| `qimg-orchestrator` | `python -m qimg.orchestrator` | Claims a task and calls the model | `common_network`, `models_network` |

Code is `src/image/qwen-image/`. Deploy is `deploy/image/`. The image repository is owned by [images.md](../images.md) and [ADR-0010](../../adrs/10-published-images.md). The old tree was removed. The running app is the source of the behaviour already described on this page. No container publishes a host port.

## Schema

`A -->|label| B` reads: A calls B; the label is the call. A dashed edge is a process this repository does not run. Rounded boxes run from this namespace; square boxes are neighbours.

```mermaid
flowchart TB
  B(["Browser"])

  subgraph HOP["gateway hop - image_network"]
    G["Gateway"]
  end

  subgraph IMG["image_network"]
    WEB(["qwen-image :8000"])
  end

  PR(["qimg-processor"])
  OR(["qimg-orchestrator"])

  subgraph CM["common namespace - common_network"]
    MG[("mongo :27017")]
    MN[("minio :9000")]
    RQ[("rabbit :5672")]
  end

  subgraph MD["client path - models_network"]
    INF["qwen-inference :8010"]
  end

  B -->|"TLS 443"| G
  G -->|"qwen-image:8000"| WEB
  WEB -->|"row"| MG
  WEB -->|"object"| MN
  WEB -->|"publish intake"| RQ
  PR -->|"consume intake, publish gen"| RQ
  PR -->|"row"| MG
  OR -->|"consume gen"| RQ
  OR -->|"row"| MG
  OR -->|"object"| MN
  OR -.->|"qwen-inference:8010"| INF
```

`qwen-image` also joins `common_network` and `models_network`. `qimg-processor` is only on `common_network`. `qimg-orchestrator` also joins `models_network`. The dashed edge leaves the image block: `qwen-inference` is a Switch-Service process in `../Common/models/services/inference`.

The gateway compose declares `image_network` as `external: true`, and the gateway service joins it. [gateway/init.md](../auth-gateway/gateway/init.md) says that hop is `image_network`, created here, and that the gateway does not join `models_network`.

## Networks

| Network | Why | Source |
|---|---|---|
| `image_network` | Created here. The hop to `qwen-image:8000`. | [ADR-0019](../../adrs/19-image-namespace.md) |
| `common_network` (external) | Mongo, MinIO, RabbitMQ. `rabbit` is the alias of `rabbitmq`. | [common](../common/init.md), [ADR-0008](../../adrs/8-common-data-services.md) |
| `models_network` (external) | Client path only, so `qwen-inference:8010` resolves. This namespace does not start that process. | [ADR-0019](../../adrs/19-image-namespace.md) |

## Identity

The old tree was removed. The running app reads `X-Auth-Subject` as written, with no UUID check. A missing subject, or only `X-Auth-User-Id`, is `400` `{"error": "A user id is required"}`. A non-UUID subject is accepted. Header names are owned by [identity v1](../auth-gateway/external-contracts/identity-v1.md).

## What this page does not own

- The host row and the upstream table: [upstreams](../auth-gateway/external-contracts/upstreams.md) names `qwen-image:8000` on `image_network` and links this page.
- Where a request enters: [docs/init.md](../init.md) and [gateway](../auth-gateway/gateway/init.md).
- Shared service names and ports: [common](../common/init.md).
