const API_BASE = '/api';

async function requestJson(path, options = {}) {
  const { token, headers, ...rest } = options;
  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(headers || {}),
    },
    ...rest,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

export function claimCallsign({ playerName, pin }) {
  return requestJson('/auth/claim', {
    method: 'POST',
    body: JSON.stringify({ playerName, pin }),
  });
}

export function fetchProgress(playerName) {
  const query = encodeURIComponent(playerName);
  return requestJson(`/progress?player=${query}`);
}

export function saveAttempt({ playerName, level, moveCount, parMoves, commands, token }) {
  return requestJson('/attempts', {
    method: 'POST',
    token,
    body: JSON.stringify({ playerName, level, moveCount, parMoves, commands }),
  });
}

export function fetchLeaderboard() {
  return requestJson('/leaderboard');
}

export function deleteLevelProgress(playerName, level, token) {
  const query = encodeURIComponent(playerName);
  return requestJson(`/progress/${level}?player=${query}`, {
    method: 'DELETE',
    token,
  });
}

export function deleteAllProgress(playerName, token) {
  const query = encodeURIComponent(playerName);
  return requestJson(`/progress?player=${query}`, {
    method: 'DELETE',
    token,
  });
}
