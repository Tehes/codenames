#!/bin/sh
set -eu

# Stage the Worker, shared game logic and word list for cf without a bundler or project dependencies.
cd "$(dirname "$0")"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
output="$stage/.cloudflare/output/v1"
worker="$output/workers/default"
mkdir -p "$worker/bundle/api" "$worker/bundle/js" "$worker/bundle/data"
echo '{"buildContext":{"isPreview":false}}' > "$output/config.json"
cp worker.config.json "$worker/"
cp main.js "$worker/bundle/api/"
cp ../js/game.js "$worker/bundle/js/"
cp ../data/words.json "$worker/bundle/data/"
cd "$stage"
cf deploy --prebuilt "$@"
