FROM node:22-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Variáveis NEXT_PUBLIC_* entram no bundle do navegador, então precisam existir no build
ARG NEXT_PUBLIC_DEMO=0
ENV NEXT_PUBLIC_DEMO=$NEXT_PUBLIC_DEMO
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app ./
VOLUME /app/data
EXPOSE 3000
CMD ["npm", "run", "start"]
