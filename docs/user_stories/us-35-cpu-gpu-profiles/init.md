> **ID:** US-35
> **Status:** DONE
> **Specs:** [models](../../models/init.md), [services.yaml](../../../deploy/models/services.yaml), [images](../../images.md), [ADR-0010](../../../adrs/10-published-images.md), [ADR-0022](../../../adrs/22-image-monolith-only.md), [llm](../../llm/init.md), [rag](../../rag/init.md), [audio](../../audio/init.md), [image](../../image/init.md)

## Overview

Switch starts the catalogue in [services.yaml](../../../deploy/models/services.yaml). Each row has one profile today. `ocr` and `embedding` are CPU. `diarizer` and `asr-worker` are GPU. `qwen4` and `image` are GPU. An admin can ask for the missing vertex only when the catalogue has that profile. This story adds the missing ones. `qwen4` and `image` stay GPU.

The `cuda` stage of OCR and embedding already exists. The published tag `${REGISTRY}/rag/ocr:${IMAGE_TAG}` and `${REGISTRY}/rag/embedding:${IMAGE_TAG}` is the CPU stage. A CPU binary ignores `*_LLAMA_NGL`. The GPU profile needs the `cuda` stage.

`diarizer` and `asr-worker` already load on CPU when `DEVICE` is not `cuda` and `ALLOW_CPU_MODELS` is true. Their published image is the one the GPU profile uses. The CPU profile drops the GPU device.

## Locked decisions

| # | Decision |
|---|---|
| D1 | `ocr` and `embedding` gain a `gpu` profile. `diarizer` and `asr-worker` gain a `cpu` profile. `qwen4` and `image` keep a `gpu` profile only. No `cpu` key, including `available: false`. |
| D2 | The GPU profile of `ocr` and `embedding` uses the `cuda` image, device `nvidia.com/gpu=all`, and `OCR_LLAMA_NGL` / `EMBEDDING_LLAMA_NGL` `999`. Networks, volume, health URL, and the other env stay the CPU profile's. The CPU profile stays NGL `0` on the CPU image. |
| D3 | That `cuda` image is the same repository as the CPU image, with tag `${IMAGE_TAG}-cuda`. A release also moves `latest-cuda`. `make up` still pulls the CPU tag and does not start these containers. A new ADR records the second tag. [ADR-0010](../../../adrs/10-published-images.md) stays the rule for the unsuffixed tag. |
| D4 | GPU claims, from the measured catalogue that already ran these images: `ocr` RAM 4096 MiB and VRAM 3072 MiB; `embedding` RAM 1024 MiB and VRAM 2304 MiB. The existing CPU claims stay. |
| D5 | The CPU profile of `diarizer` and `asr-worker` uses the same image, networks, command, volume, and env as the GPU profile, with `DEVICE=cpu`, `ALLOW_CPU_MODELS=true`, no `devices`, and `vram_mib: 0`. RAM claim stays the GPU profile's claim. The Redis GPU lease URL stays. It is not a second switch. |
| D6 | Health URLs stay the container DNS names. The new profiles publish no host port. |

## Goals

- An admin can set CPU or GPU for `ocr`, `embedding`, `diarizer`, and `asr-worker`.
- `qwen4` and `image` still have no CPU profile.
- The `cuda` tag of OCR and embedding is a published image a GPU start can pull.

## Non-goals

- A CPU profile for `qwen4` or `image`, including one that `force` can open.
- Editing Switch-Service. It already starts whichever profiles the catalogue lists.
- Changing LiteLLM, consumer URLs, or the Redis GPU lease protocol.
- Recalibrating the existing CPU claims of `ocr` and `embedding`.

## User Story

**As** an admin, I want every Switch runtime except the LLM and Image Gen to start on CPU or on GPU, so that I can move OCR, embedding, diarization, and ASR off the card without losing the GPU mode.

**Acceptance**

- [services.yaml](../../../deploy/models/services.yaml) has `cpu` and `gpu` for `ocr`, `embedding`, `diarizer`, and `asr-worker`.
- `qwen4` and `image` have `gpu` and no `cpu`.
- The GPU rows of `ocr` and `embedding` name `${REGISTRY}/rag/ocr:${IMAGE_TAG}-cuda` and `${REGISTRY}/rag/embedding:${IMAGE_TAG}-cuda`, `nvidia.com/gpu=all`, and NGL `999`.
- The CPU rows of `diarizer` and `asr-worker` set `DEVICE=cpu` and `ALLOW_CPU_MODELS=true` and list no GPU device.
- `deploy/rag` publishes the `cuda` target under the `-cuda` tag. The unsuffixed tag stays the CPU image.
- A check fails if this profile set changes.

## Definition of Done

- [x] The catalogue matches D1–D6.
- [x] An ADR records the `-cuda` tag. [images.md](../../images.md) links it and does not restate the procedure.
- [x] [models](../../models/init.md) names which profiles each catalogue id has.
- [x] A check locks the profile set.
