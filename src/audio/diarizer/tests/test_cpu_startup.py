"""Startup gate: CPU weights load only when ALLOW_CPU_MODELS is set (US-35 D5)."""

from __future__ import annotations

import pytest

from app.application.ports.diarizer_model import ModelLoadError
from app.config import Settings
from app.infrastructure.pyannote_model import PyannoteDiarizer
from app.main import _build_model

_DENIED = "device_not_cuda_and_cpu_not_allowed"


def _spy_load(monkeypatch) -> list[str]:
    """Replace the weight download. Records the device the gate asked to load."""
    calls: list[str] = []

    def fake_load(self) -> None:
        calls.append(self._device)

    monkeypatch.setattr(PyannoteDiarizer, "load", fake_load)
    return calls


def test_cpu_with_allow_cpu_models_loads(monkeypatch):
    calls = _spy_load(monkeypatch)
    model = _build_model(Settings(device="cpu", allow_cpu_models=True))
    assert isinstance(model, PyannoteDiarizer)
    assert calls == ["cpu"]


def test_cpu_without_allow_cpu_models_raises_and_does_not_load(monkeypatch):
    calls = _spy_load(monkeypatch)
    with pytest.raises(ModelLoadError) as exc:
        _build_model(Settings(device="cpu", allow_cpu_models=False))
    assert str(exc.value) == _DENIED
    assert calls == []


def test_cuda_loads_without_allow_cpu_models(monkeypatch):
    calls = _spy_load(monkeypatch)
    model = _build_model(Settings(device="cuda", allow_cpu_models=False))
    assert isinstance(model, PyannoteDiarizer)
    assert calls == ["cuda"]


def test_settings_maps_allow_cpu_models_and_device_env(monkeypatch):
    monkeypatch.setenv("DEVICE", "cpu")
    monkeypatch.setenv("ALLOW_CPU_MODELS", "true")
    settings = Settings()
    assert settings.device == "cpu"
    assert settings.allow_cpu_models is True
