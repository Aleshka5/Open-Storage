> **ID:** US-22 task-02
> **Status:** TODO
> **Specs:** [US-22](../init.md), [US-21](../../us-21-image-namespace/init.md), [images.md](../../../images.md), [ADR-0010](../../../../adrs/10-published-images.md), [common](../../../common/init.md)

## Overview

`deploy/image/` is a new compose, not a copy of `../qwen-image-service/compose.yaml`. Service DNS names and container names stay so the gateway upstream string `qwen-image:8000` does not change. The data plane is `common_network`. The old file's `open_network` attachment is not copied; the mismatch stays recorded in [task-03](task-03-docs.md).

The file port does not touch live data. The flush in [US-21](../../us-21-image-namespace/init.md) D6 runs at cutover: after [US-23](../../us-23-image-identity/init.md) is in the image that starts, and after the old processes have stopped, because the container name `qwen-image` cannot belong to both.

## Goals

- `deploy/image/docker-compose.yaml` defines `qwen-image`, `qimg-processor`, and `qimg-orchestrator` from one image, `image/qwen-image`, per [images.md](../../../images.md).
- Container names match the service names: `qwen-image`, `qimg-processor`, `qimg-orchestrator`.
- `image_network` is created here. `common_network` and `models_network` are `external: true`.
- `qwen-image` joins `image_network`, `common_network`, and `models_network`. `qimg-processor` joins `common_network` only. `qimg-orchestrator` joins `common_network` and `models_network`.
- Data names stay: Mongo database `qimg` at `mongo:27017`, bucket `qimg-images` at `minio:9000`, exchange `qimg` with queues `qimg.intake` and `qimg.gen` at `rabbit:5672`. No bind of the old data and no new volume that holds a copy of it.
- No `ports:` entry. `qwen-inference` is not a service in this file.
- `deploy/image/qwen-image/Dockerfile` is the port of `Dockerfile.web`.
- `deploy/image/.env.example` lists the keys with empty required secrets.
- `deploy/image/Makefile` has `doctor`, `up`, and `release`. `doctor` fails when a required key is empty. `release` and `up` follow [images.md](../../../images.md).
- [images.md](../../../images.md) gains the row `image/qwen-image`.
- `tests/test_deploy_docs.py` is updated to these paths and networks. It no longer requires a GPU `Dockerfile` or `deploy_auth_network` in this tree.

## Non-goals

- Publishing a host port.
- Dumping, restoring, or rewriting keys. The flush removes `qimg`, `qimg-images`, and in-flight messages on the two queues.
- Starting `qwen-inference` or attaching a GPU.
- Editing the gateway compose. That is [US-24](../../us-24-image-host/init.md).

## Definition of Done

- [ ] `make doctor` fails with a non-zero exit when a required key is empty.
- [ ] No service publishes a `ports:` entry. No service joins `open_network` or `deploy_auth_network`. `qwen-inference` is not defined.
- [ ] `.env.example` contains no real secret.
- [ ] [images.md](../../../images.md) lists `image/qwen-image`, and the three processes use that image.
- [ ] The default suite passes without a GPU.
- [ ] The copy did not dump data. At cutover the database `qimg`, the bucket `qimg-images`, and in-flight messages on `qimg.intake` and `qimg.gen` are flushed, and the namespace starts empty.
