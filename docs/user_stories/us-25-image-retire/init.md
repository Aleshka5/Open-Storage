> **ID:** US-25
> **Status:** TODO
> **Specs:** [US-21](../us-21-image-namespace/init.md), [US-24](../us-24-image-host/init.md), [ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md), [upstreams](../../auth-gateway/external-contracts/upstreams.md)

## Overview

`../qwen-image-service` is removed only after the new namespace answers on `image.filenkov.store` with identity v1. [US-21](../us-21-image-namespace/init.md) through [US-24](../us-24-image-host/init.md) leave the old tree on disk.

The proof is a signed-in request whose Keycloak `sub` is not a UUID. The old app answers `400` `{"error": "A user id is required"}` for that value. The new app accepts it ([US-23](../us-23-image-identity/init.md)). `GET /healthz` stays public and is not this proof.

Live GPU generation is not the proof. `qwen-inference` stays in `../Common/models/services/inference` and is started by Switch-Service. The only GPU stays with `llm`/`qwen4` ([ADR-0017](../../../adrs/17-qwen4-replaces-qwen38.md)).

## Locked decisions

| # | Decision |
|---|---|
| D1 | Delete `../qwen-image-service` only after `image.filenkov.store` is served by the new namespace and a signed-in non-UUID subject is accepted. |
| D2 | The model process stays at `../Common/models/services/inference`. This story does not stop it, move it, or attach it to `qwen4`'s card. |
| D3 | The flush has already happened in [US-22](../us-22-image-tree/init.md). This story does not dump, restore, or delete `qimg` again. |

## Goals

- The old tree is gone after the host proof, and the new namespace is the one that answers.
- `qwen-inference` is still the process in `../Common/models/services/inference`.

## Non-goals

- A live GPU generation as acceptance.
- Moving `qwen-inference` or sharing the GPU with `qwen4`.
- A route redesign, a key migration, or reviving `POST /api/generated`.
- Changing sign-in links, or adding `401` or `403` inside the app.
- A second flush of Mongo, MinIO, or RabbitMQ.

## User Story

**As** the operator, I want the old image tree removed after the new namespace answers on the existing host, so that one tree remains and the model process stays where Switch-Service starts it.

**Acceptance**

- A signed-in project route on `https://image.filenkov.store` accepts the caller's Keycloak `sub` when that value is not a UUID. The app does not answer `400` `{"error": "A user id is required"}` for that subject.
- `GET /healthz` on that host is public and is not the proof used to delete the tree.
- `../qwen-image-service` is deleted only after that proof, in its own change.
- `../Common/models/services/inference` is still the model process. No container in this namespace requests `nvidia.com/gpu`.

## Definition of Done

- [ ] The host proof in the acceptance list has been recorded, and only then is `../qwen-image-service` removed.
- [ ] The new namespace is the tree that serves `image.filenkov.store`.
- [ ] `qwen-inference` remains in `../Common/models/services/inference`. The GPU stays with `qwen4`.
- [ ] No data dump and no second flush are part of the deletion.
