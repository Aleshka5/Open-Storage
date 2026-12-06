# ADR-0017 Qwen4-35B-A3B replaces the dense qwen3.8 server in the llm namespace

## Status

Accepted

## Decision

The `llm` namespace serves `Qwen4-35B-A3B` from `unsloth/Qwen4-35B-A3B-GGUF`, weight quant `UD-Q4_K_M`. The dense `qwen3.8` server retires: one card holds one chat server, per [ADR-0013](13-llm-namespace.md). The router keeps its role unchanged; only its upstream name and model group move.

| Fact | Value |
|---|---|
| Repository | `unsloth/Qwen4-35B-A3B-GGUF`, Apache-2.0, not gated |
| Weights | `UD-Q4_K_M/Qwen4-35B-A3B-UD-Q4_K_M-00001-of-00002.gguf`, 23.66 GB |
| Engram table | `engram/Qwen4-35B-A3B-engram-IQ4_NL.gguf_file`, 11.52 GB, stored as the quant's slot 2 of 2 |
| Vision projector | `mmproj-F16.gguf`, 0.90 GB |
| MTP draft | `MTP/mtp-Qwen4-35B-A3B-Q8_0.gguf`, 2.01 GB, not loaded |
| Model disk | `/media/aleksey/HardDisk/gguf_models/Qwen4-35B-A3B`, bind `/models`, read-only |
| Container | `qwen4` |
| DNS | `qwen4:4001` on `common_network` |
| Router group | `qwen4` in `config.yaml`; `openai/custom` at `http://qwen4:4001` |
| Context | 32768 |
| Server image | `ghcr.io/ggml-org/llama.cpp:server-cuda12` — unchanged |

The weight file is 23.66 GB, not 35.18 GB. A Qwen4 quant in this repository is two shards: slot 1 holds the model, slot 2 holds only the per-layer n-gram table (`per_layer_token_embd`, 128 x 160 M). The repository's `engram/README.md` records the split. The table is the same IQ4_NL tensor the quant ships with, so downloading `engram/...IQ4_NL.gguf_file` as slot 2 of 2 yields byte-identical output to the quant's own second file at the same size.

The table is not a weight in the usual sense: it is read per token and can live in system RAM. `--override-tensor per_layer_token_embd=CPU` keeps it off the card, so the card holds 23.66 GB of weights instead of 35.18 GB. With 32 GB on the card that leaves room for KV cache and the compute buffers, at 128000 context the earlier estimate, now 32768.

`--reasoning auto` replaces `--reasoning off`. Qwen4 thinks by default at `reasoning_effort=high`, and the template carries the switch; `off` would silently remove capability the model was tuned for. A consumer that wants no thoughts asks for `reasoning_effort=off` per request.

## Rejected

Keeping `qwen3.8` and running Qwen4 beside it. The card carries 31737 MiB of the 32768 MiB under `qwen3.8` alone; two servers cannot share it, and a second card is not in the host.

`UD-IQ4_XS` (20.52 GB of weights) to leave more VRAM for context. It gives up accuracy the card can afford: the table moves to RAM in either case, so the difference between the two quants is 3.1 GB of weights, not 14.6 GB.

`UD-Q5_K_M`, `UD-Q6_K` and `Q8_0`. Their weight shard is 31.9 GB and above, which with the table moved to RAM still leaves no room for KV cache on a 32 GB card.

Downloading the quant's own slot 2 (11.52 GB) beside `engram/...IQ4_NL.gguf_file`, which is the same tensor. One file, one name.

`--ple` with the table as a separate extra shard. It is the same result with two names for one file and a flag that has to be maintained; the table takes its slot and the quant needs no `--ple`.

`--cpu-moe` or `--n-cpu-moe` here. At Q4_K_M the experts fit on the card; moving them to RAM would cost throughput for memory the host does not need to spend.

Loaded MTP draft with `--spec-type draft-mtp`. It is recorded as a fact and left off until a measured baseline exists; a speculative flag without a before-number is not a decision.

A host publish on `4001`. [ADR-0013](13-llm-namespace.md) rejects it, and nothing changes.

## Cost

The model disk needs 38.1 GB, and the old `HuiHui/qwen3.8/model_q8.gguf` (29.0 GB) is not deleted by this change. Slot 2 must be written as `Qwen4-35B-A3B-UD-Q4_K_M-00002-of-00002.gguf`; llama.cpp checks the split numbering, and a table under its `engram/` name fails to load.

`qwen38` has to stop before `qwen4` starts: one card, one server. The router answers with a connection error for every model group while the swap is in progress, and for `qwen3.6` afterwards as before.

Start is dominated by reading 35.2 GB from the external disk. The 120 s healthcheck start period of [ADR-0013](13-llm-namespace.md) is kept; it was sized for a 29 GB dense load.

## Risk

The host's NVIDIA kernel module is 580.178.04 while the userspace libraries are 580.196.07, and `/var/run/reboot-required` is set. `nvidia-smi` on the host fails with `Driver/library version mismatch`; containers work because the image carries its own libraries. A `make up` that restarts the container is unaffected, but any host-side diagnostic needs the pending reboot, which is not part of this change.

`qwen3.8` is the only server `rag/chat` and the gateway's owl chat have ever used. Response style and refusal behaviour change with the model, and no consumer was tested against Qwen4. The router's model group is renamed, so a consumer that hard-codes `qwen3.8` gets `model not found` rather than a silent different answer.

The `Qwen/` directory on the model disk is `root:root 755`; the model is written to `Qwen4-35B-A3B/` beside it by the deploying user instead. A reader who expects the path to match the old `Qwen/<model>/` shape will not find it there.
