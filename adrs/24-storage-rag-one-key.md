# ADR-0024 Storage and RAG share the object-key owner

## Status

Accepted

## Decision

Open Storage and RAG name a stored file by one id: the UUID in the object key `users/{uuid}/…`. That UUID is `users.object_prefix_id`. It does not change when `users.id` is rewritten to the identity subject.

Every call from `open-storage-app` to `rag-edge` sends that UUID in `X-Auth-Subject`. The header name is identity v1 ([ADR-0001](1-one-contract-version.md)). The value is the object-key owner, including photo search. A JPEG preview uses the same UUID as the original it was made from.

`open-storage-app` joins `rag_network` (`external: true`) beside `open_network` and `common_network`, and `RAG_ENABLED` is true. The app calls `http://rag-edge:8080`. It does not copy the object. RAG reads the key from the shared `storage` bucket.

What is sent stays the type rules already in the app: PDF, DOCX and XLSX from Files are documents; JPEG, PNG, WebP and GIF at or under the image cap are images; HEIC, HEIF and Photos over the cap send the JPEG preview; anything else, and every private or encrypted object, is not sent.

`file_index_links.user_id` stores this object-key owner. A subject rekey does not rewrite it. The cutover subject SQL does not rewrite it either.

## Rejected

Sending `users.id` when it differs from the key. The collector answers `404` because `users/{uuid}/` must equal `X-Auth-Subject`. Moving or copying the object onto the subject. Keeping the header name `X-Auth-User-Id`, which RAG does not read.

## Cost

`open-storage-app` is recreated so it joins `rag_network`. Until `rag-rag-edge` is on that network, index calls fail and the job retries.

After a subject rekey, chat on `rag.filenkov.store` still uses the gateway subject. Points written from Storage are under the object prefix. The two are the same UUID until that rekey.

## Risk

A caller on `rag_network` can set `X-Auth-Subject`. The gateway already can. The app can too, and it is trusted to send the owner parsed from the key, not a chosen person. A wrong prefix indexes the bytes under the wrong RAG user.
