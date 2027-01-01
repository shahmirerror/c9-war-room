.PHONY: setup data web art run test
STL_DATA_DIR ?= ../stl-hackathon-2026-grid-starter

setup: data web
data:
	uv sync --frozen
	uv run --frozen python -m pipeline.build "$(STL_DATA_DIR)"
web:
	npm --prefix app/web ci --no-audit --no-fund
	npm --prefix app/web run build
art:
	uv run --frozen python -m pipeline.art --all-splashes
run:
	uv run --frozen uvicorn app.api.main:app --host 127.0.0.1 --port 3010
test:
	uv run --frozen ruff check pipeline app/api tests launch.py tools
	uv run --frozen python -m pytest -q
	npm --prefix app/web run check

.PHONY: practice
practice:
	WAR_ROOM_MODE=practice uv run --frozen --no-dev uvicorn app.api.main:app --host 127.0.0.1 --port 3011
