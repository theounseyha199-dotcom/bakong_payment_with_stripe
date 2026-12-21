#!/usr/bin/env bash
set -euo pipefail
umask 077
cd /opt/gm-coffee/release
exec 9>/run/gm-coffee-release.lock
flock -w 600 9
sha=$1
archive="/opt/gm-coffee/incoming/$sha-$2.tar.gz"
[[ $sha =~ ^[0-9a-f]{40}$ && $2 =~ ^[0-9]+-[0-9]+$ && $3 =~ ^[0-9a-f]{64}$ ]]
trap 'rm -f -- "$archive"' EXIT
echo "$3  $archive" | sha256sum --check --status
git fetch --quiet origin refs/heads/production
[[ $(git rev-parse FETCH_HEAD) == "$sha" ]] || { echo "Superseded by newer push"; exit 0; }
previous=$(git rev-parse HEAD)
git merge-base --is-ancestor "$previous" "$sha"
git diff --quiet HEAD
compose() { docker compose --env-file .env.production -f docker-compose.prod.yml "$@"; }
for service in frontend backend; do
  image=$(docker inspect -f '{{.Image}}' "$(compose ps -q "$service")")
  docker tag "$image" "gm-coffee-$service:previous"
done
docker load -i "$archive"
for service in frontend backend; do
  docker image inspect "gm-coffee-$service:$sha" >/dev/null
done
activate() {
  for service in frontend backend; do
    docker tag "gm-coffee-$service:$1" "gm-coffee-$service:local" || return 1
  done
  compose up -d --no-build --no-deps --wait --wait-timeout 150 backend frontend &&
    compose up -d --no-build --no-deps --force-recreate --wait --wait-timeout 90 reverse-proxy &&
    curl -fsS --retry 6 --retry-all-errors --max-time 10 https://gmcoffee.theounseyha28.dev/health &&
    curl -fsS --retry 3 --max-time 10 https://gmcoffee.theounseyha28.dev/ -o /dev/null
}
rollback() {
  trap - ERR
  echo 'Release failed. Restoring previous application images.'
  git checkout -q --detach "$previous"
  activate previous
  exit 1
}
git checkout -q --detach "$sha"
trap rollback ERR
compose config --quiet
export BACKEND_IMAGE="gm-coffee-backend:$sha"
compose run --rm --no-deps migrate
unset BACKEND_IMAGE
activate "$sha"
trap - ERR
echo "Deployed $sha"
for service in frontend backend; do
  docker image rm "gm-coffee-$service:$sha" >/dev/null || true
done
