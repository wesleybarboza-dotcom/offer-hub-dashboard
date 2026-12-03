#!/usr/bin/env bash
set -euo pipefail

status_file="${1:-/var/lib/offer-hub-public/status.json}"
repository="${OFFER_HUB_DASHBOARD_REPOSITORY:-wesleybarboza-dotcom/offer-hub-dashboard}"

: "${GH_STATUS_TOKEN:?Defina GH_STATUS_TOKEN fora do repositório}"

if [[ ! -r "$status_file" ]]; then
  echo "Arquivo de status não encontrado: $status_file" >&2
  exit 1
fi

status_b64="$(base64 --wrap=0 "$status_file")"

curl --fail-with-body --silent --show-error \
  --request POST \
  --header "Accept: application/vnd.github+json" \
  --header "Authorization: Bearer ${GH_STATUS_TOKEN}" \
  --header "X-GitHub-Api-Version: 2022-11-28" \
  "https://api.github.com/repos/${repository}/dispatches" \
  --data "$(printf '{"event_type":"offer-hub-status","client_payload":{"status_b64":"%s"}}' "$status_b64")"
