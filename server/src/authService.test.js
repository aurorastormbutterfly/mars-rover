import { describe, it, expect, beforeEach } from 'vitest';
import { createAuthService, createInMemoryPlayerRepository } from './authService.js';

describe('authService (unit)', () => {
  let auth;

  beforeEach(() => {
    auth = createAuthService(createInMemoryPlayerRepository(), { secret: 'test-secret' });
  });

  it('claims a new callsign with a PIN and returns a verifiable token', async () => {
    const result = await auth.claimOrUnlock({ playerName: 'Fern', pin: '1234' });

    expect(result.playerName).toBe('Fern');
    expect(result.created).toBe(true);
    expect(typeof result.token).toBe('string');
    expect(auth.verifyToken(result.token)).toBe('Fern');
  });

  it('unlocks an existing callsign when the correct PIN is provided (case-insensitive)', async () => {
    await auth.claimOrUnlock({ playerName: 'Fern', pin: '1234' });
    const unlocked = await auth.claimOrUnlock({ playerName: 'fern', pin: '1234' });

    expect(unlocked.created).toBe(false);
    expect(unlocked.playerName).toBe('Fern');
    expect(auth.verifyToken(unlocked.token)).toBe('Fern');
  });

  it('rejects a wrong PIN for an already-taken callsign', async () => {
    await auth.claimOrUnlock({ playerName: 'Fern', pin: '1234' });

    await expect(
      auth.claimOrUnlock({ playerName: 'Fern', pin: '9999' })
    ).rejects.toThrow(/already taken|incorrect pin/i);
  });

  it('rejects PINs that are not exactly 4 digits and reserves Explorer as guest', async () => {
    await expect(
      auth.claimOrUnlock({ playerName: 'Ada', pin: '12' })
    ).rejects.toThrow(/4 digits/i);

    await expect(
      auth.claimOrUnlock({ playerName: 'Ada', pin: '12345' })
    ).rejects.toThrow(/4 digits/i);

    await expect(
      auth.claimOrUnlock({ playerName: 'Ada', pin: 'abcd' })
    ).rejects.toThrow(/4 digits/i);

    await expect(
      auth.claimOrUnlock({ playerName: 'Explorer', pin: '1234' })
    ).rejects.toThrow(/guest/i);
  });

  it('returns null for tampered or invalid tokens', () => {
    expect(auth.verifyToken('not-a-valid-token')).toBeNull();
    expect(auth.verifyToken('')).toBeNull();
  });
});
