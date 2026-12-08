# Entry point for the image stack. Every target runs from this directory:
#   cd deploy/image && make up
# Build context in docker-compose.yaml is src/image/qwen-image.
# The Dockerfile is deploy/image/qwen-image/Dockerfile.
# Mongo, MinIO and RabbitMQ are the common namespace on common_network.
# qwen-inference is not started here. The archive is MinIO, not a volume.

include ../../scripts/engine.mk
COMPOSE ?= $(ENGINE) compose -f docker-compose.yaml

SERVICES = qwen-image qimg-processor qimg-orchestrator

# Empty or unset values are a failed doctor. Compose interpolation uses the same
# names and refuses the whole file on the first empty required key.
REQUIRED_ENV = REGISTRY RABBIT_URL MINIO_ACCESS_KEY MINIO_SECRET_KEY SETTINGS_SECRET

# One published image. The workers run it with a different command.
BUILT_SERVICES = qwen-image
IMAGE_REPOS = image/qwen-image

.PHONY: up down restart rebuild rebuild-all release ps logs doctor test

# Recreates the containers whose definition changed. The common namespace
# (mongo, minio, rabbitmq) is not this file's to recreate.
up: doctor pull-images
	$(COMPOSE) up -d

# `down` drops the stack and its networks. No data volume is declared here.
down:
	$(COMPOSE) down

restart:
	$(COMPOSE) restart

rebuild: doctor
	$(COMPOSE) build --no-cache qwen-image
	$(COMPOSE) up -d --no-deps --force-recreate --pull never qwen-image

rebuild-all: doctor
	$(COMPOSE) build --no-cache $(BUILT_SERVICES)
	$(COMPOSE) up -d --force-recreate --pull never

release: doctor publish-images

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
	cd ../../src/image/qwen-image && uv run --no-sync pytest -q

include ../../scripts/images.mk
