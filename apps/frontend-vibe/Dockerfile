FROM node:22-alpine AS build
WORKDIR /app
COPY apps/frontend-vibe/package.json apps/frontend-vibe/package-lock.json ./apps/frontend-vibe/
COPY packages/theme-catppuccin/ ./packages/theme-catppuccin/
RUN cd apps/frontend-vibe && npm install
COPY apps/frontend-vibe/ ./apps/frontend-vibe/
RUN cd apps/frontend-vibe && npm run build -- --configuration production

FROM nginx:alpine
COPY --from=build /app/apps/frontend-vibe/dist /usr/share/nginx/html
COPY apps/frontend-vibe/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
