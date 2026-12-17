# ADR-0025 qwen4 loads Huihui UD-Q4_K_XL

## Status

Accepted

## Decision

The `qwen4` catalogue row loads `UD-Q4_K_XL` from `huihui-ai/Huihui-Qwen4-35B-A3B-abliterated-GGUF`, both shards, plus `mmproj-BF16.gguf`. Files live under `/media/aleksey/HardDisk/gguf_models/HuiHui-qwen4/model_q4_xl`, bind `/models`, read-only. `gguf_models/HuiHui` is root-owned, so this sibling directory is the writable path. The container path of shard 1 is the `--model` argument; llama.cpp reads shard 2 beside it. `--override-tensor per_layer_token_embd=CPU` stays.

Serving flags stay [ADR-0018](18-qwen4-context-and-kv.md): 524288 context, one slot, `-fa on`, `q4_0` KV. The 28861 MiB card claim is that measurement. The RAM claim is the n-gram shard, 10987 MiB.

[ADR-0017](17-qwen4-replaces-qwen38.md) still records the unsloth `UD-Q4_K_M` swap. It is not the live quant.

## Rejected

Loading only shard 1. The split GGUF is incomplete without slot 2.

Keeping `mmproj-F16.gguf` from the unsloth tree. This repository ships `mmproj-BF16.gguf`.
