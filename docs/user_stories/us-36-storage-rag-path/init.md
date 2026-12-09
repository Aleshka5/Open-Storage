> **ID:** US-36
> **Status:** DONE
> **Specs:** [ADR-0024](../../../adrs/24-storage-rag-one-key.md), [open-storage external contract](../../open-storage/app/external-contract.md), [rag external contract](../../rag/external-contract.md)

## Overview

Files and photos indexed from Open Storage use the object key as the RAG user. The app can reach `rag-edge` and speaks `X-Auth-Subject`.

## Locked decisions

| # | Decision |
|---|---|
| D1 | The RAG user id is the UUID in `users/{uuid}/` of the object key (`object_prefix_id`). |
| D2 | The header is `X-Auth-Subject`. `X-Auth-User-Id` is not sent. |
| D3 | `open-storage-app` joins `rag_network`. `RAG_ENABLED=true`. |
| D4 | Type rules stay those in [ADR-0024](../../../adrs/24-storage-rag-one-key.md). Private bytes are not sent. |

## Goals

- A Files PDF, DOCX or XLSX is registered at its object key.
- A JPEG, PNG, WebP or GIF at or under the cap is registered at its object key, from Files or Photos.
- HEIC, HEIF and a Photo over the cap are registered at the JPEG preview under the same `users/{uuid}/`.
- Photo search calls RAG with that same UUID.

## Non-goals

- New document or image types.
- Moving existing objects onto `users.id`.
- Indexing private, shared, resume or generated objects.

## User Story

**As** a person with files and photos in Open Storage, **I want** each supported object to be indexed from the key it already has, **so that** RAG reads those bytes and photo search returns them.

**Acceptance**

- The client sends `X-Auth-Subject` equal to the UUID in the key.
- A preview key does not switch to `file_records.user_id` when that id differs from the key.
- The app compose joins `rag_network`, and the env example sets `RAG_ENABLED=true`.

## Definition of Done

- [x] ADR-0024 is linked from the contracts that state the header, the key and the network.
- [x] Unit tests cover the header, the preview prefix and a RAG call whose link user id differs from the key.
