FROM node:22-alpine AS model-fetch
WORKDIR /app
COPY speech-model.json ./
COPY scripts/fetch-speech-model.mjs scripts/speech-assets.mjs ./scripts/
CMD ["node", "scripts/fetch-speech-model.mjs"]

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY index.html playwright.config.ts speech-model.json tsconfig*.json vite.config*.ts ./
COPY LICENSE THIRD_PARTY_NOTICES.md ./
COPY scripts/speech-assets.mjs scripts/
COPY src/ src/
COPY e2e/ e2e/
COPY public/ public/
COPY fonts/ fonts/
ARG VITE_LOCALE
ARG VITE_REPOSITORY_URL
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1
