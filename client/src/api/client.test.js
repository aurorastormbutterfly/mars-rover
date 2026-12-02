import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  claimCallsign,
  fetchProgress,
  saveAttempt,
  fetchLeaderboard,
  deleteLevelProgress,
  deleteAllProgress,
} from './client.js';

describe('API client', () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ ok: true }),
      })
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  it('URL-encodes player names when fetching progress', async () => {
    await fetchProgress('Commander Ada');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/progress?player=Commander%20Ada',
      expect.objectContaining({
        headers: { 'Content-Type': 'application/json' },
      })
    );
  });

  it('sends POST /api/auth/claim with callsign and PIN', async () => {
    await claimCallsign({ playerName: 'Fern', pin: '1234' });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/claim',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ playerName: 'Fern', pin: '1234' }),
      })
    );
  });

  it('attaches Authorization Bearer header on saveAttempt only when token is provided', async () => {
    await saveAttempt({
      playerName: 'Fern',
      level: 1,
      moveCount: 5,
      parMoves: 5,
      commands: 'FFRFF',
      token: 'secret-token',
    });

    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/attempts',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer secret-token',
        },
      })
    );

    await saveAttempt({
      playerName: 'Explorer',
      level: 1,
      moveCount: 5,
      parMoves: 5,
      commands: 'FFRFF',
      token: null,
    });

    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/attempts',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
    );
  });

  it('sends DELETE requests with encoded player name and Bearer token for resets', async () => {
    await deleteLevelProgress('Commander Ada', 3, 'tok-1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/progress/3?player=Commander%20Ada',
      expect.objectContaining({
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer tok-1',
        },
      })
    );

    await deleteAllProgress('Commander Ada', 'tok-1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/progress?player=Commander%20Ada',
      expect.objectContaining({
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer tok-1',
        },
      })
    );
  });

  it('fetches the leaderboard from /api/leaderboard', async () => {
    await fetchLeaderboard();
    expect(fetchMock).toHaveBeenCalledWith('/api/leaderboard', expect.any(Object));
  });

  it('throws an error with server message and HTTP status on failed responses', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: () => Promise.resolve({ error: 'That callsign is already taken.' }),
    });

    await expect(claimCallsign({ playerName: 'Fern', pin: '9999' })).rejects.toMatchObject({
      message: 'That callsign is already taken.',
      status: 401,
    });
  });

  it('falls back to a generic status error when the error body is not valid JSON', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 502,
      json: () => Promise.reject(new Error('not json')),
    });

    await expect(fetchLeaderboard()).rejects.toMatchObject({
      message: 'Request failed (502)',
      status: 502,
    });
  });
});
