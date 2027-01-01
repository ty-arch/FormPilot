FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN npm install -g pnpm@11.21.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile
COPY packages/shared packages/shared

FROM deps AS server
COPY apps/server apps/server
WORKDIR /app/apps/server
CMD ["node","--experimental-strip-types","src/index.ts"]

FROM deps AS build
COPY apps/web apps/web
RUN pnpm build

FROM nginx:alpine AS web
COPY infra/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
