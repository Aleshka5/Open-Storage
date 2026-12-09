#!/usr/bin/env python3
"""Fail when the Switch catalogue CPU/GPU profile set changes.

Reads deploy/models/services.yaml. Exit 0 when the set matches, 1 otherwise.
"""

from __future__ import annotations

import sys
from pathlib import Path

import yaml

REPO = Path(__file__).resolve().parents[1]
CATALOGUE = REPO / "deploy" / "models" / "services.yaml"

BOTH = ("ocr", "embedding", "diarizer", "asr-worker")
GPU_ONLY = ("qwen4", "image")

GPU_IMAGES = {
    "ocr": "${REGISTRY}/rag/ocr:${IMAGE_TAG}-cuda",
    "embedding": "${REGISTRY}/rag/embedding:${IMAGE_TAG}-cuda",
}
CPU_IMAGES = {
    "ocr": "${REGISTRY}/rag/ocr:${IMAGE_TAG}",
    "embedding": "${REGISTRY}/rag/embedding:${IMAGE_TAG}",
}
NGL = {"ocr": "OCR_LLAMA_NGL", "embedding": "EMBEDDING_LLAMA_NGL"}
GPU_CLAIMS = {
    "ocr": {"ram_mib": 4096, "vram_mib": 3072},
    "embedding": {"ram_mib": 1024, "vram_mib": 2304},
}
CPU_CLAIMS = {
    "ocr": {"ram_mib": 0, "vram_mib": 0},
    "embedding": {"ram_mib": 0, "vram_mib": 0},
}
ADDED = (
    ("ocr", "gpu"),
    ("embedding", "gpu"),
    ("diarizer", "cpu"),
    ("asr-worker", "cpu"),
)
AUDIO_CPU_RAM = {"diarizer": 0, "asr-worker": 8192}


def load(path: Path = CATALOGUE) -> dict:
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise SystemExit(f"{path}: catalogue is not a mapping")
    return data


def _index(doc: dict) -> dict[str, dict]:
    rows = doc.get("services")
    if not isinstance(rows, list):
        return {}
    found: dict[str, dict] = {}
    for row in rows:
        if isinstance(row, dict) and isinstance(row.get("id"), str):
            found[row["id"]] = row
    return found


def _has_key(node: object, name: str) -> bool:
    if isinstance(node, dict):
        if name in node:
            return True
        return any(_has_key(value, name) for value in node.values())
    if isinstance(node, list):
        return any(_has_key(item, name) for item in node)
    return False


def _profiles(services: dict[str, dict], service_id: str) -> dict | None:
    row = services.get(service_id)
    if row is None:
        return None
    profiles = row.get("profiles")
    if not isinstance(profiles, dict):
        return None
    return profiles


def problems(doc: dict) -> list[str]:
    errors: list[str] = []
    services = _index(doc)

    for service_id in BOTH:
        profiles = _profiles(services, service_id)
        if profiles is None:
            errors.append(f"{service_id}: missing cpu and gpu profiles")
            continue
        if set(profiles) != {"cpu", "gpu"}:
            errors.append(
                f"{service_id}: profiles must be cpu and gpu, got {sorted(profiles)}"
            )

    for service_id in GPU_ONLY:
        row = services.get(service_id)
        profiles = _profiles(services, service_id)
        if row is None or profiles is None or set(profiles) != {"gpu"}:
            keys = sorted(profiles) if isinstance(profiles, dict) else None
            errors.append(f"{service_id}: gpu profile only, got {keys}")
        elif _has_key(row, "cpu"):
            errors.append(f"{service_id}: cpu key is present")

    for service_id, image in GPU_IMAGES.items():
        profiles = _profiles(services, service_id)
        gpu = profiles.get("gpu") if profiles else None
        if not isinstance(gpu, dict):
            continue
        got = gpu.get("image")
        if got != image or not str(got).endswith(":${IMAGE_TAG}-cuda"):
            errors.append(f"{service_id}.gpu: image {got!r}")
        if gpu.get("devices") != ["nvidia.com/gpu=all"]:
            errors.append(f"{service_id}.gpu: devices {gpu.get('devices')!r}")
        env = gpu.get("env") if isinstance(gpu.get("env"), dict) else {}
        ngl_key = NGL[service_id]
        if env.get(ngl_key) != "999":
            errors.append(f"{service_id}.gpu: {ngl_key} is {env.get(ngl_key)!r}")
        if gpu.get("claim") != GPU_CLAIMS[service_id]:
            errors.append(f"{service_id}.gpu: claim {gpu.get('claim')!r}")

    for service_id, image in CPU_IMAGES.items():
        profiles = _profiles(services, service_id)
        cpu = profiles.get("cpu") if profiles else None
        if not isinstance(cpu, dict):
            continue
        got = cpu.get("image")
        tag = str(got).rsplit(":", 1)[-1] if isinstance(got, str) else ""
        if got != image or tag.endswith("-cuda"):
            errors.append(f"{service_id}.cpu: image {got!r}")
        env = cpu.get("env") if isinstance(cpu.get("env"), dict) else {}
        ngl_key = NGL[service_id]
        if env.get(ngl_key) != "0":
            errors.append(f"{service_id}.cpu: {ngl_key} is {env.get(ngl_key)!r}")
        if cpu.get("claim") != CPU_CLAIMS[service_id]:
            errors.append(f"{service_id}.cpu: claim {cpu.get('claim')!r}")

    for service_id, ram in AUDIO_CPU_RAM.items():
        profiles = _profiles(services, service_id)
        cpu = profiles.get("cpu") if profiles else None
        if not isinstance(cpu, dict):
            continue
        env = cpu.get("env") if isinstance(cpu.get("env"), dict) else {}
        if env.get("DEVICE") != "cpu":
            errors.append(f"{service_id}.cpu: DEVICE is {env.get('DEVICE')!r}")
        if env.get("ALLOW_CPU_MODELS") != "true":
            errors.append(
                f"{service_id}.cpu: ALLOW_CPU_MODELS is {env.get('ALLOW_CPU_MODELS')!r}"
            )
        if "devices" in cpu:
            errors.append(f"{service_id}.cpu: devices key is present")
        claim = cpu.get("claim") if isinstance(cpu.get("claim"), dict) else {}
        if claim.get("vram_mib") != 0:
            errors.append(f"{service_id}.cpu: vram_mib is {claim.get('vram_mib')!r}")
        if claim.get("ram_mib") != ram:
            errors.append(f"{service_id}.cpu: ram_mib is {claim.get('ram_mib')!r}")

    for service_id, name in ADDED:
        profiles = _profiles(services, service_id)
        profile = profiles.get(name) if profiles else None
        if isinstance(profile, dict) and "ports" in profile:
            errors.append(f"{service_id}.{name}: host ports {profile.get('ports')!r}")

    return errors


def main() -> int:
    found = problems(load())
    if found:
        for item in found:
            print(item, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
