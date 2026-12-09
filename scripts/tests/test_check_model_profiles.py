"""The catalogue profile check fails when that set changes."""

from __future__ import annotations

import copy
import sys
from pathlib import Path

import pytest

SCRIPTS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPTS))

from check_model_profiles import load, main, problems  # noqa: E402


def _row(doc: dict, service_id: str) -> dict:
    return next(item for item in doc["services"] if item["id"] == service_id)


def test_catalogue_matches() -> None:
    assert problems(load()) == []


def test_cli_exits_zero() -> None:
    assert main() == 0


def _drop_profile(service_id: str, name: str):
    def mutate(doc: dict) -> None:
        del _row(doc, service_id)["profiles"][name]

    return mutate


def _set_qwen_cpu(doc: dict) -> None:
    _row(doc, "qwen4")["profiles"]["cpu"] = {"available": False}


def _set_image_cpu(doc: dict) -> None:
    _row(doc, "image")["profiles"]["cpu"] = {"available": False}


def _ocr_gpu_image(doc: dict) -> None:
    _row(doc, "ocr")["profiles"]["gpu"]["image"] = "${REGISTRY}/rag/ocr:${IMAGE_TAG}"


def _ocr_gpu_devices(doc: dict) -> None:
    _row(doc, "ocr")["profiles"]["gpu"]["devices"] = ["nvidia.com/gpu=0"]


def _ocr_gpu_ngl(doc: dict) -> None:
    _row(doc, "ocr")["profiles"]["gpu"]["env"]["OCR_LLAMA_NGL"] = "0"


def _ocr_gpu_claim(doc: dict) -> None:
    _row(doc, "ocr")["profiles"]["gpu"]["claim"] = {"ram_mib": 1024, "vram_mib": 1024}


def _embedding_cpu_ngl(doc: dict) -> None:
    _row(doc, "embedding")["profiles"]["cpu"]["env"]["EMBEDDING_LLAMA_NGL"] = "999"


def _embedding_cpu_cuda_tag(doc: dict) -> None:
    image = "${REGISTRY}/rag/embedding:${IMAGE_TAG}-cuda"
    _row(doc, "embedding")["profiles"]["cpu"]["image"] = image


def _diarizer_device(doc: dict) -> None:
    _row(doc, "diarizer")["profiles"]["cpu"]["env"]["DEVICE"] = "cuda"


def _diarizer_allow(doc: dict) -> None:
    del _row(doc, "diarizer")["profiles"]["cpu"]["env"]["ALLOW_CPU_MODELS"]


def _diarizer_devices(doc: dict) -> None:
    _row(doc, "diarizer")["profiles"]["cpu"]["devices"] = ["nvidia.com/gpu=0"]


def _asr_vram(doc: dict) -> None:
    _row(doc, "asr-worker")["profiles"]["cpu"]["claim"]["vram_mib"] = 1


def _asr_port(doc: dict) -> None:
    _row(doc, "asr-worker")["profiles"]["cpu"]["ports"] = ["127.0.0.1:18020:8020"]


def _ocr_gpu_port(doc: dict) -> None:
    _row(doc, "ocr")["profiles"]["gpu"]["ports"] = ["127.0.0.1:18090:8090"]


@pytest.mark.parametrize(
    "mutate",
    [
        _drop_profile("ocr", "cpu"),
        _drop_profile("embedding", "gpu"),
        _drop_profile("diarizer", "cpu"),
        _drop_profile("asr-worker", "gpu"),
        _set_qwen_cpu,
        _set_image_cpu,
        _ocr_gpu_image,
        _ocr_gpu_devices,
        _ocr_gpu_ngl,
        _ocr_gpu_claim,
        _embedding_cpu_ngl,
        _embedding_cpu_cuda_tag,
        _diarizer_device,
        _diarizer_allow,
        _diarizer_devices,
        _asr_vram,
        _asr_port,
        _ocr_gpu_port,
    ],
)
def test_profile_change_fails(mutate) -> None:
    doc = copy.deepcopy(load())
    mutate(doc)
    assert problems(doc)
