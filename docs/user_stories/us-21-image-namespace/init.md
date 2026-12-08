> **ID:** US-21
> **Status:** TODO
> **Specs:** [identity v1](../../auth-gateway/external-contracts/identity-v1.md), [upstreams](../../auth-gateway/external-contracts/upstreams.md), [ADR-0012](../../../adrs/12-audio-namespace.md), [ADR-0001](../../../adrs/1-one-contract-version.md), [ADR-0008](../../../adrs/8-common-data-services.md), [ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md), [repository layout](../../repository-layout.md), [common](../../common/init.md), [gateway](../../auth-gateway/gateway/init.md), [api contract](../../../../qwen-image-service/docs/api-contract.md)

## Overview

`../qwen-image-service` becomes the `image` namespace of this repository. This story records that decision in an ADR and links it from [adrs/init.md](../../../adrs/init.md) before any file moves. The ADR number is chosen when the file is created.

The tree move is [US-22](../us-22-image-tree/init.md). The identity port is [US-23](../us-23-image-identity/init.md) and is the only product behaviour change. The existing host is attached in [US-24](../us-24-image-host/init.md). The old tree is removed in [US-25](../us-25-image-retire/init.md), after the new namespace answers on `image.filenkov.store`.

What the product does stays in the old tree's `docs/` until [US-22](../us-22-image-tree/init.md) writes `docs/image/init.md`. Endpoint behaviour is owned by the old [api contract](../../../../qwen-image-service/docs/api-contract.md).

## Locked decisions

| # | Decision |
|---|---|
| D1 | Namespace `image`, matching the gateway service `image` and the host `image.filenkov.store`. Code `src/image/`, deploy `deploy/image/`, docs `docs/image/`. One env file, one compose file. The legacy tree is neither a submodule nor a nested checkout. |
| D2 | Three processes from the web image: `qwen-image` (gunicorn `:8000`), `qimg-processor`, `qimg-orchestrator`. The compose service name and `container_name` of the HTTP process stay `qwen-image`, so the gateway upstream string `qwen-image:8000` stays. Worker names stay `qimg-processor` and `qimg-orchestrator`. No host port. |
| D3 | The gateway hop follows [ADR-0012](../../../adrs/12-audio-namespace.md) and [US-18](../us-18-audio-namespace/init.md): this namespace creates `image_network`, and the gateway joins it `external: true`. Audio created `audio_network`. It did not keep the pre-existing `deploy_auth_network`. This story follows that precedent. |
| D4 | Data plane is `common_network` (Mongo, MinIO, RabbitMQ), per [ADR-0008](../../../adrs/8-common-data-services.md) and [common](../../common/init.md). `models_network` is only the client path from `qwen-image` and `qimg-orchestrator` to `qwen-inference`. That process stays in `../Common/models/services/inference`, on port `8010`, started by Switch-Service. It is not in this compose. `llm`/`qwen4` already holds the only GPU ([ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md)). The card is not shared. |
| D5 | Mismatch, recorded and left visible: [`compose.yaml`](../../../../qwen-image-service/compose.yaml) joins external `open_network` for `mongo`, `minio`, and `rabbit`. The old [ADR 0013](../../../../qwen-image-service/docs/adr/0013-workspace-queue-and-common-network.md) and `tests/test_deploy_docs.py` name `common_network`. This repository's data plane is `common_network`. The port joins `common_network`. The old compose file is not edited to hide the disagreement. [gateway/init.md](../../auth-gateway/gateway/init.md) says this repository never joins `models_network` from another namespace, and that `models_network` carries the image upstream. D4 is the exception, and [US-24](../us-24-image-host/init.md) updates that page. |
| D6 | No data migration. At cutover, flush the Mongo database `qimg`, the MinIO bucket `qimg-images`, and in-flight messages on `qimg.intake` and `qimg.gen`. No dump, no restore, and no key rewrite. The new namespace starts empty. [US-22](../us-22-image-tree/init.md) runs that flush when its compose replaces the old processes, after [US-23](../us-23-image-identity/init.md) is in the image that starts. |
| D7 | The owner id is the value the gateway writes in `X-Auth-Subject`. The UUID check is dropped. A missing subject is the app's own `400` `{"error": "A user id is required"}`. A request that sends only `X-Auth-User-Id` does not identify a user. No second header and no `legacy_headers` flag ([ADR-0001](../../../adrs/1-one-contract-version.md)). `X-Auth-Email` and `X-Auth-Name` keep today's uses. The Flask app has no Keycloak client, session, login route, JWT verification, or role check. Roles stay at the gateway. Workers keep `user_id` from the task document. Header trust is the [US-18](../us-18-audio-namespace/init.md) / [US-16](../us-16-rag-namespace/init.md) precedent: it holds while the HTTP process publishes no port and the gateway is the only inbound path. Those two stories required a UUID subject and left the issuer unchanged. This realm's Keycloak `sub` is not a UUID. This story also leaves the issuer unchanged, and drops the UUID check instead of migrating keys. |
| D8 | `../qwen-image-service` stays on disk until [US-25](../us-25-image-retire/init.md). `qwen-inference` is not moved. `POST /api/generated` stays unwired. |

## Goals

- An ADR in `adrs/` states D1–D8, and [adrs/init.md](../../../adrs/init.md) links it before `src/image/` or `deploy/image/` exists.
- The ADR names the hop precedent it followed: [ADR-0012](../../../adrs/12-audio-namespace.md), a network this namespace creates, not `deploy_auth_network` and not `open_network`.
- The ADR records the `open_network` / `common_network` mismatch and the flush.

## Non-goals

- Moving files, editing the gateway compose, or deleting `../qwen-image-service`.
- A route redesign. Moving `qwen-inference`. Sharing the GPU with `qwen4`. A key migration. Reviving `POST /api/generated`. Changing the sign-in and sign-out links. Adding `401` or `403` inside the app. Changing the Keycloak issuer.

## User Story

**As** the operator, I want the image port decided before any file moves, so that the namespace, the hop, the flush, and the subject header are one cutover.

**Acceptance**

- [adrs/init.md](../../../adrs/init.md) links a new ADR, and that file exists before any path under `src/image/` or `deploy/image/`.
- The ADR names `image`, the three processes, the stable upstream `qwen-image:8000`, `image_network` created here, `common_network`, `models_network` as a client path only, the `open_network` mismatch, the flush, and `X-Auth-Subject` with no UUID check.
- The ADR leaves `qwen-inference` in `../Common/models/services/inference` and leaves `../qwen-image-service` in place.
- This story adds no application code.

## Definition of Done

- [ ] The ADR exists and [adrs/init.md](../../../adrs/init.md) links it before any file move.
- [ ] The ADR states that the hop follows [ADR-0012](../../../adrs/12-audio-namespace.md): `image_network` is created here, and the gateway will join it `external: true`.
- [ ] The ADR records the `open_network` / `common_network` mismatch and does not describe a dump, a restore, or a key rewrite.
- [ ] `../qwen-image-service` is still on disk. `qwen-inference` is not added to this repository.
