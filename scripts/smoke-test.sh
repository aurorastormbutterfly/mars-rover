#!/usr/bin/env bash
# End-to-End Smoke Test (top of the testing pyramid)
# Verifies all layers running together: Nginx -> React static files -> Express API -> Postgres
set -euo pipefail

BASE_URL="${1:-http://localhost:8080}"

echo "1. Checking Nginx serves the React app at ${BASE_URL} ..."
curl -fsS "${BASE_URL}/" | grep -q "Mars Rover Control"
echo "   OK: Frontend HTML served."

echo "2. Checking /api/health (Nginx -> Express -> Postgres) ..."
curl -fsS "${BASE_URL}/api/health" | grep -q '"database":"connected"'
echo "   OK: API and Postgres are healthy."

echo "3. Posting a sample completed level to /api/attempts ..."
curl -fsS -X POST "${BASE_URL}/api/attempts" \
  -H "Content-Type: application/json" \
  -d '{"playerName":"SmokeTester","level":1,"moveCount":6,"parMoves":5,"commands":"FFRFFF"}' \
  | grep -q '"bestMoves"'
echo "   OK: Attempt persisted to Postgres."

echo "4. Fetching progress back from /api/progress ..."
curl -fsS "${BASE_URL}/api/progress?player=SmokeTester" | grep -q '"highestLevel":1'
echo "   OK: Progress read back from Postgres."

echo "All E2E smoke checks passed!"
