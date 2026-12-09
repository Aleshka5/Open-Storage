# image

The image product: a workspace that generates pictures. Three processes, one codebase, one published image. The namespace was moved in from `qwen-image-service` by [US-22](../user_stories/us-22-image-tree/init.md); the decision is [ADR-0019](../../adrs/19-image-namespace.md). Mongo, MinIO and RabbitMQ are the [common](../common/init.md) services. `qwen-inference` stays outside this block. The client hop is [US-32](../user_stories/us-32-models-consumers/init.md).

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

`qwen-image` also joins `common_network` and `models_network`. `qimg-processor` is only on `common_network`. `qimg-orchestrator` also joins `models_network`. The dashed edge leaves the image block. This namespace does not start the model process. The only image-generation model process this system starts is `qwen-inference`, via the [models catalogue](../models/init.md). The decision is [ADR-0022](../../adrs/22-image-monolith-only.md). [US-30](../user_stories/us-30-detach-image-models/init.md) is the detach, not the cutover. `image-vae` (`qwen-vae`) and `image-dit` (`qwen-dit`) stay out of this namespace.

This page names `qwen-inference:8010`. The key `INFERENCE_URL` is set in [deploy/image](../../deploy/image/docker-compose.yaml). [ADR-0019](../../adrs/19-image-namespace.md) still says Switch-Service starts `qwen-inference` from `../Common/models/services/inference`.

The gateway compose declares `image_network` as `external: true`, and the gateway service joins it. That hop stays `image_network`. The gateway also joins `models_network` so owl chat can resolve `litellm-proxy-server` ([US-32](../user_stories/us-32-models-consumers/init.md)). It does not join `common_network` and it does not start a model. `qwen-image` and `qimg-orchestrator` stay on `models_network` beside their other networks. `qimg-processor` does not join it. `INFERENCE_URL` stays `http://qwen-inference:8010`. That host is the container name. Switch starts it ([ADR-0021](../../adrs/21-models-cutover.md)). [US-26](../user_stories/us-26-models-namespace/init.md) is the namespace contract.

## Networks

| Network | Why | Source |
|---|---|---|
| `image_network` | Created here. The hop to `qwen-image:8000`. | [ADR-0019](../../adrs/19-image-namespace.md) |
| `common_network` (external) | Mongo, MinIO, RabbitMQ. `rabbit` is the alias of `rabbitmq`. | [common](../common/init.md), [ADR-0008](../../adrs/8-common-data-services.md) |
| `models_network` (external) | `qwen-image` and `qimg-orchestrator` wait for `qwen-inference:8010`. `qimg-processor` does not join. This namespace does not start that process. | [US-32](../user_stories/us-32-models-consumers/init.md), [US-26](../user_stories/us-26-models-namespace/init.md), [ADR-0019](../../adrs/19-image-namespace.md) |

## Identity

The old tree was removed. The running app reads `X-Auth-Subject` as written, with no UUID check. A missing subject, or only `X-Auth-User-Id`, is `400` `{"error": "A user id is required"}`. A non-UUID subject is accepted. Header names are owned by [identity v1](../auth-gateway/external-contracts/identity-v1.md).

## What this page does not own

- The host row and the upstream table: [upstreams](../auth-gateway/external-contracts/upstreams.md) names `qwen-image:8000` on `image_network` and links this page.
- Where a request enters: [docs/init.md](../init.md) and [gateway](../auth-gateway/gateway/init.md).
- Shared service names and ports: [common](../common/init.md).
