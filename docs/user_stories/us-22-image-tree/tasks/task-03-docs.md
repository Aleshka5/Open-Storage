> **ID:** US-22 task-03
> **Status:** TODO
> **Specs:** [US-22](../init.md), [US-21](../../us-21-image-namespace/init.md), [docs/init.md](../../../init.md), [api contract](../../../../../qwen-image-service/docs/api-contract.md)

## Overview

The namespace page and the system map. Endpoint behaviour stays owned by the old tree's docs. This task links those files and records where they disagree with this namespace. It does not copy that docs tree, and it does not edit the gateway.

## Goals

- `docs/image/init.md` is short, in English, and links a fact instead of copying it. The schema is Mermaid with subgraphs for `image_network`, the gateway hop, `common_network`, and the client path on `models_network`.
- The page links the old [api contract](../../../../../qwen-image-service/docs/api-contract.md), [ADR 0013](../../../../../qwen-image-service/docs/adr/0013-workspace-queue-and-common-network.md), and [`compose.yaml`](../../../../../qwen-image-service/compose.yaml).
- A mismatch table names at least: `compose.yaml` joins `open_network`, while ADR 0013, `tests/test_deploy_docs.py`, and [common](../../../common/init.md) name `common_network`; the old gateway hop is `deploy_auth_network`, while this namespace creates `image_network`; [gateway/init.md](../../../auth-gateway/gateway/init.md) says `models_network` carries the image upstream and that this repository never joins it from another namespace.
- [docs/init.md](../../../init.md) has an `image` block and a link to the gateway. The block lists the three processes. `qwen-inference` is outside the block.
- [upstreams](../../../auth-gateway/external-contracts/upstreams.md) is left for [US-24](../../us-24-image-host/init.md).

## Non-goals

- Copying `../qwen-image-service/docs/`.
- A per-service API contract page. Endpoint behaviour stays owned by the old api contract until a later page.
- Editing the gateway compose or the upstreams table.
- Rewriting the old compose file so the mismatch disappears.

## Definition of Done

- [ ] `docs/image/init.md` exists and names the legacy files that disagree.
- [ ] The mismatch table includes `open_network` against `common_network`.
- [ ] `docs/init.md` lists the `image` namespace and draws the block.
- [ ] The old docs tree is not copied into this repository.
