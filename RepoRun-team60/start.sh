#!/bin/sh
set -eu
if [ "$(id -u)" = 0 ]; then
  mkdir -p /data/store
  chown node:node /data/store
  exec gosu node sh /app/start.sh
fi
node prisma/init.cjs
./node_modules/.bin/prisma db push --skip-generate
./node_modules/.bin/prisma db push --schema prisma/history.prisma --skip-generate
./node_modules/.bin/tsx prisma/bootstrap.ts
exec node node_modules/next/dist/bin/next start -H 0.0.0.0 -p "${PORT:-3000}"