/**
 * The sync key identifies a user's history on the server without a login.
 * 26 base-36 characters ≈ 134 bits of randomness: not guessable.
 */
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
export const SYNC_KEY_LENGTH = 26;

export function generateSyncKey(randomBytes: (n: number) => Uint8Array = defaultRandomBytes): string {
  // Rejection sampling keeps every character uniformly distributed.
  let key = '';
  while (key.length < SYNC_KEY_LENGTH) {
    for (const b of randomBytes(SYNC_KEY_LENGTH)) {
      if (b < 252 && key.length < SYNC_KEY_LENGTH) key += ALPHABET[b % 36];
    }
  }
  return key;
}

export function isValidSyncKey(key: string): boolean {
  return /^[a-z0-9]{24,64}$/.test(key);
}

/** Normalises what a user pastes: a full link or just the code. */
export function parseSyncInput(input: string): string | null {
  const trimmed = input.trim();
  const fromLink = /[#&?]sync=([^&#\s]+)/.exec(trimmed)?.[1];
  const key = (fromLink ?? trimmed).toLowerCase();
  return isValidSyncKey(key) ? key : null;
}

export function syncLink(baseUrl: string, key: string): string {
  return `${baseUrl.split('#')[0]}#sync=${key}`;
}

function defaultRandomBytes(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}
