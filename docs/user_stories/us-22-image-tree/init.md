> **ID:** US-22
> **Status:** TODO
> **Specs:** [US-21](../us-21-image-namespace/init.md), [repository layout](../../repository-layout.md), [images.md](../../images.md), [ADR-0010](../../../adrs/10-published-images.md), [common](../../common/init.md), [docs/init.md](../../init.md), [api contract](../../../../qwen-image-service/docs/api-contract.md)

## Overview

The tree moves from `../qwen-image-service` into this repository, after the ADR in [US-21](../us-21-image-namespace/init.md) is linked. The move is a port of the web image and its two workers. Behaviour stays as the old tree's docs describe it, except the identity port in [US-23](../us-23-image-identity/init.md).

Laying the files in is [task-01](tasks/task-01-layout.md). The compose, the env file, and the Makefile are [task-02](tasks/task-02-compose.md). The namespace page and the system map are [task-03](tasks/task-03-docs.md). The gateway's join of `image_network` is [US-24](../us-24-image-host/init.md).

The flush named in [US-21](../us-21-image-namespace/init.md) D6 is the cutover, not a step of the copy. It runs once, after [US-23](../us-23-image-identity/init.md) is in the image that starts and after the old processes have stopped, and before that image serves `image.filenkov.store`. It deletes the Mongo database `qimg`, the MinIO bucket `qimg-images`, and in-flight messages on `qimg.intake` and `qimg.gen`. It does not dump, restore, or rewrite keys.

## Locked decisions

| # | Decision |
|---|---|
| D1 | One service directory, `src/image/qwen-image/`, holds `app/`, `qimg/`, `frontend/`, and `tests/`, plus `pyproject.toml`, `uv.lock`, `wsgi.py`, and `pytest.ini`. Three processes, one codebase. [repository layout](../../repository-layout.md). |
| D2 | `deploy/image/` holds `.env.example`, `Makefile`, and `docker-compose.yaml`. The web Dockerfile from `Dockerfile.web` lives at `deploy/image/qwen-image/Dockerfile`. One env file. Secrets live in `deploy/image/.env`. |
| D3 | Compose service names and container names stay `qwen-image`, `qimg-processor`, and `qimg-orchestrator`. Networks: `image_network` (created here), `common_network` (`external: true`), `models_network` (`external: true`, client path only). No `ports:` entry. The old `open_network` attachment is not copied. |
| D4 | Images follow [images.md](../../images.md) and [ADR-0010](../../../adrs/10-published-images.md). One repository, `image/qwen-image`. The three processes run that image. `make release` publishes it. `make up` pulls it and does not build. |
| D5 | The GPU package `inference/`, the GPU `Dockerfile`, and `tests/test_inference_app.py` stay in `../qwen-image-service`. The default suite that moves passes without a GPU. |
| D6 | Data is not copied. The cutover flush is [US-21](../us-21-image-namespace/init.md) D6. The new namespace starts empty. |

## Goals

- `src/image/qwen-image/` holds the web image's code, and `deploy/image/` brings the three processes up with no published port.
- `make doctor` in `deploy/image/` fails when a required key is empty.
- The default test suite passes without a GPU.
- `docs/image/init.md` links behaviour to the old tree's docs and records the mismatches. [docs/init.md](../../init.md) draws the `image` block.
- `../qwen-image-service` is still on disk.

## Non-goals

- The identity header change. That is [US-23](../us-23-image-identity/init.md).
- Joining the gateway to `image_network`, editing [upstreams](../../auth-gateway/external-contracts/upstreams.md), a new Caddy site, or a DNS change. That is [US-24](../us-24-image-host/init.md).
- Deleting `../qwen-image-service`. That is [US-25](../us-25-image-retire/init.md).
- Copying the old `docs/` tree. Moving `qwen-inference`. Sharing the GPU. A route redesign. Reviving `POST /api/generated`. Changing the sign-in and sign-out links. A dump of `qimg` or `qimg-images`.

## User Story

**As** the operator, I want the image product's files in this repository under one compose file, so that the namespace can be cut over empty, on the networks [US-21](../us-21-image-namespace/init.md) already locked.

**Acceptance**

- `src/image/qwen-image/` contains `app/`, `qimg/`, `frontend/`, and `tests/`. `frontend/node_modules`, `.venv`, caches, and `.env` are absent. `inference/` and the GPU `Dockerfile` are absent. `tests/test_inference_app.py` is absent here and still present in the old tree.
- `deploy/image/{.env.example,Makefile,docker-compose.yaml}` exists, and `deploy/image/qwen-image/Dockerfile` is the web image. Compose defines `qwen-image`, `qimg-processor`, and `qimg-orchestrator`, all on the same published image. No service has a `ports:` entry.
- `qwen-image` joins `image_network`, `common_network`, and `models_network`. `qimg-processor` joins `common_network` only. `qimg-orchestrator` joins `common_network` and `models_network`. `image_network` is created by this compose. `common_network` and `models_network` are `external: true`. No service joins `open_network` or `deploy_auth_network`.
- `make doctor` exits non-zero when a required key is empty. `make release` and `make up` follow [images.md](../../images.md). [images.md](../../images.md) lists `image/qwen-image`.
- The default suite passes without a GPU. The Podman network smoke stays opt-in.
- The copy does not read Mongo, MinIO, or RabbitMQ. At cutover, after US-23 is in the image that starts and the old processes have stopped, the database `qimg`, the bucket `qimg-images`, and in-flight messages on `qimg.intake` and `qimg.gen` are flushed. Nothing is dumped.
- `docs/image/init.md` exists, and [docs/init.md](../../init.md) draws the block. `../qwen-image-service` is still present.

## Definition of Done

- [ ] The ADR from [US-21](../us-21-image-namespace/init.md) is linked from [adrs/init.md](../../../adrs/init.md) before the first file lands under `src/image/` or `deploy/image/`.
- [ ] `src/image/qwen-image/` holds the ported tree. The GPU package and its test stay in the old tree.
- [ ] `deploy/image/` holds `.env.example`, `Makefile`, and `docker-compose.yaml`. `make doctor` fails on an empty required key. No service publishes a port. `.env.example` holds no real secret.
- [ ] [images.md](../../images.md) names `image/qwen-image`. The three processes use that one image.
- [ ] `docs/image/init.md` records the mismatches, including `open_network` against `common_network`. [docs/init.md](../../init.md) draws the `image` block. The old docs tree is not copied.
- [ ] The file copy does not copy data. The cutover flush is done once, with no dump, and the namespace starts empty.
- [ ] The default suite passes without a GPU.
- [ ] `../qwen-image-service` is still on disk.
