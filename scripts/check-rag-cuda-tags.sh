#!/usr/bin/env bash
# Locks deploy/rag image tags for rag/ocr and rag/embedding. Does not push.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
makefile="$root/deploy/rag/Makefile"
compose="$root/deploy/rag/docker-compose.yaml"

image_repos=$(sed -n 's/^IMAGE_REPOS = //p' "$makefile")
ocr_embed=$(sed -n 's/^OCR_EMBED_REPOS = //p' "$makefile")
test -n "$image_repos"
test "$ocr_embed" = "rag/ocr rag/embedding"

for repo in $image_repos; do
  case " $ocr_embed " in
    *" $repo "*) echo "IMAGE_REPOS must not list $repo" >&2; exit 1 ;;
  esac
  grep -F "/${repo}:" "$compose" >/dev/null || {
    echo "compose has no image for $repo" >&2
    exit 1
  }
done

compose_repos=$(grep -F 'image:' "$compose" | grep -F '/rag/' \
  | sed -E 's|.*/(rag/[^:]+):.*|\1|' | sort -u)
listed=$(printf '%s\n' $image_repos | sort -u)
test "$compose_repos" = "$listed"

if grep -E '^  (ocr|embedding):' "$compose" >/dev/null; then
  echo "rag compose must not define ocr or embedding" >&2
  exit 1
fi

if grep -E 'image:.*rag/(ocr|embedding)[^/]' "$compose" >/dev/null; then
  echo "compose must not start rag/ocr or rag/embedding" >&2
  exit 1
fi

example="$root/deploy/rag/.env.example"
if grep -E '^(HF_TOKEN|EMBEDDING_GGUF|OCR_MODEL|EMBEDDING_PORT|OCR_PORT)=' "$example" >/dev/null; then
  echo "rag .env.example must not list model-process keys" >&2
  exit 1
fi

grep -F 'release: doctor publish-images publish-ocr-embedding' "$makefile" >/dev/null
grep -F 'context=../../src/rag/$$service' "$makefile" >/dev/null
grep -F -- '-f "$$context/Dockerfile"' "$makefile" >/dev/null
grep -F -- '-t "$(REGISTRY)/$$repo:$(DATE)"' "$makefile" >/dev/null
grep -F -- '--target cuda -t "$(REGISTRY)/$$repo:$(DATE)-cuda"' "$makefile" >/dev/null
grep -F -- '-t "$(REGISTRY)/$$repo:$(DATE)-cuda"' "$makefile" >/dev/null
grep -F '$(REGISTRY)/$$repo:latest"' "$makefile" >/dev/null
grep -F '$(REGISTRY)/$$repo:latest-cuda"' "$makefile" >/dev/null
grep -F '$(ENGINE) build $(BUILD_FLAGS)' "$makefile" >/dev/null
grep -F '$(ENGINE) push "$(REGISTRY)/$$repo:$(DATE)"' "$makefile" >/dev/null
grep -F '$(ENGINE) push "$(REGISTRY)/$$repo:$(DATE)-cuda"' "$makefile" >/dev/null
grep -F '$(ENGINE) push "$(REGISTRY)/$$repo:latest"' "$makefile" >/dev/null
grep -F '$(ENGINE) push "$(REGISTRY)/$$repo:latest-cuda"' "$makefile" >/dev/null

if grep -F 'rag/ocr-cuda' "$makefile" >/dev/null || grep -F 'rag/embedding-cuda' "$makefile" >/dev/null; then
  echo "cuda images stay on rag/ocr and rag/embedding" >&2
  exit 1
fi

dry=$(make -C "$root/deploy/rag" -n publish-ocr-embedding)
printf '%s\n' "$dry" | grep -F 'for repo in rag/ocr rag/embedding' >/dev/null
printf '%s\n' "$dry" | grep -F -- '--target cuda' >/dev/null
printf '%s\n' "$dry" | grep -E '\$repo:[0-9]{4}-[0-9]{2}-[0-9]{2}-cuda' >/dev/null
printf '%s\n' "$dry" | grep -F '$repo:latest-cuda' >/dev/null
printf '%s\n' "$dry" | grep -E '\$repo:[0-9]{4}-[0-9]{2}-[0-9]{2}"' >/dev/null
printf '%s\n' "$dry" | grep -F '$repo:latest"' >/dev/null
printf '%s\n' "$dry" | grep -F 'push' >/dev/null

if command -v podman >/dev/null 2>&1; then
  engine=$(make -C "$root/deploy/rag" -n publish-ocr-embedding)
  printf '%s\n' "$engine" | grep -F -- '--no-cache' >/dev/null
  plain=$(make -C "$root/deploy/rag" -n publish-ocr-embedding BUILD_FLAGS=)
  if printf '%s\n' "$plain" | grep -F -- '--no-cache' >/dev/null; then
    echo "BUILD_FLAGS= must drop --no-cache" >&2
    exit 1
  fi
fi

echo "check-rag-cuda-tags: ok"
