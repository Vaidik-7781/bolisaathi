FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIR=/app/data

# No npm dependencies: the server uses only the Node standard library (SQLite included, Node 22+).
COPY package.json ./
COPY server ./server
COPY public ./public
COPY scripts/restore.js ./scripts/restore.js

RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1

CMD ["node", "server/index.js"]
