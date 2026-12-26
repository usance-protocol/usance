FROM node:26.15.1-alpine3.25 AS build
RUN npm install --global pnpm@12.30.1
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter "@usance/indexer..." --filter "@usance/api..." --filter "@usance/keeper..."
RUN pnpm --filter "@usance/sdk" --filter "@usance/store" --filter "@usance/api-schema" run build \
 && pnpm --filter "@usance/indexer" --filter "@usance/api" --filter "@usance/keeper" run build
RUN pnpm --filter "@usance/indexer" deploy --prod --legacy /out/indexer \
 && pnpm --filter "@usance/api" deploy --prod --legacy /out/api \
 && pnpm --filter "@usance/keeper" deploy --prod --legacy /out/keeper

FROM node:26.15.1-alpine3.25 AS runtime
ENV NODE_ENV=production
WORKDIR /app
USER node
CMD ["node", "dist/main.js"]

FROM runtime AS indexer
COPY --from=build --chown=node:node /out/indexer /app

FROM runtime AS api
COPY --from=build --chown=node:node /out/api /app

FROM runtime AS keeper
COPY --from=build --chown=node:node /out/keeper /app
