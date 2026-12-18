export interface ClientGeoResult {
  country: string;
  countryCode: string;
  city: string;
  flag: string;
}

const REGION_DISPLAY =
  typeof Intl !== 'undefined' && 'DisplayNames' in Intl
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

const TIMEZONE_FALLBACK: Record<string, { code: string; name: string; city: string }> = {
  'Africa/Lagos': { code: 'NG', name: 'Nigeria', city: 'Lagos' },
  'Africa/Accra': { code: 'GH', name: 'Ghana', city: 'Accra' },
  'Africa/Nairobi': { code: 'KE', name: 'Kenya', city: 'Nairobi' },
  'Africa/Johannesburg': { code: 'ZA', name: 'South Africa', city: 'Johannesburg' },
  'Africa/Cairo': { code: 'EG', name: 'Egypt', city: 'Cairo' },
  'Europe/London': { code: 'GB', name: 'United Kingdom', city: 'London' },
  'Europe/Berlin': { code: 'DE', name: 'Germany', city: 'Berlin' },
  'Europe/Paris': { code: 'FR', name: 'France', city: 'Paris' },
  'Europe/Amsterdam': { code: 'NL', name: 'Netherlands', city: 'Amsterdam' },
  'Europe/Madrid': { code: 'ES', name: 'Spain', city: 'Madrid' },
  'Europe/Rome': { code: 'IT', name: 'Italy', city: 'Rome' },
  'Europe/Dublin': { code: 'IE', name: 'Ireland', city: 'Dublin' },
  'Europe/Zurich': { code: 'CH', name: 'Switzerland', city: 'Zurich' },
  'America/New_York': { code: 'US', name: 'United States', city: 'New York' },
  'America/Chicago': { code: 'US', name: 'United States', city: 'Chicago' },
  'America/Denver': { code: 'US', name: 'United States', city: 'Denver' },
  'America/Los_Angeles': { code: 'US', name: 'United States', city: 'Los Angeles' },
  'America/Toronto': { code: 'CA', name: 'Canada', city: 'Toronto' },
  'America/Vancouver': { code: 'CA', name: 'Canada', city: 'Vancouver' },
  'America/Sao_Paulo': { code: 'BR', name: 'Brazil', city: 'São Paulo' },
  'America/Mexico_City': { code: 'MX', name: 'Mexico', city: 'Mexico City' },
  'Asia/Dubai': { code: 'AE', name: 'United Arab Emirates', city: 'Dubai' },
  'Asia/Kolkata': { code: 'IN', name: 'India', city: 'Mumbai' },
  'Asia/Singapore': { code: 'SG', name: 'Singapore', city: 'Singapore' },
  'Asia/Tokyo': { code: 'JP', name: 'Japan', city: 'Tokyo' },
  'Asia/Seoul': { code: 'KR', name: 'South Korea', city: 'Seoul' },
  'Asia/Manila': { code: 'PH', name: 'Philippines', city: 'Manila' },
  'Asia/Hong_Kong': { code: 'HK', name: 'Hong Kong', city: 'Hong Kong' },
  'Australia/Sydney': { code: 'AU', name: 'Australia', city: 'Sydney' },
  'Pacific/Auckland': { code: 'NZ', name: 'New Zealand', city: 'Auckland' },
};

function codeToFlag(code: string): string {
  const clean = (code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return '🌍';
  const offset = 127397;
  return String.fromCodePoint(clean.charCodeAt(0) + offset, clean.charCodeAt(1) + offset);
}

function geoFromHints(): ClientGeoResult {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz && TIMEZONE_FALLBACK[tz]) {
      const hit = TIMEZONE_FALLBACK[tz];
      return { country: hit.name, countryCode: hit.code, city: hit.city, flag: codeToFlag(hit.code) };
    }
    const lang = navigator.language || '';
    const match = lang.match(/[-_]([A-Za-z]{2})$/);
    if (match) {
      const code = match[1].toUpperCase();
      return {
        country: REGION_DISPLAY?.of(code) || code,
        countryCode: code,
        city: '',
        flag: codeToFlag(code),
      };
    }
  } catch {
    // ignore
  }
  return { country: 'Unknown Location', countryCode: '', city: '', flag: '🌍' };
}

async function fetchJsonSafe(url: string, timeoutMs = 4000): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function detectVisitorCountryClient(): Promise<ClientGeoResult> {
  // 1. Try get.geojs.io (fast, CORS-friendly HTTPS)
  const geojs = await fetchJsonSafe('https://get.geojs.io/v1/ip/geo.json');
  if (geojs && typeof geojs.country === 'string' && typeof geojs.country_code === 'string') {
    const code = geojs.country_code.toUpperCase().slice(0, 8);
    return {
      country: geojs.country.slice(0, 80),
      countryCode: code,
      city: typeof geojs.city === 'string' ? geojs.city.slice(0, 80) : '',
      flag: codeToFlag(code),
    };
  }

  // 2. Fallback to ipwho.is
  const ipwho = await fetchJsonSafe('https://ipwho.is/');
  if (ipwho && ipwho.success === true && typeof ipwho.country === 'string' && typeof ipwho.country_code === 'string') {
    const code = ipwho.country_code.toUpperCase().slice(0, 8);
    return {
      country: ipwho.country.slice(0, 80),
      countryCode: code,
      city: typeof ipwho.city === 'string' ? ipwho.city.slice(0, 80) : '',
      flag: codeToFlag(code),
    };
  }

  // 3. Fallback to timezone / locale
  return geoFromHints();
}

export function generateSupportCapabilityId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `sup-${hex}`;
}

export function generateSupportMessageId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `msg-${hex}`;
}

export function generateTicketShortCode(): string {
  const bytes = new Uint8Array(2);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/**
 * Safely calls an optional Express JSON endpoint without ever throwing HTML/404 JSON parse errors.
 */
export async function safeJsonFetch<T = Record<string, unknown>>(
  url: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: T | null }> {
  try {
    const res = await fetch(url, init);
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { ok: false, status: res.status, data: null };
    }
    const data = (await res.json()) as T;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}
