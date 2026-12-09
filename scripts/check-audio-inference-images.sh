#!/usr/bin/env bash
# Locks deploy/audio so doctor, pull, and up do not require diarizer or asr-worker.
# Those images are published by publish-workers and started by Switch. Does not push.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
makefile="$root/deploy/audio/Makefile"
compose="$root/deploy/audio/docker-compose.yaml"

image_repos=$(sed -n 's/^IMAGE_REPOS = //p' "$makefile")
worker_repos=$(sed -n 's/^WORKER_REPOS = //p' "$makefile")
required=$(sed -n 's/^REQUIRED_ENV = //p' "$makefile")
test -n "$image_repos"
test "$worker_repos" = "audio/diarizer audio/asr-worker"

for repo in $worker_repos; do
  case " $image_repos " in
    *" $repo "*) echo "IMAGE_REPOS must not list $repo" >&2; exit 1 ;;
  esac
done

case " $required " in
  *HF_TOKEN*) echo "audio doctor must not require HF_TOKEN" >&2; exit 1 ;;
esac

example="$root/deploy/audio/.env.example"
if grep -E '^(HF_TOKEN|GPU_LEASE_URL|ASR_MODEL|DIARIZATION_MODEL)=' "$example" >/dev/null; then
  echo "audio .env.example must not list worker keys" >&2
  exit 1
fi

if grep -E '^  (diarizer|asr-worker):' "$compose" >/dev/null; then
  echo "audio compose must not define diarizer or asr-worker" >&2
  exit 1
fi

if grep -E 'image:.*audio/(diarizer|asr-worker)' "$compose" >/dev/null; then
  echo "audio compose must not start audio/diarizer or audio/asr-worker" >&2
  exit 1
fi

grep -F 'release: doctor publish-images publish-workers' "$makefile" >/dev/null
grep -F 'context=../../src/audio/$$service' "$makefile" >/dev/null
grep -F 'up: doctor pull-images' "$makefile" >/dev/null
grep -F '$(COMPOSE) up -d' "$makefile" >/dev/null

dry=$(make -C "$root/deploy/audio" -n publish-workers)
printf '%s\n' "$dry" | grep -F 'for repo in audio/diarizer audio/asr-worker' >/dev/null
printf '%s\n' "$dry" | grep -F 'push' >/dev/null

up=$(make -C "$root/deploy/audio" -n up)
if printf '%s\n' "$up" | grep -E 'diarizer|asr-worker' >/dev/null; then
  echo "make up must not name diarizer or asr-worker" >&2
  exit 1
fi

echo "check-audio-inference-images: ok"
