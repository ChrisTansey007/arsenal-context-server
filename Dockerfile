# Multi-stage build for Arsenal Context Server

# Stage 1: Build
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY src ./src

# Build
RUN npm run build

# Stage 2: Production
FROM node:18-alpine

# Create non-root user
RUN addgroup -g 1001 -S acs && \
    adduser -u 1001 -S acs -G acs

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm ci --only=production

# Copy built files
COPY --from=builder /app/dist ./dist

# Create directories
RUN mkdir -p /arsenals /data && \
    chown -R acs:acs /app /arsenals /data

# Switch to non-root user
USER acs

# Expose port
EXPOSE 4971

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:4971/v1/health', (r) => { process.exit(r.statusCode === 200 ? 0 : 1); })"

# Set environment variables
ENV NODE_ENV=production \
    ACS_BIND=0.0.0.0:4971 \
    ACS_ARSENALS_DIR=/arsenals \
    ACS_DB_PATH=/data/acs.db \
    ACS_LOG_LEVEL=info

# Start server
CMD ["node", "dist/cli.js"]
