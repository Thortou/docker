#!/bin/sh
set -e

# Apply any pending migrations before serving traffic.
#
# Fine for a single-node stack, which is what this compose file describes.
# The moment you run more than one replica this becomes wrong — concurrent
# migrators race each other — and migrations should move to a dedicated job
# or init container that runs exactly once per deploy.
echo "Applying database migrations…"
./node_modules/.bin/prisma migrate deploy

echo "Starting API…"
exec "$@"
