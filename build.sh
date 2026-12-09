#!/bin/bash
# Build and optionally run BioModelAnalyzer Linux API
# Usage:
#   ./build.sh          # Build only
#   ./build.sh run      # Build and run
#   ./build.sh test     # Build, run, and execute regression tests

set -euo pipefail

IMAGE="bma-linux-api"
CONTAINER="bma-linux-api"
PORT=8020

echo "Building ${IMAGE}..."
docker build -f src/BmaLinuxApi/Dockerfile -t "${IMAGE}" .

echo "Build complete."

# Optional local frontend config (OneDrive client ID etc.), in the same place production
# generates it (scripts/generate-config.sh). Mounted read-only when present.
CONFIG_MOUNT=()
if [ -f config/config.js ]; then
    CONFIG_MOUNT=(-v "$(pwd)/config/config.js:/app/wwwroot/config.js:ro")
fi

case "${1:-}" in
    run)
        docker rm -f "${CONTAINER}" 2>/dev/null || true
        echo "Starting ${CONTAINER} on port ${PORT}..."
        [ ${#CONFIG_MOUNT[@]} -gt 0 ] && echo "Mounting config/config.js as /config.js"
        docker run -d --name "${CONTAINER}" -p "${PORT}:${PORT}" ${CONFIG_MOUNT[@]+"${CONFIG_MOUNT[@]}"} "${IMAGE}"
        echo "Running at http://0.0.0.0:${PORT}/"
        ;;
    test)
        docker rm -f "${CONTAINER}" 2>/dev/null || true
        echo "Starting ${CONTAINER} on port ${PORT}..."
        docker run -d --name "${CONTAINER}" -p "${PORT}:${PORT}" ${CONFIG_MOUNT[@]+"${CONFIG_MOUNT[@]}"} "${IMAGE}"
        echo "Running regression tests..."
        bash scripts/regression-test.sh "http://localhost:${PORT}"
        docker rm -f "${CONTAINER}" 2>/dev/null || true
        ;;
    *)
        echo "Usage: ./build.sh [run|test]"
        ;;
esac
