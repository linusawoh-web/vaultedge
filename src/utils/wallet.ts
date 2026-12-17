// Pure-TypeScript Keccak-256 + EIP-55 checksummed address & per-user MPC shard derivation

const MASK64 = 0xffffffffffffffffn;

const KECCAK_RC: readonly bigint[] = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

const KECCAK_ROTC = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14, 27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44];
const KECCAK_PILN = [10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4, 15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1];

function rotl64(x: bigint, n: number): bigint {
  const shift = BigInt(n);
  return ((x << shift) | (x >> (64n - shift))) & MASK64;
}

function keccakF(st: bigint[]): void {
  const bc = new Array<bigint>(5).fill(0n);
  for (let r = 0; r < 24; r++) {
    for (let i = 0; i < 5; i++) {
      bc[i] = st[i] ^ st[i + 5] ^ st[i + 10] ^ st[i + 15] ^ st[i + 20];
    }
    for (let i = 0; i < 5; i++) {
      const t = bc[(i + 4) % 5] ^ rotl64(bc[(i + 1) % 5], 1);
      for (let j = 0; j < 25; j += 5) {
        st[j + i] = (st[j + i] ^ t) & MASK64;
      }
    }
    let t = st[1];
    for (let i = 0; i < 24; i++) {
      const j = KECCAK_PILN[i];
      bc[0] = st[j];
      st[j] = rotl64(t, KECCAK_ROTC[i]);
      t = bc[0];
    }
    for (let j = 0; j < 25; j += 5) {
      for (let i = 0; i < 5; i++) bc[i] = st[j + i];
      for (let i = 0; i < 5; i++) {
        st[j + i] = (bc[i] ^ ((~bc[(i + 1) % 5] & MASK64) & bc[(i + 2) % 5])) & MASK64;
      }
    }
    st[0] = (st[0] ^ KECCAK_RC[r]) & MASK64;
  }
}

export function keccak256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const rate = 136; // 1088 bits
  const state = new Array<bigint>(25).fill(0n);

  let offset = 0;
  while (bytes.length - offset >= rate) {
    for (let i = 0; i < rate / 8; i++) {
      let lane = 0n;
      for (let b = 0; b < 8; b++) {
        lane |= BigInt(bytes[offset + i * 8 + b]) << BigInt(b * 8);
      }
      state[i] ^= lane;
    }
    keccakF(state);
    offset += rate;
  }

  const block = new Uint8Array(rate);
  block.set(bytes.subarray(offset));
  block[bytes.length - offset] ^= 0x01;
  block[rate - 1] ^= 0x80;

  for (let i = 0; i < rate / 8; i++) {
    let lane = 0n;
    for (let b = 0; b < 8; b++) {
      lane |= BigInt(block[i * 8 + b]) << BigInt(b * 8);
    }
    state[i] ^= lane;
  }
  keccakF(state);

  let out = '';
  for (let i = 0; i < 4; i++) {
    const lane = state[i];
    for (let b = 0; b < 8; b++) {
      const byte = Number((lane >> BigInt(b * 8)) & 0xffn);
      out += byte.toString(16).padStart(2, '0');
    }
  }
  return out;
}

export function toEip55ChecksumAddress(rawAddress: string): string {
  const clean = rawAddress.toLowerCase().replace(/^0x/, '');
  const hash = keccak256Hex(clean);
  let checksummed = '0x';
  for (let i = 0; i < 40; i++) {
    const nibble = parseInt(hash[i], 16);
    checksummed += nibble >= 8 ? clean[i].toUpperCase() : clean[i];
  }
  return checksummed;
}

export const toChecksumAddress = toEip55ChecksumAddress;

export function deriveVaultAddress(uid: string): string {
  const digest = keccak256Hex(`vaultguard:mpc-vault:v2:${uid}`);
  return toEip55ChecksumAddress(digest.slice(24, 64));
}

export function formatShortAddress(address: string): string {
  if (!address || address.length < 12) return address || '0x0000...0000';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export interface ShardFingerprints {
  device: string;
  cloud: string;
  guardian: string;
}

export function deriveShardFingerprints(uid: string): ShardFingerprints {
  const digest = keccak256Hex(`vaultguard:shards:v2:${uid}`).toUpperCase();
  return {
    device: `SHARD-A1 · ${digest.slice(0, 4)}`,
    cloud: `SHARD-B2 · ${digest.slice(4, 8)}`,
    guardian: `SHARD-C3 · ${digest.slice(8, 12)}`,
  };
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Browser Passkey Enclave';
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone · Secure Enclave';
  if (/iPad/i.test(ua)) return 'iPad · Secure Enclave';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac · Secure Enclave';
  if (/Android/i.test(ua)) return 'Android · Titan Passkey';
  if (/Windows/i.test(ua)) return 'Windows PC · TPM Passkey';
  if (/Linux/i.test(ua)) return 'Linux · WebAuthn Enclave';
  return 'Browser Passkey Enclave';
}

export function isValidEvmAddress(addr: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(addr.trim());
}

export function isValidSolanaAddress(addr: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr.trim());
}

export function isValidRecipientAddress(symbol: string, addr: string): boolean {
  const cleaned = addr.trim();
  if (!cleaned) return false;
  if (symbol === 'SOL') {
    return isValidSolanaAddress(cleaned) || isValidEvmAddress(cleaned);
  }
  if (symbol === 'BTC') {
    return /^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$/.test(cleaned) || isValidEvmAddress(cleaned);
  }
  if (symbol === 'XRP') {
    return /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(cleaned) || isValidEvmAddress(cleaned);
  }
  if (symbol === 'XLM') {
    return /^G[A-Z2-7]{55}$/.test(cleaned) || isValidEvmAddress(cleaned);
  }
  if (symbol === 'TRX') {
    return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(cleaned) || isValidEvmAddress(cleaned);
  }
  if (['ADA', 'DOT', 'LTC', 'DOGE', 'TON'].includes(symbol)) {
    return /^[a-zA-Z0-9:_-]{26,110}$/.test(cleaned);
  }
  return isValidEvmAddress(cleaned) || /^[a-zA-Z0-9:_-]{24,110}$/.test(cleaned);
}

export function extractAddressFromQrPayload(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Strip URI schemes like ethereum:0x...@1?value=... or solana:Addr?amount=...
  const withoutScheme = trimmed.replace(/^[a-zA-Z0-9+.-]+:/, '').replace(/^\/\//, '');
  const beforeQuery = withoutScheme.split(/[?@]/)[0];
  return beforeQuery.trim();
}

export function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
