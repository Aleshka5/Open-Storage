> **ID:** US-22 task-01
> **Status:** TODO
> **Specs:** [US-22](../init.md), [US-21](../../us-21-image-namespace/init.md), [repository layout](../../../repository-layout.md)

## Overview

The web image's code moves from `../qwen-image-service` into `src/image/qwen-image/`. Nothing about behaviour changes here except the directory. The old tree stays on disk.

## Goals

- `src/image/qwen-image/app`, `qimg`, `frontend`, and `tests` hold the code, together with `pyproject.toml`, `uv.lock`, `wsgi.py`, and `pytest.ini`.
- Tests stay at `src/image/qwen-image/tests/`.
- `.venv`, `node_modules`, `dist`, `__pycache__`, `.pytest_cache`, `.ruff_cache`, and `.env` are not copied.
- `inference/`, the GPU `Dockerfile`, and `tests/test_inference_app.py` stay in `../qwen-image-service`. That test imports the GPU package.
- The old tree is not deleted and not edited.

## Non-goals

- A new compose file. That is [task-02](task-02-compose.md).
- The identity header change. That is [US-23](../../us-23-image-identity/init.md).
- Copying the old tree's `docs/` verbatim. That page is [task-03](task-03-docs.md).
- Copying Mongo, MinIO, or RabbitMQ data.

## Definition of Done

- [ ] `src/image/qwen-image/` contains `app/`, `qimg/`, `frontend/`, `tests/`, `pyproject.toml`, `uv.lock`, `wsgi.py`, and `pytest.ini`.
- [ ] A listing of the copy contains no `.venv`, `node_modules`, `dist`, `__pycache__`, `.pytest_cache`, `.ruff_cache`, or `.env`.
- [ ] `inference/`, the GPU `Dockerfile`, and `tests/test_inference_app.py` are absent under `src/image/` and still present in `../qwen-image-service`.
- [ ] `../qwen-image-service` is still present.
