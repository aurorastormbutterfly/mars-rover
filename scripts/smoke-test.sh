#!/usr/bin/env bash
# End-to-End Smoke Test (top of the testing pyramid)
# Verifies all layers running together: Nginx -> React static files -> Express API -> Postgres
set -euo pipefail

BASE_URL="${1:-http://localhost:8080}"
TEST_PLAYER="SmokeTester"
TEST_PIN="1234"

echo "1. Checking Nginx serves the React app at ${BASE_URL} ..."
curl -fsS "${BASE_URL}/" | grep -q "Mars Rover Control"
echo "   OK: Frontend HTML served."

echo "2. Checking /api/health (Nginx -> Express -> Postgres) ..."
curl -fsS "${BASE_URL}/api/health" | grep -q '"database":"connected"'
echo "   OK: API and Postgres are healthy."

echo "3. Claiming temporary test callsign (${TEST_PLAYER}) with PIN ..."
CLAIM_JSON=$(curl -fsS -X POST "${BASE_URL}/api/auth/claim" \
  -H "Content-Type: application/json" \
  -d "{\"playerName\":\"${TEST_PLAYER}\",\"pin\":\"${TEST_PIN}\"}")
TOKEN=$(echo "${CLAIM_JSON}" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
if [ -z "${TOKEN}" ]; then
  echo "   FAIL: Did not receive auth token from /api/auth/claim"
  exit 1
fi
echo "   OK: Callsign claimed and token issued."

echo "4. Posting a sample completed level to /api/attempts ..."
curl -fsS -X POST "${BASE_URL}/api/attempts" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${TOKEN}" \
  -d "{\"playerName\":\"${TEST_PLAYER}\",\"level\":1,\"moveCount\":6,\"parMoves\":5,\"commands\":\"FFRFFF\"}" \
  | grep -q '"bestMoves"'
echo "   OK: Attempt persisted to Postgres."

echo "5. Fetching progress back from /api/progress ..."
curl -fsS "${BASE_URL}/api/progress?player=${TEST_PLAYER}" | grep -q '"highestLevel":1'
echo "   OK: Progress read back from Postgres."

echo "6. Cleaning up temporary test player (${TEST_PLAYER}) ..."
curl -fsS -X DELETE "${BASE_URL}/api/players/${TEST_PLAYER}" \
  -H "Authorization: Bearer ${TOKEN}" \
  | grep -q '"deleted":true'
echo "   OK: Test player and scores deleted cleanly."

echo "All E2E smoke checks passed!"
