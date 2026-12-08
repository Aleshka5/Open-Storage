"""Workers keep user_id from the task document. They do not read HTTP headers."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODULES = (
    "qimg/workers.py",
    "qimg/processor.py",
    "qimg/orchestrator.py",
    "qimg/service.py",
)
_HEADER_READ = re.compile(r"request\.headers|X-Auth-")


def test_worker_modules_do_not_read_identity_headers():
    hits = []
    for rel in MODULES:
        text = (ROOT / rel).read_text(encoding="utf-8")
        for lineno, line in enumerate(text.splitlines(), 1):
            if _HEADER_READ.search(line):
                hits.append(f"{rel}:{lineno}: {line.strip()}")
    assert hits == []


def test_workers_take_user_id_from_the_task_document():
    text = (ROOT / "qimg" / "workers.py").read_text(encoding="utf-8")
    assert 'task["user_id"]' in text
