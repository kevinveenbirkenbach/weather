#!/usr/bin/env bash
set -euo pipefail

mkdir -p "${1:?name the folder for the rendered deployments}"
out="$(cd "$1" && pwd)"
shift
cache="$(cd "$(dirname "$0")" && pwd)"
core="$(cd "$cache/../build/core" && pwd)"

consumer="$core/roles/svc-stack/tasks/consumer.yml"
test -e "$consumer" || { echo "core has no $consumer to replace" >&2; exit 1; }

ln -sfn "$cache/../../../ansible/roles/web-app-weather" "$core/roles/web-app-weather"
ln -sfn "$cache/render/play.yml" "$core/weather-cache.yml"
ln -sfn "$cache/render/consumer.yml" "$consumer"

cd "$core"
export WEATHER_CACHE_OUT="$out"
export WEATHER_CACHE_DIR="$cache"
export PYTHONPATH="$core"
export ANSIBLE_CONFIG="$core/ansible.cfg"
export ANSIBLE_FILTER_PLUGINS="$core/plugins/filter:$core/roles/sys-front-inj-all/filter_plugins"
exec "$cache/../build/ansible/bin/ansible-playbook" --inventory "$cache/render/inventory.yml" weather-cache.yml "$@"
