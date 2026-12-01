const API_BASE = '/api';

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${response.status})`);
  }

  return response.json();
}

export function fetchProgress(playerName) {
  const query = encodeURIComponent(playerName);
  return requestJson(`/progress?player=${query}`);
}

export function saveAttempt({ playerName, level, moveCount, parMoves, commands }) {
  return requestJson('/attempts', {
    method: 'POST',
    body: JSON.stringify({ playerName, level, moveCount, parMoves, commands }),
  });
}

export function fetchLeaderboard() {
  return requestJson('/leaderboard');
}

export function deleteLevelProgress(playerName, level) {
  const query = encodeURIComponent(playerName);
  return requestJson(`/progress/${level}?player=${query}`, {
    method: 'DELETE',
  });
}

export function deleteAllProgress(playerName) {
  const query = encodeURIComponent(playerName);
  return requestJson(`/progress?player=${query}`, {
    method: 'DELETE',
  });
}
