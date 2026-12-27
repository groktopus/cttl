#!/usr/bin/env bash
set -euo pipefail

: "${CWS_ACCESS_TOKEN:?Google Cloud authentication did not return an access token}"
: "${CWS_PUBLISHER_ID:?Set CWS_PUBLISHER_ID in the chrome-web-store environment}"
package=${1:?Supply the extension ZIP}
version=$(unzip -p "$package" manifest.json | jq -er '.version')
item_id=ofnilnmmofmgfbpjijfpfhkgneghbdce
item_path="v2/publishers/$CWS_PUBLISHER_ID/items/$item_id"
api=https://chromewebstore.googleapis.com

request() {
  local response
  if ! response=$(curl --silent --show-error --fail-with-body --max-time 60 \
    --header "Authorization: Bearer $CWS_ACCESS_TOKEN" "$@"); then
    printf '%s\n' "$response" >&2
    return 1
  fi
  printf '%s\n' "$response"
}

report() {
  printf '%s\n' "$1"
  if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    printf '%s\n' "$1" >> "$GITHUB_STEP_SUMMARY"
  fi
}

status=$(request "$api/$item_path:fetchStatus")
if jq -e --arg version "$version" '
  .publishedItemRevisionStatus.distributionChannels // []
  | any(.crxVersion == $version)
' <<< "$status" >/dev/null; then
  report "Chrome Web Store already has CTTL $version published."
  exit 0
fi

review_state=$(jq -r '.submittedItemRevisionStatus.state' <<< "$status")
if [[ "$review_state" == "PENDING_REVIEW" || "$review_state" == "STAGED" ]]; then
  if jq -e --arg version "$version" '
    select(.submittedItemRevisionStatus.state == "PENDING_REVIEW") |
    .submittedItemRevisionStatus.distributionChannels // []
    | any(.crxVersion == $version)
  ' <<< "$status" >/dev/null; then
    report "CTTL $version is already in Chrome Web Store review."
    exit 0
  fi
  echo "A CTTL submission is $review_state. Resolve it in the Developer Dashboard before retrying." >&2
  exit 1
fi

upload=$(request --request POST --header 'Content-Type: application/zip' \
  --data-binary "@$package" "$api/upload/$item_path:upload")
state=$(jq -r '.uploadState' <<< "$upload")
for ((attempt = 0; attempt < 30; attempt++)); do
  [[ "$state" == "IN_PROGRESS" ]] || break
  sleep 10
  status=$(request "$api/$item_path:fetchStatus")
  state=$(jq -r '.lastAsyncUploadState // "IN_PROGRESS"' <<< "$status")
done
if [[ "$state" != "SUCCEEDED" ]]; then
  echo "Chrome Web Store upload for CTTL $version ended with state $state." >&2
  jq -c '.crxVersion, .itemError' <<< "$upload" >&2
  exit 1
fi

submission=$(request --request POST --header 'Content-Type: application/json' \
  --data '{"publishType":"DEFAULT_PUBLISH"}' "$api/$item_path:publish")
case "$(jq -r '.state' <<< "$submission")" in
  PENDING_REVIEW) report "CTTL $version was submitted. Google will publish it after approval." ;;
  PUBLISHED) report "CTTL $version is published on the Chrome Web Store." ;;
  *)
    echo "Chrome Web Store returned an unexpected submission state for CTTL $version." >&2
    jq -c '{state, warningInfo}' <<< "$submission" >&2
    exit 1
    ;;
esac
