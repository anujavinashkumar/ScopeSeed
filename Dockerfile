FROM node:24-alpine AS frontend-build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:24-alpine AS api

WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PYTHON_SOURCE_API_URL=http://127.0.0.1:8000
ENV SOURCE_API_AUTO_START=true

COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY requirements.txt ./
RUN apk add --no-cache python3 py3-pip && python3 -m pip install --break-system-packages -r requirements.txt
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
