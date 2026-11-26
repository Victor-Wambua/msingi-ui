.PHONY: install test lint build docs dev

install:
	npm ci

test:
	npm test

lint:
	npm run lint && npm run typecheck

build:
	npm run build:all

dev:
	npm run build:lib && node scripts/prepare-docs.mjs && npx vite --config docs/vite.config.ts
