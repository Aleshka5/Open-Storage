"""deploy/image compose, the web Dockerfile, and the published image name.

Three processes run one web image: qwen-image, qimg-processor, and
qimg-orchestrator. None publishes a port or requests a GPU. The GPU image
stays in the old tree and is not required here.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

SERVICE = Path(__file__).resolve().parent.parent
REPO = SERVICE.parents[2]
DEPLOY = REPO / "deploy" / "image"
COMPOSE = (DEPLOY / "docker-compose.yaml").read_text(encoding="utf-8")
WEBFILE = (DEPLOY / "qwen-image" / "Dockerfile").read_text(encoding="utf-8")
ENV_EXAMPLE = (DEPLOY / ".env.example").read_text(encoding="utf-8")
MAKEFILE = (DEPLOY / "Makefile").read_text(encoding="utf-8")
IMAGES = (REPO / "docs" / "images.md").read_text(encoding="utf-8")

IMAGE = "${REGISTRY:?REGISTRY is required}/image/qwen-image:${IMAGE_TAG:-latest}"
IMAGE_NETWORK = "image_network"
COMMON_NETWORK = "common_network"
MODELS_NETWORK = "models_network"


def _block(text: str, key: str, indent: int) -> str:
    """Body of a YAML key at a given indent, without sibling keys at that indent."""
    prefix = " " * indent + key + ":"
    lines = text.splitlines()
    start = None
    for i, line in enumerate(lines):
        if line == prefix or line.startswith(prefix + " "):
            start = i + 1
            break
    assert start is not None, f"missing key {key!r} at indent {indent}"
    body: list[str] = []
    for line in lines[start:]:
        if not line.strip() or line.lstrip().startswith("#"):
            body.append(line)
            continue
        current = len(line) - len(line.lstrip(" "))
        if current <= indent:
            break
        body.append(line)
    return "\n".join(body)


def _yaml_keys(block: str, indent: int) -> list[str]:
    keys = []
    for line in block.splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if len(line) - len(line.lstrip(" ")) != indent:
            continue
        text = line.strip()
        if text.startswith("- "):
            text = text[2:].strip()
        keys.append(text.rsplit(":", 1)[0].strip())
    return keys


def _instruction(text: str, keyword: str) -> str:
    joined = re.sub(r"\\\n\s*", " ", text)
    matches = [line for line in joined.splitlines() if line.startswith(keyword + " ")]
    assert len(matches) == 1, f"expected exactly one {keyword} instruction"
    return matches[0][len(keyword) + 1 :].strip()


def _option(tokens: list[str], name: str) -> list[str]:
    values = []
    for i, token in enumerate(tokens):
        if token == name and i + 1 < len(tokens):
            values.append(tokens[i + 1])
        elif token.startswith(name + "="):
            values.append(token.split("=", 1)[1])
    return values


def test_images_md_lists_the_web_repository():
    assert "| image | `image/qwen-image` |" in IMAGES


def test_compose_runs_three_processes_from_one_image():
    services = _block(COMPOSE, "services", indent=0)
    assert _yaml_keys(services, 2) == ["qwen-image", "qimg-processor", "qimg-orchestrator"]

    for name in ("qwen-image", "qimg-processor", "qimg-orchestrator"):
        body = _block(services, name, indent=2)
        assert f"image: {IMAGE}" in body
        assert f"container_name: {name}" in body
        assert "env_file: .env" in body

    web = _block(services, "qwen-image", indent=2)
    assert "context: ../../src/image/qwen-image" in web
    assert "dockerfile: ../../../deploy/image/qwen-image/Dockerfile" in web
    dockerfile = (REPO / "src" / "image" / "qwen-image" / "../../../deploy/image/qwen-image/Dockerfile").resolve()
    assert dockerfile == DEPLOY / "qwen-image" / "Dockerfile"
    assert dockerfile.is_file()
    assert "INFERENCE_URL: http://qwen-inference:8010" in web
    assert _yaml_keys(_block(web, "networks", indent=4), 6) == [
        IMAGE_NETWORK,
        COMMON_NETWORK,
        MODELS_NETWORK,
    ]
    assert "healthcheck:" not in web
    assert "command:" not in web

    processor = _block(services, "qimg-processor", indent=2)
    assert 'command: ["python", "-m", "qimg.processor"]' in processor
    assert "disable: true" in _block(processor, "healthcheck", indent=4)
    assert _yaml_keys(_block(processor, "networks", indent=4), 6) == [COMMON_NETWORK]
    assert "INFERENCE_URL" not in processor
    assert "build:" not in processor

    orchestrator = _block(services, "qimg-orchestrator", indent=2)
    assert 'command: ["python", "-m", "qimg.orchestrator"]' in orchestrator
    assert "disable: true" in _block(orchestrator, "healthcheck", indent=4)
    assert "INFERENCE_URL: http://qwen-inference:8010" in orchestrator
    assert _yaml_keys(_block(orchestrator, "networks", indent=4), 6) == [
        COMMON_NETWORK,
        MODELS_NETWORK,
    ]
    assert "build:" not in orchestrator


def test_compose_publishes_nothing_and_uses_the_new_networks():
    assert not re.search(r"^\s*ports:", COMPOSE, re.MULTILINE)
    assert "8000:8000" not in COMPOSE
    assert not re.search(r"^\s*depends_on:", COMPOSE, re.MULTILINE)
    assert "open_network" not in COMPOSE
    assert "deploy_auth_network" not in COMPOSE
    assert "nvidia.com/gpu" not in COMPOSE
    assert "devices:" not in COMPOSE
    assert "qwen-outputs" not in COMPOSE
    assert not re.search(r"^\s*volumes:", COMPOSE, re.MULTILINE)
    assert "qwen-inference" not in _yaml_keys(_block(COMPOSE, "services", indent=0), 2)

    declared = _block(COMPOSE, "networks", indent=0)
    assert _yaml_keys(declared, 2) == [IMAGE_NETWORK, COMMON_NETWORK, MODELS_NETWORK]
    image_net = _block(declared, IMAGE_NETWORK, indent=2)
    assert "external" not in image_net
    assert "name: image_network" in image_net
    for name in (COMMON_NETWORK, MODELS_NETWORK):
        body = _block(declared, name, indent=2)
        assert "external: true" in body
        assert f"name: {name}" in body


def test_web_dockerfile_is_the_cpu_image():
    cmd = json.loads(_instruction(WEBFILE, "CMD"))
    assert cmd[0] == "gunicorn"
    assert _option(cmd, "--bind") == ["0.0.0.0:8000"]
    assert _option(cmd, "--workers") == ["1"]
    assert _option(cmd, "--threads") == ["8"]
    assert _option(cmd, "--timeout") == ["0"]
    assert cmd[-1] == "wsgi:app"

    healthcheck = _instruction(WEBFILE, "HEALTHCHECK")
    assert re.search(r"CMD .*curl .*:8000/healthz\b", healthcheck)

    assert "uv sync --frozen --no-dev --no-install-project" in WEBFILE
    assert "--group ml" not in WEBFILE
    assert "nvidia" not in WEBFILE.lower()
    assert "python:3.10-slim" in WEBFILE
    copies = [line for line in WEBFILE.splitlines() if line.startswith("COPY")]
    assert "COPY --chown=service:service app ./app" in copies
    assert "COPY --chown=service:service qimg ./qimg" in copies
    assert not any("inference" in line for line in copies)


def test_makefile_pulls_on_up_and_doctor_rejects_empty_keys():
    assert "include ../../scripts/engine.mk" in MAKEFILE
    assert "include ../../scripts/images.mk" in MAKEFILE
    assert "IMAGE_REPOS = image/qwen-image" in MAKEFILE
    assert "BUILT_SERVICES = qwen-image" in MAKEFILE
    assert re.search(r"^up: doctor pull-images$", MAKEFILE, re.MULTILINE)
    assert re.search(r"^release: doctor publish-images$", MAKEFILE, re.MULTILINE)
    assert re.search(r"^\t\$\(COMPOSE\) up -d$", MAKEFILE, re.MULTILINE)
    assert "--build" not in MAKEFILE
    for key in ("REGISTRY", "RABBIT_URL", "MINIO_ACCESS_KEY", "MINIO_SECRET_KEY", "SETTINGS_SECRET"):
        assert key in MAKEFILE.split("REQUIRED_ENV =", 1)[1].splitlines()[0]


def test_env_example_leaves_required_secrets_empty():
    assert "REGISTRY=registry.filenkov.store" in ENV_EXAMPLE
    for key in ("RABBIT_URL", "MINIO_ACCESS_KEY", "MINIO_SECRET_KEY", "SETTINGS_SECRET"):
        assert re.search(rf"^{key}=\s*$", ENV_EXAMPLE, re.MULTILINE), key
    assert "change-me" not in ENV_EXAMPLE
    assert "INFERENCE_URL=" not in ENV_EXAMPLE
