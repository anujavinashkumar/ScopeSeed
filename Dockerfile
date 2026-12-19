FROM node:24-alpine AS frontend-build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS api

WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PYTHON_SOURCE_API_URL=http://127.0.0.1:8000
ENV SOURCE_API_AUTO_START=true
ENV PYTHON_EXECUTABLE=/opt/venv/bin/python

COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY requirements.txt ./
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-venv python3-pip ffmpeg libgomp1 build-essential fonts-noto-core \
    && python3 -m venv /opt/venv \
    && /opt/venv/bin/python -m pip install --upgrade pip \
    && /opt/venv/bin/python -m pip install -r requirements.txt \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*
COPY server ./server

EXPOSE 3001
CMD ["node", "server/index.mjs"]

FROM nginx:alpine AS web

COPY docker/nginx.conf /etc/nginx/default.conf.template
COPY docker/nginx-entrypoint.sh /usr/local/bin/nginx-entrypoint.sh
COPY --from=frontend-build /app/dist /usr/share/nginx/html

EXPOSE 80
ENTRYPOINT ["/bin/sh", "/usr/local/bin/nginx-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]

# Default image for hosts that deploy a single container, including Render.
FROM api AS production
ENV SERVE_STATIC=true
ENV PORT=10000
COPY --from=frontend-build /app/dist ./dist
EXPOSE 10000
CMD ["node", "server/index.mjs"]
