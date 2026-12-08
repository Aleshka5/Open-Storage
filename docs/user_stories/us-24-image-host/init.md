> **ID:** US-24
> **Status:** TODO
> **Specs:** [upstreams](../../auth-gateway/external-contracts/upstreams.md), [gateway](../../auth-gateway/gateway/init.md), [identity v1](../../auth-gateway/external-contracts/identity-v1.md), [US-21](../us-21-image-namespace/init.md), [ADR-0012](../../../adrs/12-audio-namespace.md)

## Overview

`image.filenkov.store` already points at `qwen-image:8000` with public `GET /healthz` and `service(image, family, admin)`. This story attaches that host to the namespace network [US-21](../us-21-image-namespace/init.md) creates. The upstream string stays. The route stays.

[gateway/init.md](../../auth-gateway/gateway/init.md) currently says `models_network` carries this upstream. After this story the hop is `image_network`, the same attachment [ADR-0012](../../../adrs/12-audio-namespace.md) gave `audio_network`: the namespace creates the network, and the gateway declares it `external: true`.

The process on that hop is the one [US-23](../us-23-image-identity/init.md) already built: it accepts a non-UUID subject. The flush is [US-21](../us-21-image-namespace/init.md) and [US-22](../us-22-image-tree/init.md). This story does not flush again. Deleting the old tree is [US-25](../us-25-image-retire/init.md).

## Locked decisions

| # | Decision |
|---|---|
| D1 | Host `image.filenkov.store`, upstream `qwen-image:8000`, public `GET /healthz`, and `service(image, family, admin)` stay as [upstreams](../../auth-gateway/external-contracts/upstreams.md) and `src/auth-gateway/gateway/config.yaml` already have them. |
| D2 | `deploy/auth-gateway/docker-compose.yaml` declares `image_network` with `external: true`, and the gateway service joins it. |
| D3 | The gateway leaves `models_network`. No remaining upstream is reached on it, and [gateway/init.md](../../auth-gateway/gateway/init.md) treats an extra network as extra attack surface. The image namespace still joins `models_network` as a client of `qwen-inference`. |
| D4 | The gateway stays off `common_network`. `deploy_auth_network` is left as it is; this story does not decide what else uses it. The image namespace does not join it. |
| D5 | [upstreams](../../auth-gateway/external-contracts/upstreams.md) names `image_network` on the existing image row and drops `qwen-image-service` from the pre-v1 consumer sentence, by linking `docs/image/init.md` once [US-22](../us-22-image-tree/init.md) has written it. The route text is not copied a second time. |

## Goals

- A signed-in caller on `image.filenkov.store` reaches the new namespace, and the app sees `X-Auth-Subject`.
- `GET /healthz` on that host stays public.
- The gateway joins `image_network` and does not join `common_network` or `models_network`.
- [upstreams](../../auth-gateway/external-contracts/upstreams.md) no longer lists this service as a pre-v1 consumer.

## Non-goals

- A new role, a new Caddy site, or a DNS record.
- Changing the upstream string `qwen-image:8000`.
- Putting the gateway on `common_network`.
- Flushing data, or migrating keys. That cutover is [US-22](../us-22-image-tree/init.md).
- Editing the Flask app. That is [US-23](../us-23-image-identity/init.md).
- Deleting `../qwen-image-service`.
- Moving `qwen-inference`, sharing the GPU, reviving `POST /api/generated`, or a route redesign.

## User Story

**As** a signed-in caller, I want `image.filenkov.store` to reach the image namespace on the gateway's existing host policy, so that one sign-in still arrives and the app reads the subject the gateway already writes.

**Acceptance**

- `src/auth-gateway/gateway/config.yaml` still has host `image.filenkov.store`, upstream `qwen-image:8000`, public `/healthz`, and `service(image, family, admin)`.
- The gateway compose joins `image_network` (`external: true`). The gateway service is not on `common_network` and not on `models_network`.
- `GET https://image.filenkov.store/healthz` is the app's public health answer.
- A signed-in request to a project route on that host is served by the new namespace: the caller's Keycloak `sub` is not a UUID, and the app does not answer `400` `{"error": "A user id is required"}` for that subject.
- [upstreams](../../auth-gateway/external-contracts/upstreams.md) names `image_network` on the image row and no longer lists `qwen-image-service` among pre-v1 consumers. [gateway/init.md](../../auth-gateway/gateway/init.md) names `image_network` as the hop.

## Definition of Done

- [ ] The gateway compose joins `image_network` as `external: true` and does not join `common_network`.
- [ ] The gateway service no longer joins `models_network`. The image namespace's client path to `qwen-inference` is unchanged.
- [ ] Upstream string `qwen-image:8000`, public `GET /healthz`, and `service(image, family, admin)` are unchanged. No new role, Caddy site, or DNS name.
- [ ] [upstreams](../../auth-gateway/external-contracts/upstreams.md) links this namespace and drops it from the pre-v1 consumer sentence.
- [ ] [gateway/init.md](../../auth-gateway/gateway/init.md) names `image_network` as the hop for this host.
- [ ] `../qwen-image-service` is still on disk.
