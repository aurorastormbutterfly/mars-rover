# ==============================================================================
# Multi-stage Dockerfile for Mars Rover Mission Control
# ==============================================================================
# This single Dockerfile defines named build targets used by docker-compose.yml:
#   - target "api" : Node.js Express REST API (talks to Postgres)
#   - target "web" : Nginx web server serving the compiled React app & proxying /api
#
# Why multi-stage?
#   We use Node.js + Vite + Sass to compile React in "frontend-build", then copy
#   ONLY the tiny static HTML/JS/CSS output into "web" (Nginx). Build tools and
#   devDependencies never end up in the final production image!
# ==============================================================================

# ------------------------------------------------------------------------------
# Stage 1: Build the React + D3 + SCSS frontend into static files
# ------------------------------------------------------------------------------
FROM node:22-alpine AS frontend-build

WORKDIR /app/client

# Copy package manifests first so Docker caches `npm ci` unless dependencies change
COPY client/package.json client/package-lock.json ./
RUN npm ci

# Copy the React source code and compile the production bundle into /app/client/dist
COPY client/ ./
RUN npm run build

# ------------------------------------------------------------------------------
# Stage 2: Express API runtime image (target: api)
# ------------------------------------------------------------------------------
FROM node:22-alpine AS api

WORKDIR /app/server
ENV NODE_ENV=production

# Install production dependencies only (excludes vitest, supertest, etc.)
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

# Copy backend source files
COPY server/src ./src

# Run as a non-root user for better container security
USER node

EXPOSE 3001
CMD ["node", "src/index.js"]

# ------------------------------------------------------------------------------
# Stage 3: Nginx web server image (target: web)
# ------------------------------------------------------------------------------
FROM nginx:1.27-alpine AS web

# Replace the default Nginx site config with our SPA + /api reverse-proxy config
COPY nginx/nginx.conf /etc/nginx/conf.d/default.conf

# Copy ONLY the built static files from Stage 1 (no Node.js, no node_modules!)
COPY --from=frontend-build /app/client/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
