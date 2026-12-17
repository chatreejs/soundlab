# Keep the Bun version in sync with .tool-versions, package.json ("packageManager") and ci/Jenkinsfile.
# Bun runs the build scripts itself: with no node on PATH, `bun run` points `node` at bun.
FROM oven/bun:1.4.3-alpine AS builder

WORKDIR /app
COPY package.json bun.lock ./

RUN bun install --frozen-lockfile
COPY ./ /app/
RUN bun run build

FROM nginxinc/nginx-unprivileged:1.27-alpine

COPY config/nginx/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/build/ /usr/share/nginx/html

EXPOSE 8080
STOPSIGNAL SIGTERM
CMD ["nginx", "-g", "daemon off;"]
