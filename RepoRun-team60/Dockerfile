FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates gosu && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ENV DATABASE_URL=file:/data/store/accounts.db HISTORY_URL=file:/data/store/moj-termin.db PORT=3000
RUN mkdir -p /data && chown node:node /data && \
    ./node_modules/.bin/prisma generate && ./node_modules/.bin/prisma generate --schema prisma/history.prisma && \
    npm run build && chown -R node:node .next-login && sed -i 's/\r$//' start.sh
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh","start.sh"]