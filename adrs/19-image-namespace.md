# ADR-0019 The image namespace moves in from qwen-image-service

## Status

Accepted

The tree `../qwen-image-service` has now been removed.

## Decision

`qwen-image-service` becomes a namespace of this repository: `image`. One network, one env file, one compose file, per [ADR-0008](8-common-data-services.md) and [repository-layout.md](../docs/repository-layout.md). The legacy tree is neither a submodule nor a nested checkout.

| Fact | Value |
|---|---|
| Namespace | `image` |
| Code | `src/image/` |
| Deploy | `deploy/image/` |
| Docs | `docs/image/` |
| Namespace network | `image_network`, created here. The gateway joins it later as `external: true`, the [ADR-0012](12-audio-namespace.md) hop |
| Host | `image.filenkov.store`. Upstream stays `qwen-image:8000` ([upstreams](../docs/auth-gateway/external-contracts/upstreams.md)) |
| Role family | `service(image, family, admin)`, already on that host |
| Processes | `qwen-image` (gunicorn `wsgi:app` :8000), `qimg-processor`, `qimg-orchestrator`. Compose service name and `container_name` stay those three names |
| Image | One published web image ([ADR-0010](10-published-images.md)). Both workers run that image |
| Data | `common_network` for Mongo, MinIO, and RabbitMQ. `rabbit` is the alias of `rabbitmq` ([common](../docs/common/init.md)) |
| Model | `models_network` is a client path only, to existing `qwen-inference:8010` in `../Common/models/services/inference`, started by Switch-Service |
| Identity | `X-Auth-Subject` as written, with no UUID check |
| Cutover | Flush Mongo database `qimg`, MinIO bucket `qimg-images`, and in-flight messages on `qimg.intake` and `qimg.gen` |

`qwen-image` joins `image_network`, `common_network`, and `models_network`. `qimg-processor` joins `common_network` only. `qimg-orchestrator` joins `common_network` and `models_network`. No container publishes a host port. No process requests `nvidia.com/gpu`. The gateway compose is unchanged here; this decision records the later `external: true` attachment so the upstream string stays `qwen-image:8000`. The hop is `image_network`. It is not `deploy_auth_network`. It is not `open_network`.

The old compose attached external `open_network` for `mongo`, `minio`, and `rabbit`. Its ADR 0013 and `tests/test_deploy_docs.py` named `common_network`. The port uses `common_network`. [gateway/init.md](../docs/auth-gateway/gateway/init.md) says this repository never joins `models_network` from another namespace, and that `models_network` carries the image upstream. The client path in the table is the exception to that sentence. That page is not edited here.

The ported app reads `X-Auth-Subject` and stores that value. It does not check that the value is a UUID. A missing subject is `400` `{"error": "A user id is required"}`. A request that sends only `X-Auth-User-Id` does not identify a user. `X-Auth-Email` and `X-Auth-Name` keep their current uses. The Flask app has no Keycloak client, session, login route, JWT verification, or role check. Roles stay at the gateway. Workers keep `user_id` from the task document. No second header and no `legacy_headers` flag ([ADR-0001](1-one-contract-version.md)). The issuer is unchanged. This ADR authorizes that port.

Trust holds because the HTTP process publishes no port and the gateway is the only inbound path, the same rule as [ADR-0012](12-audio-namespace.md) and [ADR-0009](9-rag-namespace.md). [Identity v1](../docs/auth-gateway/external-contracts/identity-v1.md) says an application trusts these headers only when it is reachable solely on `open_network`. This decision follows the audio and RAG rule. It does not follow that sentence, and it does not edit that page.

Cutover flushes the Mongo database `qimg`, the MinIO bucket `qimg-images`, and in-flight messages on `qimg.intake` and `qimg.gen`. There is no dump, no restore, and no key rewrite. Keys already stored are UUIDs. This realm's Keycloak `sub` is not a UUID. The new namespace starts empty.

This ADR did not delete `../qwen-image-service`. `GET /healthz` was not the proof. GPU generation was not acceptance. `qwen4` keeps the GPU ([ADR-0017](17-qwen4-replaces-qwen38.md)). `qwen-inference` is not moved. `POST /api/generated` stays unwired. Endpoint behaviour lives in [image/init.md](../docs/image/init.md).

## Rejected

A second copy of the stack in a separate repository. A namespace named `qwen-image` or `qimg`. Keeping `deploy_auth_network` as the hop. Joining `open_network` for the data plane or for header trust. Editing the old compose file so the `open_network` / `common_network` mismatch disappears. Moving `qwen-inference` into this repository. Requesting `nvidia.com/gpu` on these processes, or sharing `qwen4`'s card. A dump, a restore, or a rewrite of UUID keys onto the Keycloak `sub`. Keeping the UUID check while leaving the issuer unchanged. Accepting `X-Auth-User-Id` beside `X-Auth-Subject`. Adding `401` or `403` inside the app. A published host port. Deleting `../qwen-image-service` in this decision. Treating `GET /healthz` or a GPU generation as the proof that the old tree can go.

## Cost

The stack lives in this repository once the tree moves, so its tests, lint, and image become this repository's to keep green. `common` must be up first: Mongo, MinIO, and RabbitMQ are three of its services. `qwen-inference` stays a Switch-Service process on `models_network`; this namespace does not start it. The flush drops the `qimg` database, the `qimg-images` bucket, and in-flight `qimg.intake` and `qimg.gen` messages. Nothing is copied back. Two trees existed until the later deletion. Only the in-repo namespace remains.

## Risk

The ported app reads `X-Auth-Subject` as written, with no UUID check; a missing subject or only `X-Auth-User-Id` is `400`; the old tree has been removed. Object keys are that `sub`. The flush is what keeps the old UUID keys from sitting beside them; there is no dump to undo it. Header trust holds only while no host port is published and the gateway is the only inbound path. [gateway/init.md](../docs/auth-gateway/gateway/init.md) still says another namespace does not join `models_network`. This decision does join it, as a client of `qwen-inference`, and that page is updated later. `image_network` does not exist until this namespace's compose creates it; the gateway still reaches today's container on the network it already uses. `qwen4` keeps the only GPU. These processes do not request a device, so generation still depends on `qwen-inference`, which stays in `../Common/models/services/inference`.
