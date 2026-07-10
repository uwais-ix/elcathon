FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/frontend-vibe/package.json apps/frontend-vibe/
COPY packages/theme-catppuccin/ ./packages/theme-catppuccin/
RUN npm install --legacy-peer-deps
COPY apps/frontend-vibe/ ./apps/frontend-vibe/
RUN npm run build --workspace=apps/frontend-vibe -- --configuration production

FROM nginx:alpine
COPY --from=build /app/apps/frontend-vibe/dist /usr/share/nginx/html
COPY apps/frontend-vibe/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
