# Mars Rover

A full-stack Mars Rover web app built with React, D3.js, SCSS modules, Express, PostgreSQL, and Nginx, packaged with a multi-stage Dockerfile and Docker Compose.

## Overview

This is an extended version of the Mars Rover kata. Each level generates a random grid with obstacles and places a start pad (A) and a target beacon (B) at least four moves apart, verified as solvable using breadth-first search. Players enter movement sequences (`F`, `B`, `L`, `R`) to navigate the rover to the beacon, with difficulty scaling across 10 levels as grid sizes grow from 6x6 to 10x10 and obstacle density increases.

Completed levels, highest level reached, fewest commands per level, and a simple leaderboard are persisted in PostgreSQL through the Express API.

## Architecture

Nginx acts as the single entry point on port 8080 (mapped to container port 80). It serves the compiled React static files for `/` and reverse-proxies `/api/*` requests to the Express container, which talks to the official PostgreSQL container over Docker's internal network.

- **web**: Multi-stage build compiling the React + Vite + SCSS client in Node, then copying only the static output into `nginx:1.27-alpine`.
- **api**: Express server built into a lean `node:22-alpine` runtime image with production dependencies only.
- **db**: Official `postgres:16-alpine` image configured via environment variables, backed by a named volume and initialised with `db/init.sql`.

## Running with Docker

Copy the example environment file and start the stack:

```bash
cp .env.example .env
docker compose up --build
```

The app will be available at `http://localhost:8080`.

To stop the containers while keeping database data intact:

```bash
docker compose down
```

## Running Tests

Tests are organised across unit, integration, and smoke layers:

- **Client unit and component tests** (Vitest and React Testing Library): rover movement rules, board generation, and UI components.
- **Server unit and integration tests** (Vitest and Supertest): score validation, personal best tracking, and Express HTTP routes.
- **End-to-end smoke test**: `scripts/smoke-test.sh` checks Nginx static serving, `/api/health`, writing an attempt, and reading progress back from Postgres.

```bash
# Client tests
npm --prefix client test

# Server tests
npm --prefix server test

# End-to-end smoke test (while Docker Compose is running)
./scripts/smoke-test.sh http://localhost:8080
```

## Project Structure

```text
.
├── Dockerfile            Multi-stage build for the client, API, and Nginx images
├── docker-compose.yml    Runs web, api, and postgres together
├── .env.example          Environment variable template for Postgres and port config
├── nginx/nginx.conf      Static file serving and /api reverse proxy config
├── db/init.sql           PostgreSQL table schema
├── scripts/smoke-test.sh End-to-end check against the running containers
├── client/               React, D3.js, SCSS modules, and Vitest tests
└── server/               Express API, pg repository, and Supertest integration tests
```
