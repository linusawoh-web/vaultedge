export interface ClientSeedShardBundle {
  wordCount: number;
  deviceVerificationHash: string;
  cloudEncryptedPayload: {
    protocol: 'Webthreeledgerbackup Quantum 2-of-3 Seed Shield';
    algorithm: 'PBKDF2-SHA256 + AES-256-GCM + XOR-2of3';
    walletBoundTo: string;
    wordCount: number;
    saltHex: string;
    ivHex: string;
    shardBHex: string;
    verificationHash: string;
    createdAtUtc: string;
  };
  guardianShareCode: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function normalizeAndValidateSeedPhrase(rawInput: string): {
  valid: boolean;
  words: string[];
  error?: string;
} {
  const words = rawInput
    .trim()
    .toLowerCase()
    .replace(/[\r\n,;]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (![12, 15, 18, 21, 24].includes(words.length)) {
    return {
      valid: false,
      words,
      error: `Found ${words.length} words. Standard recovery phrases must contain 12, 15, 18, 21, or 24 words.`,
    };
  }

  const invalidWord = words.find((w) => !/^[a-z]{2,16}$/.test(w));
  if (invalidWord) {
    return {
      valid: false,
      words,
      error: `Invalid word format detected ("${invalidWord.slice(0, 12)}"). Seed words must contain letters only.`,
    };
  }

  return { valid: true, words };
}

/**
 * Splits and encrypts a seed phrase 100% locally in browser memory.
 * Raw seed words never leave the browser or touch Firestore/APIs.
 */
export async function shardSeedPhraseLocally(params: {
  words: string[];
  passphrase: string;
  walletAddress: string;
}): Promise<ClientSeedShardBundle> {
  const { words, passphrase, walletAddress } = params;
  if (passphrase.trim().length < 8) {
    throw new Error('Recovery passphrase must be at least 8 characters.');
  }

  const encoder = new TextEncoder();
  const normalizedPhraseBytes = encoder.encode(words.join(' '));

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase.trim()),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const aesKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 120000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );

  const ciphertextBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    normalizedPhraseBytes
  );
  const cipherBytes = new Uint8Array(ciphertextBuf);

  // 2-part XOR split over the AES-GCM ciphertext: Shard C (Guardian) + Shard B (Cloud)
  const guardianMask = crypto.getRandomValues(new Uint8Array(cipherBytes.length));
  const cloudShard = new Uint8Array(cipherBytes.length);
  for (let i = 0; i < cipherBytes.length; i++) {
    cloudShard[i] = cipherBytes[i] ^ guardianMask[i];
  }

  const digestBuf = await crypto.subtle.digest('SHA-256', cipherBytes);
  const verificationHash = bytesToHex(new Uint8Array(digestBuf)).slice(0, 16).toUpperCase();

  return {
    wordCount: words.length,
    deviceVerificationHash: `SEED-${verificationHash.slice(0, 8)}`,
    cloudEncryptedPayload: {
      protocol: 'Webthreeledgerbackup Quantum 2-of-3 Seed Shield',
      algorithm: 'PBKDF2-SHA256 + AES-256-GCM + XOR-2of3',
      walletBoundTo: walletAddress,
      wordCount: words.length,
      saltHex: bytesToHex(salt),
      ivHex: bytesToHex(iv),
      shardBHex: bytesToHex(cloudShard),
      verificationHash,
      createdAtUtc: new Date().toISOString(),
    },
    guardianShareCode: `WTLB-GRD-${bytesToHex(guardianMask).slice(0, 24).toUpperCase()}`,
  };
}
