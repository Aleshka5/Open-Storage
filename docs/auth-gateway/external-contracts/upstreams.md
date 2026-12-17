# Product resources

Applications outside this namespace. Gateway reaches them by the upstream name. They receive [identity v1](identity-v1.md) when the route is authorized.

| Resource | Upstream | Host | Policy |
|---|---|---|---|
| storage | `app:8000` | `storage.filenkov.store` | `service(storage, family, admin)` except `/health` |
| image | `qwen-image:8000` on `image_network` | `image.filenkov.store` | `service(image, family, admin)` except `/healthz`. Namespace [image/init.md](../../image/init.md) |
| rag | `rag-edge:8080` on `rag_network` | `rag.filenkov.store` | `service(rag, family, admin)` except `/health`. Namespace [rag/init.md](../../rag/init.md) |
| audio API | `audio-api:8000` on `audio_network` | `audio.filenkov.store` `/api/**` and `/health` | service role, health public. Namespace [audio/init.md](../../audio/init.md) |
| audio UI | `frontend:80` on `audio_network` | `audio.filenkov.store` other paths | `session`. Namespace [audio/init.md](../../audio/init.md) |
| observer | `grafana:3000` | `observer.filenkov.store` | `session`, plus Grafana's own login. `/api/health` public |
| demo | `demo:80` on `demo_network` | `demo.filenkov.store` | `session` except `/health`. Namespace [demo/init.md](../../demo/init.md) |
| meet | `127.0.0.1:8000` from Caddy | `meet.filenkov.store` | Not a gateway host. No SSO. LAN / WireGuard gate is in Caddy. |
| switch | `192.168.1.102:8095` | `filenkov.store` `/api/services` | `GET` is `session`, the rest is `admin`. Gateway injects `X-Service-Token`. The process is host `switch.service`, not the `switch` container ([US-26](../../user_stories/us-26-models-namespace/init.md) still names that container). |
| litellm | `litellm-proxy-server:4000` | none | Declared in `upstreams` and read by the in-process owl: `POST /api/chat` goes through the `llm:` block pointing at this address ([llm/init.md](../../llm/init.md)). No host route names it. |

`hermes.filenkov.store` and `lite-llm.filenkov.store` are not in this table. Proxy forwards them to local ports. They keep their own authentication.

Consumers that still read `X-User-Id`, `X-Storage-Role`, `X-Auth-User-Id`, or `X-Auth-Role` have to move to v1 in the same release as this namespace. Known consumers: WebStorage, RAG-Chat (moves in as the [rag](../../rag/init.md) namespace by US-16), ASR-Service (moves in as the [audio](../../audio/init.md) namespace by US-18). Switch-Service already takes `X-Service-Token` from the edge.
