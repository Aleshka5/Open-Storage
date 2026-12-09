# Entry point for the rag stack. Every target runs from this directory:
#   cd deploy/rag && make up
# Build contexts in docker-compose.yaml are relative to this file. rag-edge,
# chat and frontend build from src/rag/<service>. file-collector, processor
# and deletion-worker build from the repository root, because their image copies
# src/rag/common beside the service; their Dockerfile is deploy/rag/<service>/.
# ocr and embedding are not services here. publish-ocr-embedding publishes them.
# Mongo, MinIO and RabbitMQ are the common namespace on common_network.

include ../../scripts/engine.mk
COMPOSE ?= $(ENGINE) compose -f docker-compose.yaml

SERVICES = rag-edge file-collector processor deletion-worker chat frontend
# Not in this compose file. `test` still runs them.
TEST_SERVICES = $(SERVICES) embedding ocr

# Empty or unset values are a failed doctor. Compose interpolation uses the same
# names and refuses the whole file on the first empty required key.
REQUIRED_ENV = REGISTRY MONGODB_URI S3_ACCESS_KEY S3_SECRET_KEY LLM_API_KEY LLM_BASE_URL LLM_MODEL

BUILT_SERVICES = $(SERVICES)
IMAGE_REPOS = rag/rag-edge rag/file-collector rag/processor rag/deletion-worker rag/chat rag/frontend
# Same repositories as the CPU images. -cuda is the Dockerfile cuda target (ADR-0023).
# Kept out of IMAGE_REPOS: check-images requires each repo to appear in compose config.
OCR_EMBED_REPOS = rag/ocr rag/embedding

.PHONY: up down restart rebuild rebuild-all release publish-ocr-embedding ps logs doctor test

# Recreates the containers whose definition changed. The common namespace
# (mongo, minio, rabbitmq) is not this file's to recreate.
up: doctor pull-images
	$(COMPOSE) up -d

# `down` drops the stack and its networks. The qdrant volume stays.
# This file does not define a model-cache volume.
down:
	$(COMPOSE) down

restart:
	$(COMPOSE) restart

# A code change needs a fresh image. Under podman's buildah the cached layer keys
# on the COPY instruction, not on the file contents, so a plain `up --build` can
# bake the previous source into a "new" image. This target refreshes rag-edge;
# `rebuild-all` does every service.
rebuild: doctor
	$(COMPOSE) build --no-cache rag-edge
	$(COMPOSE) up -d --no-deps --force-recreate --pull never rag-edge

rebuild-all: doctor
	$(COMPOSE) build --no-cache $(SERVICES)
	$(COMPOSE) up -d --force-recreate --pull never

release: doctor publish-images publish-ocr-embedding

# Default target is the CPU image (unsuffixed tag). --target cuda is the -cuda tag.
# Podman --no-cache comes from BUILD_FLAGS in scripts/images.mk.
publish-ocr-embedding:
	@test -n "$(REGISTRY)" || { echo "release: REGISTRY is missing or empty" >&2; exit 1; }
	@set -eu; \
	for repo in $(OCR_EMBED_REPOS); do \
	  service=$${repo#rag/}; \
	  context=../../src/rag/$$service; \
	  $(ENGINE) build $(BUILD_FLAGS) -f "$$context/Dockerfile" \
	    -t "$(REGISTRY)/$$repo:$(DATE)" "$$context"; \
	  $(ENGINE) build $(BUILD_FLAGS) -f "$$context/Dockerfile" \
	    --target cuda -t "$(REGISTRY)/$$repo:$(DATE)-cuda" "$$context"; \
	  $(ENGINE) tag "$(REGISTRY)/$$repo:$(DATE)" "$(REGISTRY)/$$repo:latest"; \
	  $(ENGINE) tag "$(REGISTRY)/$$repo:$(DATE)-cuda" "$(REGISTRY)/$$repo:latest-cuda"; \
	  $(ENGINE) push "$(REGISTRY)/$$repo:$(DATE)"; \
	  $(ENGINE) push "$(REGISTRY)/$$repo:$(DATE)-cuda"; \
	  $(ENGINE) push "$(REGISTRY)/$$repo:latest"; \
	  $(ENGINE) push "$(REGISTRY)/$$repo:latest-cuda"; \
	done
	@echo "release: $(DATE) rag/ocr and rag/embedding pushed; latest and latest-cuda moved"

ps:
	$(COMPOSE) ps

logs:
	$(COMPOSE) logs -f --tail=100

# Compose must parse, and every required key in .env must be non-empty.
# A missing key exits before `up` applies any of the file.
# The value is read the way compose reads it: a bare `KEY=`, `KEY=""` and
# `KEY=   ` are all empty.
doctor:
	test -f .env.example
	test -f .env
	@missing=0; \
	for key in $(REQUIRED_ENV); do \
	  value=$$(sed -n "s/^$${key}=//p" .env | tail -n 1); \
	  case "$$value" in \
	    ""|\"\"|\x27\x27) \
	      echo "doctor: $$key is missing or empty" >&2; \
	      missing=1 ;; \
	  esac; \
	done; \
	if [ $$missing -ne 0 ]; then exit 1; fi
	$(COMPOSE) config >/dev/null
	@$(MAKE) --no-print-directory check-images
	@echo "doctor: ok"

test:
	@set -e; \
	for service in $(TEST_SERVICES); do \
	  echo "== $$service"; \
	  cd ../../src/rag/$$service && uv run --no-sync pytest -q; \
	done

include ../../scripts/images.mk
