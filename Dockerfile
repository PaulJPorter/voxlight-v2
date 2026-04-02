FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip python3-venv fonts-dejavu-core libffi-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci --include=dev

COPY . .

# Build and verify frontend files exist
RUN echo "=== STARTING VITE BUILD ===" && \
    npm run build && \
    echo "=== BUILD FINISHED ===" && \
    ls -la dist/ && \
    test -f dist/index.html || (echo "❌ ERROR: dist/index.html MISSING" && exit 1)

EXPOSE 5000
CMD ["npm", "start"]
