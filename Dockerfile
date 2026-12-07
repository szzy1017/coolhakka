FROM node:24.22.1-slim

ENV NODE_ENV=production
WORKDIR /app

COPY --chown=node:node server.mjs ./server.mjs
COPY --chown=node:node public ./public

USER node
EXPOSE 10000
CMD ["node", "server.mjs"]
