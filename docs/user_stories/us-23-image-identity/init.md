> **ID:** US-23
> **Status:** TODO
> **Specs:** [identity v1](../../auth-gateway/external-contracts/identity-v1.md), [ADR-0001](../../../adrs/1-one-contract-version.md), [US-21](../us-21-image-namespace/init.md), [US-16](../us-16-rag-namespace/init.md), [US-18](../us-18-audio-namespace/init.md), [api contract](../../../../qwen-image-service/docs/api-contract.md)

## Overview

This is the only product behaviour change in the port. The Flask app reads `X-Auth-Subject` as the owner id. The value is whatever the gateway writes. The UUID check goes away.

[US-16](../us-16-rag-namespace/init.md) D6 and [US-18](../us-18-audio-namespace/init.md) D4 required a canonical UUID and left the issuer unchanged, because a key migration was refused. This realm's Keycloak `sub` is not a UUID. This story also leaves the issuer unchanged. Stored keys are not rewritten: the cutover flush in [US-21](../us-21-image-namespace/init.md) D6 and [US-22](../us-22-image-tree/init.md) empties `qimg`, `qimg-images`, and the in-flight queues, and the new namespace starts empty.

The header set is owned by [identity v1](../../auth-gateway/external-contracts/identity-v1.md). The app trusts those headers on the same condition as audio and RAG: the HTTP process publishes no port, and the gateway is the only inbound path. [ADR-0001](../../../adrs/1-one-contract-version.md) forbids a second header set.

## Locked decisions

| # | Decision |
|---|---|
| D1 | The user id is `X-Auth-Subject`, taken as written. A missing subject is `400` `{"error": "A user id is required"}`. The app does not answer `401` or `403`. |
| D2 | A request that sends only `X-Auth-User-Id` does not identify a user. The same `400` envelope is the response. The app does not read that header as a fallback. |
| D3 | A subject that is not a UUID is accepted. The UUID regex is removed. |
| D4 | `X-Auth-Email` and `X-Auth-Name` keep today's uses. Roles stay at the gateway. The app does not grow a Keycloak client, a session, a login route, a JWT verification, or a role check. |
| D5 | Workers keep `user_id` from the task document. They do not read HTTP headers. |
| D6 | `POST /api/generated` stays unwired. No live path reads `X-Auth-User-Id`. |

## Goals

- Project routes take the owner from `X-Auth-Subject`.
- Tests lock three cases: a missing subject, a request that sends only `X-Auth-User-Id`, and a non-UUID subject that is accepted.
- The existing ban on JWT, sessions, login, `401`, and `403` inside the app still holds.
- `/healthz` still needs no identity.

## Non-goals

- A data migration. The flush is [US-21](../us-21-image-namespace/init.md) and [US-22](../us-22-image-tree/init.md).
- Changing the gateway issuer so that `X-Auth-Subject` becomes a UUID.
- Adding `401` or `403` inside the app. The gateway already returns those.
- A second header, or a `legacy_headers` flag.
- Role checks inside the app.
- Editing the worker processes. They already take `user_id` from the task document.
- Changing the sign-in and sign-out links in the HTML template.
- A route redesign. Moving `qwen-inference`. Sharing the GPU. Reviving `POST /api/generated`.

## User Story

**As** a signed-in caller, I want the image app to take my id from the header the gateway already writes, so that a subject that is not a UUID is my id, and a request that carries only the old header is refused by the app's own `400`.

**Acceptance**

- A project route with `X-Auth-Subject` set to a non-UUID value accepts that string as the user id.
- The same route with no subject answers `400` `{"error": "A user id is required"}`.
- The same route with only `X-Auth-User-Id` set, and no `X-Auth-Subject`, answers that same `400`.
- `X-Auth-Email` and `X-Auth-Name` still feed the uses the old [api contract](../../../../qwen-image-service/docs/api-contract.md) describes.
- The app has no Keycloak client, session, login route, JWT verification, or role check. A test still shows the app does not answer `401` or `403`.
- Workers still take `user_id` from the task document.
- `/healthz` answers without an identity header.
- No dump and no key rewrite are part of this story.

## Definition of Done

- [ ] A test proves a missing subject is `400` `{"error": "A user id is required"}`.
- [ ] A test proves a request that sends only `X-Auth-User-Id` is that same `400`.
- [ ] A test proves a non-UUID `X-Auth-Subject` is accepted as the user id.
- [ ] A test still proves the app does not answer `401` or `403`, and does not verify a JWT or a session.
- [ ] Workers do not read identity headers. `user_id` still comes from the task document.
- [ ] `/healthz` answers without a subject.
- [ ] The sign-in and sign-out links are unchanged.
- [ ] `POST /api/generated` stays unwired. No live path reads `X-Auth-User-Id`.
