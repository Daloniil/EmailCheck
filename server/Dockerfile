FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY nest-cli.json tsconfig.json ./
COPY src ./src
RUN npx nest build

ENV LISTEN_HOST=0.0.0.0
EXPOSE 8787

CMD ["node", "dist/main.js"]
