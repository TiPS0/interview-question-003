.PHONY: install dev dev-docker-back docker-up docker-down test test-front test-back

install:
	npm install
	npm --prefix frontend install

dev:
	npm run dev

dev-docker-back:
	npm run dev:docker-back

docker-up:
	docker compose up --build -d

docker-down:
	docker compose down

test-front:
	npm run test:front

test-back:
	npm run test:back

test:
	npm test
