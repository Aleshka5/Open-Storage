# ADR-0022 Image generation in models is the monolith only

## Status

Accepted

## Decision

Image generation in the `models` namespace is only catalogue id `image`, container `qwen-inference`. `image-embed` / `qwen-embed` is not a runtime. `image-vae` and `image-dit` stay omitted. The rag embedding runtime is unchanged. This supersedes the sentences in [ADR-0020](20-models-namespace.md) and [ADR-0021](21-models-cutover.md) that name `qwen-embed` as a runtime of this namespace.

The catalogue is [services.yaml](../deploy/models/services.yaml). The image product calls that container at `INFERENCE_URL` `http://qwen-inference:8010` ([image](../docs/image/init.md)). Catalogue id `embedding` stays the rag text and photo embedder ([rag](../docs/rag/init.md), [models](../docs/models/init.md)).

## Rejected

Keeping catalogue id `image-embed` as a second GPU runtime. Adding `image-vae` or `image-dit`. Changing the rag `embedding` runtime. Giving a caller a URL for `qwen-embed`.

## Cost

Switch has no health probe and no GPU switch for `qwen-embed`. [ADR-0020](20-models-namespace.md) and [ADR-0021](21-models-cutover.md) still contain the sentences this decision supersedes. Those files stay the record of the decisions they made.

## Risk

A process named `qwen-embed` started outside this catalogue is not a models runtime. The card is occupied only by catalogue rows Switch still starts.
