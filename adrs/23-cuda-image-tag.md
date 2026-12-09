# ADR-0023 CUDA image tag

## Status

Accepted

## Decision

`rag/ocr` and `rag/embedding` publish the Dockerfile `cuda` target on the same repository as the CPU image. A release tags `YYYY-MM-DD-cuda` and moves `latest-cuda` to that image. The unsuffixed tag (`YYYY-MM-DD` and `latest`) stays the CPU/default target. That unsuffixed tag is [ADR-0010](10-published-images.md). `-cuda` is only the `cuda` target of `rag/ocr` and `rag/embedding`. `make up` in `deploy/rag` still pulls the unsuffixed tag and does not start these containers.

## Rejected

A second repository name (`rag/ocr-cuda`, and the same for embedding). Putting the CUDA binary on the unsuffixed tag. Using the CPU image for the GPU profile: that binary ignores `*_LLAMA_NGL`.

## Cost

A release builds the default target and the `cuda` target for those two Dockerfiles. `latest-cuda` moves on every release, as `latest` does. A GPU start has to name the `-cuda` tag.

## Risk

The unsuffixed tag is the CPU binary. `latest-cuda` moves on every release. Within one calendar day the date tag, with or without `-cuda`, is not a permanent name. An older date tag is the way back, the same as [ADR-0010](10-published-images.md).
