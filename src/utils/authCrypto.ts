import { keccak256Hex } from './wallet';

export interface SeedPhraseValidationResult {
  valid: boolean;
  words: string[];
  detectedCount: number;
  error?: string;
}

export function parseAndValidateAuthSeedPhrase(
  rawInput: string,
  expectedLength?: 12 | 24
): SeedPhraseValidationResult {
  const words = rawInput
    .trim()
    .toLowerCase()
    .replace(/[\r\n,;]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (words.length !== 12 && words.length !== 24) {
    return {
      valid: false,
      words,
      detectedCount: words.length,
      error: `Detected ${words.length} word${words.length === 1 ? '' : 's'}. Enter exactly 12 or 24 recovery words.`,
    };
  }

  if (expectedLength && words.length !== expectedLength) {
    return {
      valid: false,
      words,
      detectedCount: words.length,
      error: `Expected a ${expectedLength}-word phrase, but found ${words.length} words. Switch to ${words.length} words or check your input.`,
    };
  }

  const invalidWord = words.find((w) => !/^[a-z]{2,16}$/.test(w));
  if (invalidWord) {
    return {
      valid: false,
      words,
      detectedCount: words.length,
      error: `Invalid seed word "${invalidWord.slice(0, 14)}". Seed phrases must use alphabetic words only.`,
    };
  }

  return {
    valid: true,
    words,
    detectedCount: words.length,
  };
}

export interface DerivedSeedAuthCredentials {
  syntheticEmail: string;
  derivedPassword: string;
  accountTag: string;
  wordCount: 12 | 24;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Derives a deterministic zero-knowledge Firebase Auth credential pair from a
 * 12-word or 24-word seed phrase inside browser memory via PBKDF2-SHA256.
 * Raw seed words never leave the browser and are never stored in Firestore or visible to admins.
 */
export async function deriveSeedAuthCredentials(
  words: string[]
): Promise<DerivedSeedAuthCredentials> {
  if (words.length !== 12 && words.length !== 24) {
    throw new Error('Seed phrase must contain exactly 12 or 24 words.');
  }

  const normalizedPhrase = words.map((w) => w.trim().toLowerCase()).join(' ');
  const seedFingerprint = keccak256Hex(`wtlb:seed-auth:v1:${words.length}:${normalizedPhrase}`);
  const accountTag = seedFingerprint.slice(0, 16);
  const syntheticEmail = `seed-${accountTag}@seed.webthreeledgerbackup.app`;

  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(normalizedPhrase),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode(`wtlb:seed-secret:v1:${accountTag}`),
      iterations: 150000,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );

  const derivedHex = bytesToHex(new Uint8Array(derivedBits));
  // Ensure deterministic complexity (upper, lower, digits, symbol) without exposing seed words
  const derivedPassword = `Wtlb!${derivedHex.slice(0, 56)}9aZ`;

  return {
    syntheticEmail,
    derivedPassword,
    accountTag,
    wordCount: words.length as 12 | 24,
  };
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  valid: boolean;
  hint?: string;
} {
  if (!password) {
    return { score: 0, label: 'Enter password', valid: false };
  }
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);
  const longEnough = password.length >= 8;

  if (!longEnough) {
    return {
      score: 1,
      label: 'Too short',
      valid: false,
      hint: 'Use at least 8 characters with uppercase, lowercase, and numbers.',
    };
  }

  const variety = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;
  if (password.length >= 12 && variety >= 3) {
    return { score: 4, label: 'Strong', valid: true };
  }
  if (variety >= 3) {
    return { score: 3, label: 'Good', valid: true };
  }
  if (variety >= 2) {
    return { score: 2, label: 'Fair', valid: true };
  }
  return {
    score: 1,
    label: 'Weak',
    valid: false,
    hint: 'Mix uppercase, lowercase, and numbers or symbols.',
  };
}
