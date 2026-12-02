import crypto from 'node:crypto';
import { ValidationError } from './scoreService.js';

const GUEST_NAME_LOWER = 'explorer';

export class AuthError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AuthError';
  }
}

function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPin(pin, storedHash) {
  const [salt, expectedHex] = String(storedHash ?? '').split(':');
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function signToken(playerName, secret) {
  const payload = Buffer.from(JSON.stringify({ playerName }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedToken(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, providedSig] = parts;

  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof decoded?.playerName === 'string' ? decoded.playerName : null;
  } catch {
    return null;
  }
}

export function createAuthService(playerRepository, { secret = 'dev-session-secret' } = {}) {
  return {
    verifyToken(token) {
      return verifySignedToken(token, secret);
    },

    async claimOrUnlock({ playerName: rawName, pin: rawPin }) {
      const playerName = String(rawName ?? '').trim().slice(0, 50);
      const pin = String(rawPin ?? '').trim();

      if (!playerName) {
        throw new ValidationError('Callsign is required.');
      }
      if (playerName.toLowerCase() === GUEST_NAME_LOWER) {
        throw new ValidationError(
          'Explorer is reserved as the shared guest account. Pick your own callsign to lock it with a PIN.'
        );
      }
      if (!/^\d{4}$/.test(pin)) {
        throw new ValidationError('PIN must be exactly 4 digits.');
      }

      const existing = await playerRepository.findByNameLower(playerName.toLowerCase());
      if (!existing) {
        const pinHash = hashPin(pin);
        await playerRepository.createPlayer({
          playerName,
          playerNameLower: playerName.toLowerCase(),
          pinHash,
        });
        return {
          playerName,
          token: signToken(playerName, secret),
          created: true,
        };
      }

      if (!verifyPin(pin, existing.pinHash)) {
        throw new AuthError(
          'That callsign is already taken. Enter the matching PIN or choose a different callsign.'
        );
      }

      return {
        playerName: existing.playerName,
        token: signToken(existing.playerName, secret),
        created: false,
      };
    },

    async assertAuthorized(rawName, bearerToken) {
      const name = String(rawName ?? '').trim();
      if (!name || name.toLowerCase() === GUEST_NAME_LOWER) {
        return;
      }

      const existing = await playerRepository.findByNameLower(name.toLowerCase());
      if (!existing) {
        return;
      }

      const tokenPlayer = verifySignedToken(bearerToken, secret);
      if (!tokenPlayer || tokenPlayer.toLowerCase() !== existing.playerNameLower) {
        throw new AuthError('This callsign is locked with a PIN. Unlock it first.');
      }
    },

    async deletePlayer(rawName, bearerToken) {
      const name = String(rawName ?? '').trim();
      if (!name) {
        throw new ValidationError('Callsign is required.');
      }
      if (name.toLowerCase() === GUEST_NAME_LOWER) {
        throw new ValidationError('Cannot delete the shared Explorer guest account.');
      }

      await this.assertAuthorized(name, bearerToken);
      await playerRepository.deleteByNameLower(name.toLowerCase());
      return { deleted: true, playerName: name };
    },
  };
}

export function createInMemoryPlayerRepository() {
  const players = new Map();

  return {
    async findByNameLower(nameLower) {
      return players.get(nameLower) ?? null;
    },

    async createPlayer({ playerName, playerNameLower, pinHash }) {
      const record = { playerName, playerNameLower, pinHash };
      players.set(playerNameLower, record);
      return record;
    },

    async deleteByNameLower(nameLower) {
      players.delete(nameLower);
    },
  };
}
