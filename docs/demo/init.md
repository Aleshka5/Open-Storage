# demo

The Clef-2 decision demo page. One page, one network pair (`demo_network`, `models_network`), one env file, one compose file. The decision is [ADR-0026](../../adrs/26-clef2-runtime-and-demo.md), which supersedes [ADR-0014](../../adrs/14-demo-namespace.md) for the page.

## Services

| Service | Container | DNS name | Port | Host publish | Networks |
|---|---|---|---|---|---|
| `frontend` | `demo-frontend` | `demo` | 80 | no | `demo_network`, `models_network` |

The gateway joins `demo_network` and forwards `demo.filenkov.store` to `demo:80`. `/health` is public. Every other path is `session`.

The page is the Clef-2 demo (`src/demo/frontend`): a state field (JSON or plain text), a question builder for `choice`, `noul`, and `score`, and the probabilities returned by the model. Three example records are bundled. The page posts to `/api/systemone`; nginx proxies that path to `http://clef2:8092/v1/systemone` on `models_network` and adds `Authorization: Bearer ${LLM_API_KEY}` from the container env. The browser never holds the key.

`clef2` is not part of this compose. It is catalogue id `clef2` in [deploy/models/services.yaml](../../deploy/models/services.yaml), started by Switch. When it is `off` the page shows the proxy error. `clef2` is `gpu` only while `qwen4` is `off` ([models](../models/init.md)).

## Schema

```mermaid
flowchart LR
  P["proxy"]
  G["gateway"]
  F["demo :80"]
  C["clef2 :8092"]

  P -->|"demo.filenkov.store → 127.0.0.1:8083"| G
  G -->|"demo_network"| F
  F -->|"/api/systemone on models_network"| C
```

`make up` in `deploy/demo/` creates `demo_network` and starts the page. `models_network` must exist (`deploy/models`). Recreate the gateway after `demo_network` exists, or the gateway compose cannot attach. The image takes `LLM_API_KEY` in the namespace `.env`; `make doctor` fails when it is empty.
