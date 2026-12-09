> **ID:** US-33
> **Status:** TODO
> **Specs:** [US-26](../us-26-models-namespace/init.md), [US-31](../us-31-models-stand-up/init.md), [US-32](../us-32-models-consumers/init.md), [gateway API](../../auth-gateway/gateway/api-contract.md), [upstreams](../../auth-gateway/external-contracts/upstreams.md), [Services section](../../../src/auth-gateway/resume-page/src/pages/Admin.tsx)

## Overview

The admin page already has a Services section: Off, CPU, and GPU, fed by `/api/services` ([gateway API](../../auth-gateway/gateway/api-contract.md)). This story makes those switches operate the catalogue [US-31](../us-31-models-stand-up/init.md) started, and shows each row's health on that same section. It does not add a second admin page.

## Locked decisions

| # | Decision |
|---|---|
| D1 | The section stays the Services block in [Admin.tsx](../../../src/auth-gateway/resume-page/src/pages/Admin.tsx). Off, CPU, and GPU stay the three controls. A profile the catalogue marks unavailable stays disabled. `image` and `image-embed` have no CPU profile in the current catalogue; CPU stays unavailable for those ids. |
| D2 | The rows are the runtimes Switch orchestrates in [US-31](../us-31-models-stand-up/init.md), including text embedding, photo embedding (`embedding`), `image`, and `image-embed`. Health is the probe result already on the snapshot, shown on the row. |
| D3 | The gateway reaches Switch by DNS on `models_network`. The LAN address in [upstreams](../../auth-gateway/external-contracts/upstreams.md) is replaced by that name. The page still calls `/api/services` only. |
| D4 | A switch is an admin action through Switch. A product consumer from [US-32](../us-32-models-consumers/init.md) still cannot start or stop a model. |

## Goals

- An admin can set Off, CPU, or GPU for each catalogue runtime that offers that profile, and can see whether the probe is healthy, without leaving Services.
- The `switch` upstream row points at the namespace DNS name and links [US-26](../us-26-models-namespace/init.md).

## Non-goals

- A new admin route, a new table, or a copy of the catalogue into the page.
- Letting `rag`, `audio`, or `image` call the state API.
- Adding CPU profiles for `image` or `image-embed`.

## Depends on

- [US-32](../us-32-models-consumers/init.md), which depends on the cutover [US-31](../us-31-models-stand-up/init.md).

## Not in this story

- Moving a runtime or changing a consumer URL. Those are [US-27](../us-27-detach-llm/init.md) through [US-32](../us-32-models-consumers/init.md).
- `image-vae` and `image-dit`.

## User Story

**As** an admin, I want Off, CPU, and GPU on the existing Services section to drive the model namespace, and I want each row to show health, so that Switch stays the only orchestrator I use.

**Acceptance**

- Services still renders one row per catalogue runtime from `GET /api/services`, with working Off, CPU, and GPU controls, and the health of that runtime on the row.
- A profile the catalogue does not offer cannot be selected. `image` and `image-embed` do not gain a CPU switch.
- [upstreams](../../auth-gateway/external-contracts/upstreams.md) names Switch on `models_network` instead of the LAN address.
- A non-admin product path still cannot change a runtime's state.

## Definition of Done

- [x] The Services section shows health and the three switches for the [US-31](../us-31-models-stand-up/init.md) catalogue, including `embedding` and `image-embed`.
- [x] The gateway proxy for `/api/services` targets Switch's DNS name on `models_network`.
- [x] No second Services UI was added. Consumer composes gained no state call.
