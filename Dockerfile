# Multi-stage Dockerfile with named targets for docker-compose.yml:
#   - api: Node.js Express API
#   - web: Nginx serving the built React app and proxying /api

# Stage 1: build the React, D3, and SCSS frontend into static assets
FROM node:22-alpine AS frontend-build

WORKDIR /app/client

# Copy package manifests first so Docker caches `npm ci` when dependencies are unchanged
COPY client/package.json client/package-lock.json ./
RUN npm ci

# Copy client source and compile the production bundle into /app/client/dist
COPY client/ ./
RUN npm run build

# Stage 2: Express API runtime image (target: api)
FROM node:22-alpine AS api

WORKDIR /app/server
ENV NODE_ENV=production

# Install production dependencies only
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

COPY server/src ./src

# Run as a non-root user
USER node

EXPOSE 3001
CMD ["node", "src/index.js"]

# Stage 3: Nginx web server image (target: web)
FROM nginx:1.27-alpine AS web

# Use the custom Nginx config for SPA routing and /api reverse proxying
COPY nginx/nginx.conf /etc/nginx/conf.d/default.conf

# Copy only the compiled static assets from Stage 1
COPY --from=frontend-build /app/client/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
