# ADR-0018 The qwen4 server trades KV precision for context and drops MTP

## Status

Accepted

## Decision

The `qwen4` server runs at 524288 context, one slot, Flash Attention on, and a `q4_0` KV cache. The MTP draft model is not loaded.

| Flag | Value | Why |
|---|---|---|
| `--ctx-size` | 524288 | the depth the card affords once KV is quantized |
| `--parallel` | 1 | one user; the default four slots divided context and buffers |
| `-fa` | `on` | 1315 -> 1876 t/s prompt processing at equal context |
| `-ctk` / `-ctv` | `q4_0` | 20 KiB/token at f16 becomes 5 KiB/token |
| `--spec-type draft-mtp` | absent | see Rejected |

[ADR-0017](17-qwen4-replaces-qwen38.md) set 32768 context with reasoning `auto`. That was a guess before the card had run the model. The context is the one number this ADR changes.

## Measurements

Host: Tesla V100 32 GB, one card. Each row is a `/v1/chat/completions` call on the shipped weights, `UD-Q4_K_M` with the engram table in system RAM.

| Config | Context | Slots | KV | MTP | VRAM | Generation |
|---|---|---|---|---|---|---|
| As found (pinned by the previous container) | 262144 | 4 | f16 | no | 30895 MiB | 12.0 t/s |
| `-fa on`, one slot | 262144 | 1 | q8_0 | no | 27659 MiB | 16.9 t/s |
| + MTP | 262144 | 1 | q8_0 | yes | 30849 MiB | 15.1 t/s |
| deep, no MTP | 524288 | 1 | q4_0 | no | 28861 MiB | **30.3 t/s** |
| deep + MTP | 393216 | 1 | q4_0 | yes | 31211 MiB | 17.8 t/s |

Generation is the median of three 400-token completions on one technical prompt at temperature 0.3. The 524288 row is the shipped configuration.

A needle-in-a-haystack check passes at 10446 prompt tokens: a nine-character code placed mid-prompt comes back verbatim in the answer, 25.2 t/s.

## Rejected

`--spec-type draft-mtp` with the `Q8_0` draft. It is the best trick on paper and the weakest in practice here. On short single-token answers it nearly doubles generation (16.9 -> 32.2 t/s), but on the 400-token technical prompt it lands at 15.1 t/s, below the 30.3 t/s of the deep configuration it would displace. It also costs 3.2 GB, which at 524288 context does not fit: that attempt aborted in `cudaMalloc` with 857 MiB unallocated. Keeping a flag whose gain is prompt-shaped, on a card with 3.9 GB of headroom, buys a failure mode.

`q8_0` KV at 524288. 5.4 GB of cache against 2.7 GB at `q4_0`; the fixed cost of weights, the vision projector and the compute buffers is 28289 MiB, so q8_0 KV needs 33409 MiB and the card has 32768. It starts and then dies under load.

`q4_0` KV at 1048576. 10240 MiB of cache, 38529 MiB total. The card holds roughly 524288 and no more.

`--reasoning off`. The previous container was started with it. Qwen4's chat template treats `reasoning_effort=off` as conflicting with a server launched in thinking mode and raises `Conflicting thinking settings` inside the Jinja template, so every request that asks for no thinking fails with a 500. Leaving the server at its default and letting the caller pass `reasoning_effort` per request is the only combination that works.

`--reasoning auto` from [ADR-0017](17-qwen4-replaces-qwen38.md) is what ships: it is the default, and it accepts both a thinking and a non-thinking request.

Keeping four slots. `n_slots = 4` divided both context and KV across slots and did nothing for a single caller.

## Cost

KV precision is `q4_0`, not `f16`. Attention keys and values lose precision at depth; the model is hybrid, with attention in only 10 of 41 layers, so the exposure is narrower than a dense model's, and the needle test above is the check that ran. A consumer that needs exact recall over very long spans should be tested against this configuration rather than assumed to work.

The fixed cost leaves 3907 MiB free. A request that fills 524288 tokens has no headroom for a second concurrent sequence, which is the point of `--parallel 1`.

Start takes about 55 s to listen and a further 30 s to answer; the healthcheck start period is 240 s.

## Risk

`q4_0` KV is the setting most likely to be regretted, and it is invisible in output until it is not. If a consumer reports lost detail on long documents, `-ctk q8_0 -ctv q8_0` at 262144 context is the measured fallback: 27659 MiB, 16.9 t/s.

The MTP draft file stays on disk and unused. A later llama.cpp build with a cheaper draft, or a second card, reopens the comparison.

The router must be restarted whenever `qwen4` is recreated. LiteLLM opens keep-alive connections to `qwen4:4001` at start and does not re-resolve the name when the server container is replaced; every completion then fails with `OpenAIException - Connection error` and a 500 at the router while `qwen4` answers `{"status":"ok"}` and a direct `curl` from the router container returns 200. DNS and TCP from the router are fine at the same time, which is what makes the failure look like a credential or network fault. Restarting `litellm-proxy-server` clears it. A `podman compose restart qwen4` does not, because it keeps the address; a `podman rm` plus `up` does not either, because the router is not restarted with it.

