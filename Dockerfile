# Stage 1: Build React + Vite + Three.js production bundle
FROM node:24-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Serve static assets with lightweight Nginx
FROM nginx:1.27-alpine

LABEL org.opencontainers.image.title="MotoTwin 3D — Simulasi Perbaikan Motor 3D"
LABEL org.opencontainers.image.description="Simulasi perbaikan motor 3D interaktif (Three.js) + asisten chatbot diagnostik & loader model CAD .GLB"
LABEL org.opencontainers.image.source="https://github.com/Nurdiansyah-Pratama/web-simulasi-perbaikan-motor-3d"
LABEL org.opencontainers.image.licenses="MIT"

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
