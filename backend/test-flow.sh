#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://localhost:4000}"
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@gov.example}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-AdminPass123!}"
ADMIN_NATIONAL_ID="${ADMIN_NATIONAL_ID:-A-$(date +%s)}"
VOTER_EMAIL="${VOTER_EMAIL:-voter@gov.example}"
VOTER_PASSWORD="${VOTER_PASSWORD:-VoterPass123!}"
VOTER_NATIONAL_ID="${VOTER_NATIONAL_ID:-V-$(date +%s)-$RANDOM}"

random_email() {
  local prefix="$1"
  echo "${prefix}+$(date +%s)@gov.example"
}

VOTER_EMAIL="$(random_email voter)"

register() {
  local email="$1"
  local national_id="$2"
  local password="$3"
  curl -sS -X POST "$API_URL/api/auth/register" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$email\",\"national_id\":\"$national_id\",\"password\":\"$password\"}"
}

login() {
  local email="$1"
  local password="$2"
  curl -sS -X POST "$API_URL/api/auth/login" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$email\",\"password\":\"$password\"}"
}

echo "Registering admin and voter..."
# Ensure admin user is available and login works.
ADMIN_TOKEN="$(login "$ADMIN_EMAIL" "$ADMIN_PASSWORD" | jq -r '.token')"
if [[ -z "$ADMIN_TOKEN" || "$ADMIN_TOKEN" == "null" ]]; then
  register "$ADMIN_EMAIL" "$ADMIN_NATIONAL_ID" "$ADMIN_PASSWORD" >/dev/null || true
  ADMIN_TOKEN="$(login "$ADMIN_EMAIL" "$ADMIN_PASSWORD" | jq -r '.token')"
fi

register "$VOTER_EMAIL" "$VOTER_NATIONAL_ID" "$VOTER_PASSWORD" >/dev/null
VOTER_TOKEN="$(login "$VOTER_EMAIL" "$VOTER_PASSWORD" | jq -r '.token')"

if [[ -z "$ADMIN_TOKEN" || "$ADMIN_TOKEN" == "null" ]]; then
  echo "Failed to obtain admin token for $ADMIN_EMAIL. If this email already exists with a different password, set ADMIN_PASSWORD to that value."
  exit 1
fi

if [[ -z "$VOTER_TOKEN" || "$VOTER_TOKEN" == "null" ]]; then
  echo "Failed to obtain voter token for $VOTER_EMAIL"
  exit 1
fi

echo "Creating election..."
CREATE_RES="$(curl -sS -X POST "$API_URL/api/election/create" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"title":"General Election","candidates":["Alice","Bob","Carol"]}')"

ELECTION_ID="$(echo "$CREATE_RES" | jq -r '.election_id')"
if [[ -z "$ELECTION_ID" || "$ELECTION_ID" == "null" ]]; then
  echo "Election creation failed: $CREATE_RES"
  exit 1
fi

SIGNING_KEY="$(curl -sS "$API_URL/api/vote/signing-key")"
N="$(echo "$SIGNING_KEY" | jq -r '.n')"
E="$(echo "$SIGNING_KEY" | jq -r '.e')"

TOKEN_DATA="$(node -e '
const crypto = require("crypto");
const n = BigInt(process.argv[1]);
const e = BigInt(process.argv[2]);
const token = BigInt("0x" + crypto.randomBytes(16).toString("hex"));
const blinded = token % n;
const tokenHash = crypto.createHash("sha256").update(token.toString()).digest("hex");
console.log(JSON.stringify({ token: token.toString(), blinded: blinded.toString(), tokenHash }));
' "$N" "$E")"

TOKEN="$(echo "$TOKEN_DATA" | jq -r '.token')"
BLINDED="$(echo "$TOKEN_DATA" | jq -r '.blinded')"
TOKEN_HASH="$(echo "$TOKEN_DATA" | jq -r '.tokenHash')"

echo "Requesting signed token..."
SIGNED_BLINDED="$(curl -sS -X POST "$API_URL/api/vote/request-token" \
  -H "Authorization: Bearer $VOTER_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"election_id\":\"$ELECTION_ID\",\"blinded_token\":\"$BLINDED\",\"token_hash\":\"$TOKEN_HASH\"}" | jq -r '.signed_blinded_token')"
if [[ -z "$SIGNED_BLINDED" || "$SIGNED_BLINDED" == "null" ]]; then
  echo "Token request failed"
  exit 1
fi

SIGNATURE="$SIGNED_BLINDED"

echo "Encrypting and casting vote..."
ENCRYPTED_VOTE="$(curl -sS -X POST "$API_URL/api/vote/encrypt" \
  -H 'Content-Type: application/json' \
  -d "{\"election_id\":\"$ELECTION_ID\",\"candidate_index\":1}" | jq -r '.encrypted_vote')"

CAST_RES="$(curl -sS -X POST "$API_URL/api/vote/cast" \
  -H 'Content-Type: application/json' \
  -d "{\"election_id\":\"$ELECTION_ID\",\"encrypted_vote\":\"$ENCRYPTED_VOTE\",\"signature\":\"$SIGNATURE\",\"token\":\"$TOKEN\"}")"

RECEIPT_HASH="$(echo "$CAST_RES" | jq -r '.receipt_hash')"
if [[ -z "$RECEIPT_HASH" || "$RECEIPT_HASH" == "null" ]]; then
  echo "Vote cast failed: $CAST_RES"
  exit 1
fi

echo "Verifying receipt..."
VERIFY_RES="$(curl -sS "$API_URL/api/verify/$RECEIPT_HASH")"
echo "$VERIFY_RES" | jq

echo "Closing election..."
CLOSE_RES="$(curl -sS -X POST "$API_URL/api/election/$ELECTION_ID/close" \
  -H "Authorization: Bearer $ADMIN_TOKEN")"
echo "$CLOSE_RES" | jq

echo "Flow complete. Receipt: $RECEIPT_HASH"
