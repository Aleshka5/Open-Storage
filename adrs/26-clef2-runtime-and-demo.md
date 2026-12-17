# ADR-0026 Clef-2 is a catalogue runtime and the demo host is its page

## Status

Accepted

## Decision

`Cloudflare/clef-2` is served by llama.cpp from the upstream `clef2` architecture (PR #34533, upstream master after 2026-12-14). The GGUF conversion is `ggml-org/Clef-2-GGUF`: `Clef-2-Q4_K_M.gguf` (33.0 GB) and `mmproj-Clef-2-BF16.gguf` (0.9 GB).

- Catalogue id `clef2`, container `clef2`, `gpu` profile only, `preemptible: true`. No CPU profile.
- Image `registry.filenkov.store/models/llama-cpp-clef2:latest` is built from llama.cpp master with CUDA 12 (`sm_70`), not the `ghcr.io/ggml-org/llama.cpp:server-cuda12` tag, which predates `clef2`.
- Weights live in `/media/aleksey/HardDisk/gguf_models/Cloudflare/Clef2`, bind `/models:ro`. The command passes `--mmproj`, `--port 8092`, `--host 0.0.0.0`, `--api-key ${LLM_API_KEY}`, `-ngl -1 -c 32768 -b 32768 -ub 32768 -fa on -ctk q8_0 -ctv q8_0`. Measured: 30906 MiB VRAM, 5.9 GiB container RSS; the claim is 30720 MiB VRAM and 8192 MiB RAM. Health `http://127.0.0.1:14002/health`.
- The container publishes `127.0.0.1:14002:8092` for the Switch health probe (`/health`).
- `clef2` is `gpu` only while `qwen4` is `off`. `qwen4` claims 28861 MiB and is not preemptible; the pair does not fit the card. The admission 409 is the rule; no additional flag.
- `demo.filenkov.store` stops being the infrastructure map and becomes the Clef-2 demo page. The namespace keeps `demo_network`, container `demo-frontend`, DNS name `demo` and its compose file. The `demo` container joins `models_network` to reach `clef2:8092`. nginx proxies `/api/systemone` to `http://clef2:8092/v1/systemone` and adds `Authorization: Bearer ${LLM_API_KEY}`; the browser never holds the key. Gateway policy is unchanged: `session` on `/**`, `public` on `/health`.

[ADR-0014](14-demo-namespace.md) still records the map. This decision supersedes it for the page.

## Rejected

Serving Clef-2 through the PyTorch `joint_schema_model.py` runtime (113.6 GB BF16, needs a custom transformers build, vision encoder in VRAM, slow on V100). The netprojects GGUF + NumPy head sidecar (two processes, Q4_K_XL 38.4 GB does not fit). A CPU profile (a 35B MoE is unusable on CPU). Keeping the map and adding the page under a second host (one host, one page).

## Cost

The image is a local build of llama.cpp master: one more repository under `REGISTRY`, and a CUDA 12.4 `nvcc` needs a stub `amxtileintrin.h` in its include path on this host because of the GCC 15 headers. The Dockerfile builds on the CUDA 12.4 devel image, redirects `CUDA_cuda_driver_LIBRARY` to the toolkit stub and links with `-rpath-link` to the stubs directory so `ld` resolves `libcuda.so.1` (the stub SONAME) at link time; at run time the NVIDIA CDI device provides the real driver library. `clef2` and `qwen4` can never be `gpu` together. The map page and its docs are deleted.

## Risk

llama.cpp master moves; a rebuild of the image may pick up a regression in `clef2`. The container holds the `LLM_API_KEY` (as `qwen4` does) and nginx injects it on `/api/systemone`; the page is `session`-gated at the gateway.
