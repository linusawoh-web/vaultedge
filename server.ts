import express, { Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = process.cwd();
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'linusawoh@gmail.com').trim().toLowerCase();

function loadFirebaseApiKey(): string {
  if (process.env.FIREBASE_WEB_API_KEY) return process.env.FIREBASE_WEB_API_KEY.trim();
  try {
    const raw = fs.readFileSync(path.join(ROOT_DIR, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: string };
    return typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
  } catch {
    return '';
  }
}

const FIREBASE_API_KEY = loadFirebaseApiKey();

// --- Live Market Prices (Existing) ---
interface CachedQuote {
  symbol: string;
  usd: number;
  change24hPct: number | null;
}

interface PriceCache {
  expiresAt: number;
  source: string;
  updatedAt: string;
  prices: Record<string, CachedQuote>;
}

let priceCache: PriceCache | null = null;

const COINGECKO_MAP: Record<string, string> = {
  bitcoin: 'BTC',
  ethereum: 'ETH',
  solana: 'SOL',
  'usd-coin': 'USDC',
  tether: 'USDT',
  binancecoin: 'BNB',
  ripple: 'XRP',
  stellar: 'XLM',
  cardano: 'ADA',
  dogecoin: 'DOGE',
  'avalanche-2': 'AVAX',
  tron: 'TRX',
  polkadot: 'DOT',
  chainlink: 'LINK',
  litecoin: 'LTC',
  'the-open-network': 'TON',
  'shiba-inu': 'SHIB',
  uniswap: 'UNI',
  'matic-network': 'POL',
  arbitrum: 'ARB',
  algorand: 'ALGO',
  'hedera-hashgraph': 'HBAR',
};

const ALL_SYMBOLS = Object.values(COINGECKO_MAP);

async function fetchJsonWithTimeout(url: string, timeoutMs = 5500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'Webthreeledgerbackup/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveMarketQuotes(): Promise<{ source: string; prices: Record<string, CachedQuote> }> {
  const prices: Record<string, CachedQuote> = {};
  let primarySource = 'coingecko';

  try {
    const ids = Object.keys(COINGECKO_MAP).join(',');
    const cg = (await fetchJsonWithTimeout(
      `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`
    )) as Record<string, { usd?: number; usd_24h_change?: number }>;

    for (const [id, sym] of Object.entries(COINGECKO_MAP)) {
      const row = cg?.[id];
      if (row && typeof row.usd === 'number' && row.usd > 0) {
        prices[sym] = {
          symbol: sym,
          usd: row.usd,
          change24hPct: typeof row.usd_24h_change === 'number' ? row.usd_24h_change : null,
        };
      }
    }
  } catch {
    primarySource = 'kraken+coinbase';
  }

  const missingCount = ALL_SYMBOLS.filter((s) => !prices[s]).length;
  if (missingCount > 0) {
    const [krakenRes, coinbaseRes] = await Promise.allSettled([
      fetchJsonWithTimeout(
        'https://api.kraken.com/0/public/Ticker?pair=XBTUSD,ETHUSD,SOLUSD,USDCUSD,USDTUSD,XRPUSD,XLMUSD,ADAUSD,DOGEUSD,AVAXUSD,TRXUSD,DOTUSD,LINKUSD,LTCUSD,TONUSD,SHIBUSD,UNIUSD,POLUSD,ARBUSD,ALGOUSD,HBARUSD'
      ),
      fetchJsonWithTimeout('https://api.coinbase.com/v2/exchange-rates?currency=USD'),
    ]);

    const krakenPairs: Record<string, string> = {
      XXBTZUSD: 'BTC',
      XBTUSD: 'BTC',
      XETHZUSD: 'ETH',
      ETHUSD: 'ETH',
      SOLUSD: 'SOL',
      USDCUSD: 'USDC',
      USDTZUSD: 'USDT',
      USDTUSD: 'USDT',
      XXRPZUSD: 'XRP',
      XRPUSD: 'XRP',
      XXLMZUSD: 'XLM',
      XLMUSD: 'XLM',
      ADAUSD: 'ADA',
      XDGUSD: 'DOGE',
      DOGEUSD: 'DOGE',
      AVAXUSD: 'AVAX',
      TRXUSD: 'TRX',
      DOTUSD: 'DOT',
      LINKUSD: 'LINK',
      XLTCZUSD: 'LTC',
      LTCUSD: 'LTC',
      TONUSD: 'TON',
      SHIBUSD: 'SHIB',
      UNIUSD: 'UNI',
      POLUSD: 'POL',
      ARBUSD: 'ARB',
      ALGOUSD: 'ALGO',
      HBARUSD: 'HBAR',
    };

    if (krakenRes.status === 'fulfilled') {
      const kData = krakenRes.value as { result?: Record<string, { c?: [string, string]; o?: string }> };
      for (const [pair, ticker] of Object.entries(kData?.result || {})) {
        const sym = krakenPairs[pair];
        if (!sym || prices[sym]) continue;
        const last = Number(ticker?.c?.[0]);
        const open = Number(ticker?.o);
        if (Number.isFinite(last) && last > 0) {
          prices[sym] = {
            symbol: sym,
            usd: last,
            change24hPct: Number.isFinite(open) && open > 0 ? ((last - open) / open) * 100 : null,
          };
        }
      }
    }

    if (coinbaseRes.status === 'fulfilled') {
      const cbData = coinbaseRes.value as { data?: { rates?: Record<string, string> } };
      const rates = cbData?.data?.rates || {};
      for (const sym of ALL_SYMBOLS) {
        const rateKey = sym === 'POL' && !rates.POL ? 'MATIC' : sym;
        const inv = Number(rates[rateKey]);
        if (Number.isFinite(inv) && inv > 0 && !prices[sym]) {
          prices[sym] = { symbol: sym, usd: 1 / inv, change24hPct: null };
        }
      }
    }
  }

  if (!prices.BTC || !prices.ETH || !prices.SOL || !prices.USDC) {
    throw new Error('Upstream crypto feeds unavailable');
  }

  return { source: primarySource, prices };
}

// --- Live Support & Two-Way Telegram Hub ---

interface SupportMessage {
  id: string;
  threadId: string;
  sender: 'visitor' | 'admin' | 'system';
  channel: 'web' | 'telegram';
  senderName: string;
  text: string;
  createdAt: string;
}

interface SupportThread {
  id: string;
  shortCode: string;
  visitorTokenHash: string;
  visitorName: string;
  visitorEmail: string;
  userId: string;
  isGuest: boolean;
  country: string;
  countryCode: string;
  city: string;
  flag: string;
  page: string;
  status: 'open' | 'resolved';
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  lastMessagePreview: string;
  unreadForAdmin: number;
  unreadForVisitor: number;
  visitorAlertSent: boolean;
  lastTelegramMessageId: number | null;
  messages: SupportMessage[];
}

interface PublicSupportThread {
  id: string;
  shortCode: string;
  visitorName: string;
  visitorEmail: string;
  userId: string;
  isGuest: boolean;
  country: string;
  countryCode: string;
  city: string;
  flag: string;
  page: string;
  status: 'open' | 'resolved';
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  lastMessagePreview: string;
  unreadForAdmin: number;
  unreadForVisitor: number;
  visitorOnline: boolean;
  messages: SupportMessage[];
}

interface TelegramStatusInfo {
  configured: boolean;
  hasBotToken: boolean;
  hasChatId: boolean;
  botUsername: string;
  mode: 'polling' | 'webhook' | 'disabled' | 'error';
  lastError: string;
  ntfyConfigured: boolean;
  ntfyLastError: string;
}

interface GeoResult {
  country: string;
  countryCode: string;
  city: string;
  flag: string;
}

const supportThreads = new Map<string, SupportThread>();
const threadIdByShortCode = new Map<string, string>();
const threadIdByTelegramMsgId = new Map<number, string>();
const visitorStreams = new Map<string, Set<Response>>();
const adminStreams = new Set<Response>();
const adminStreamTickets = new Map<string, number>();
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

const telegramState: TelegramStatusInfo = {
  configured: false,
  hasBotToken: false,
  hasChatId: false,
  botUsername: '',
  mode: 'disabled',
  lastError: '',
  ntfyConfigured: false,
  ntfyLastError: '',
};

let telegramPollingActive = false;
let telegramLastUpdateId = 0;

function getTelegramToken(): string {
  return (process.env.TELEGRAM_BOT_TOKEN || '').trim();
}

function getTelegramChatId(): string {
  return (process.env.TELEGRAM_CHAT_ID || '').trim();
}

function getTelegramWebhookSecret(): string {
  return (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
}

function getNtfyTopic(): string {
  const raw = (process.env.NTFY_TOPIC || '').trim();
  // Restrict to safe topic characters so it cannot inject path segments or headers
  return /^[A-Za-z0-9_-]{3,64}$/.test(raw) ? raw : '';
}

function getNtfyServer(): string {
  const raw = (process.env.NTFY_SERVER || '').trim();
  if (!raw) return 'https://ntfy.sh';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return 'https://ntfy.sh';
    const host = parsed.hostname.toLowerCase();
    // Block loopback, private, and link-local hosts (SSRF protection)
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return 'https://ntfy.sh';
    }
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return 'https://ntfy.sh';
  }
}

function getSafeAppClickUrl(threadId?: string): string | null {
  const raw = (process.env.APP_URL || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    parsed.searchParams.set('open', 'support');
    if (threadId && /^sup-[a-f0-9]{16,40}$/.test(threadId)) {
      parsed.searchParams.set('thread', threadId);
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

async function sendNtfyUrgentAlert(options: {
  title: string;
  message: string;
  tags?: string;
  threadId?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const topic = getNtfyTopic();
  if (!topic) {
    telegramState.ntfyConfigured = false;
    return { ok: false, error: 'NTFY_TOPIC is not configured.' };
  }
  telegramState.ntfyConfigured = true;
  const server = getNtfyServer();
  const endpoint = `${server}/${encodeURIComponent(topic)}`;

  // Header values must stay single-line ASCII for fetch compatibility
  const cleanTitle = clampText(options.title, 120).replace(/[^\x20-\x7E]/g, '').trim() || 'Live Support Alert';
  const cleanTags = clampText(options.tags || 'rotating_light,incoming_envelope', 80).replace(/[^\x20-\x7E]/g, '');
  const headers: Record<string, string> = {
    Title: cleanTitle,
    Priority: 'urgent',
    Tags: cleanTags,
    'Content-Type': 'text/plain; charset=utf-8',
  };
  const clickUrl = getSafeAppClickUrl(options.threadId);
  if (clickUrl) {
    headers.Click = clickUrl;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers,
      body: clampText(options.message, 1500),
    });
    if (!res.ok) {
      const errMsg = `ntfy delivery failed (HTTP ${res.status})`;
      telegramState.ntfyLastError = errMsg;
      broadcastToAdmins('telegram:status', telegramState);
      return { ok: false, error: errMsg };
    }
    telegramState.ntfyLastError = '';
    return { ok: true };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unable to reach ntfy server';
    telegramState.ntfyLastError = errMsg;
    broadcastToAdmins('telegram:status', telegramState);
    return { ok: false, error: errMsg };
  } finally {
    clearTimeout(timer);
  }
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function tokensMatch(token: string, expectedHash: string): boolean {
  if (!token || !expectedHash) return false;
  const candidate = Buffer.from(hashToken(token), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function countryCodeToFlag(code: string): string {
  const clean = (code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return '🌍';
  const offset = 127397;
  return String.fromCodePoint(clean.charCodeAt(0) + offset, clean.charCodeAt(1) + offset);
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  if (!ip) return true;
  const cleaned = ip.replace(/^::ffff:/, '').trim();
  return (
    cleaned === '127.0.0.1' ||
    cleaned === '::1' ||
    cleaned === 'localhost' ||
    cleaned.startsWith('10.') ||
    cleaned.startsWith('192.168.') ||
    cleaned.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(cleaned)
  );
}

function extractClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket.remoteAddress || req.ip || '';
}

const REGION_DISPLAY = typeof Intl !== 'undefined' && 'DisplayNames' in Intl
  ? new Intl.DisplayNames(['en'], { type: 'region' })
  : null;

const TIMEZONE_COUNTRY_FALLBACK: Record<string, { code: string; name: string; city: string }> = {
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

function geoFromClientHints(localeHint: string, timezoneHint: string): GeoResult {
  const tz = clampText(timezoneHint, 64);
  if (tz && TIMEZONE_COUNTRY_FALLBACK[tz]) {
    const row = TIMEZONE_COUNTRY_FALLBACK[tz];
    return {
      country: row.name,
      countryCode: row.code,
      city: row.city,
      flag: countryCodeToFlag(row.code),
    };
  }
  const locale = clampText(localeHint, 32);
  const regionMatch = locale.match(/[-_]([A-Za-z]{2})$/);
  if (regionMatch) {
    const code = regionMatch[1].toUpperCase();
    const name = REGION_DISPLAY?.of(code) || code;
    return {
      country: name,
      countryCode: code,
      city: '',
      flag: countryCodeToFlag(code),
    };
  }
  return { country: 'Unknown Location', countryCode: '', city: '', flag: '🌍' };
}

async function resolveVisitorGeo(req: Request, localeHint = '', timezoneHint = ''): Promise<GeoResult> {
  // 1. Trust platform edge geo headers if provided by Cloud Run / Cloudflare / Vercel
  const headerCode = clampText(
    req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || req.headers['x-appengine-country'],
    8
  ).toUpperCase();
  const headerCity = clampText(
    req.headers['cf-ipcity'] || req.headers['x-vercel-ip-city'] || req.headers['x-appengine-city'],
    64
  );
  if (/^[A-Z]{2}$/.test(headerCode) && headerCode !== 'XX' && headerCode !== 'T1') {
    return {
      country: REGION_DISPLAY?.of(headerCode) || headerCode,
      countryCode: headerCode,
      city: headerCity ? decodeURIComponent(headerCity) : '',
      flag: countryCodeToFlag(headerCode),
    };
  }

  // 2. IP lookup via allowlisted HTTPS geo providers
  const rawIp = extractClientIp(req).replace(/^::ffff:/, '');
  if (!isPrivateOrLoopbackIp(rawIp)) {
    const encodedIp = encodeURIComponent(rawIp);
    try {
      const data = (await fetchJsonWithTimeout(`https://ipwho.is/${encodedIp}`, 3500)) as {
        success?: boolean;
        country?: string;
        country_code?: string;
        city?: string;
      };
      if (data?.success && data.country && data.country_code) {
        return {
          country: clampText(data.country, 64),
          countryCode: clampText(data.country_code, 8).toUpperCase(),
          city: clampText(data.city || '', 64),
          flag: countryCodeToFlag(data.country_code),
        };
      }
    } catch {
      // Fallback to geojs.io
    }

    try {
      const data = (await fetchJsonWithTimeout(`https://get.geojs.io/v1/ip/geo/${encodedIp}.json`, 3500)) as {
        country?: string;
        country_code?: string;
        city?: string;
      };
      if (data?.country && data.country_code) {
        return {
          country: clampText(data.country, 64),
          countryCode: clampText(data.country_code, 8).toUpperCase(),
          city: clampText(data.city || '', 64),
          flag: countryCodeToFlag(data.country_code),
        };
      }
    } catch {
      // Fall back to client hints
    }
  }

  return geoFromClientHints(localeHint, timezoneHint);
}

function allowRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

function sanitizeThreadForAdmin(thread: SupportThread): PublicSupportThread {
  const visitorOnline = (visitorStreams.get(thread.id)?.size ?? 0) > 0;
  return {
    id: thread.id,
    shortCode: thread.shortCode,
    visitorName: thread.visitorName,
    visitorEmail: thread.visitorEmail,
    userId: thread.userId,
    isGuest: thread.isGuest,
    country: thread.country,
    countryCode: thread.countryCode,
    city: thread.city,
    flag: thread.flag,
    page: thread.page,
    status: thread.status,
    createdAt: thread.createdAt,
    updatedAt: thread.updatedAt,
    lastMessageAt: thread.lastMessageAt,
    lastMessagePreview: thread.lastMessagePreview,
    unreadForAdmin: thread.unreadForAdmin,
    unreadForVisitor: thread.unreadForVisitor,
    visitorOnline,
    messages: thread.messages,
  };
}

function sanitizeThreadForVisitor(thread: SupportThread): PublicSupportThread {
  return {
    ...sanitizeThreadForAdmin(thread),
    unreadForAdmin: 0,
  };
}

function writeSseEvent(res: Response, event: string, data: unknown): void {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // closed connection
  }
}

function broadcastToAdmins(event: string, data: unknown): void {
  for (const res of adminStreams) {
    writeSseEvent(res, event, data);
  }
}

function broadcastToVisitor(threadId: string, event: string, data: unknown): void {
  const set = visitorStreams.get(threadId);
  if (!set) return;
  for (const res of set) {
    writeSseEvent(res, event, data);
  }
}

function generateShortCode(): string {
  for (let i = 0; i < 12; i++) {
    const code = crypto.randomBytes(2).toString('hex').toUpperCase();
    if (!threadIdByShortCode.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function getSortedAdminThreads(): PublicSupportThread[] {
  return Array.from(supportThreads.values())
    .sort((a, b) => Date.parse(b.lastMessageAt || b.updatedAt) - Date.parse(a.lastMessageAt || a.updatedAt))
    .map(sanitizeThreadForAdmin);
}

// --- Telegram Bot API Helpers ---
async function telegramApiCall(method: string, payload?: Record<string, unknown>, timeoutMs = 12000): Promise<unknown> {
  const token = getTelegramToken();
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is not configured');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://api.telegram.org/bot${token}/${method}`;
    const res = await fetch(url, {
      method: payload ? 'POST' : 'GET',
      signal: controller.signal,
      headers: payload ? { 'Content-Type': 'application/json' } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const json = (await res.json()) as { ok?: boolean; result?: unknown; description?: string };
    if (!json.ok) {
      throw new Error(json.description || `Telegram API error (${res.status})`);
    }
    return json.result;
  } finally {
    clearTimeout(timer);
  }
}

async function sendTelegramNotification(
  htmlText: string,
  options?: { replyToMessageId?: number | null; threadId?: string }
): Promise<number | null> {
  const token = getTelegramToken();
  const chatId = getTelegramChatId();
  if (!token || !chatId) return null;

  try {
    const body: Record<string, unknown> = {
      chat_id: chatId,
      text: htmlText,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    };
    if (options?.replyToMessageId) {
      body.reply_to_message_id = options.replyToMessageId;
      body.allow_sending_without_reply = true;
    }
    const result = (await telegramApiCall('sendMessage', body, 8000)) as { message_id?: number };
    const msgId = typeof result?.message_id === 'number' ? result.message_id : null;
    if (msgId && options?.threadId) {
      threadIdByTelegramMsgId.set(msgId, options.threadId);
      const thread = supportThreads.get(options.threadId);
      if (thread) thread.lastTelegramMessageId = msgId;
    }
    telegramState.lastError = '';
    return msgId;
  } catch (err) {
    telegramState.lastError = err instanceof Error ? err.message : 'Failed to deliver Telegram alert';
    broadcastToAdmins('telegram:status', telegramState);
    return null;
  }
}

function formatLocationLine(thread: SupportThread): string {
  const place = thread.city ? `${thread.city}, ${thread.country}` : thread.country;
  return `${thread.flag} ${place}`;
}

async function notifyAdminOfVisitorOpen(thread: SupportThread): Promise<void> {
  const nameLine = thread.isGuest
    ? `${escapeHtml(thread.visitorName)} (Guest Visitor)`
    : `${escapeHtml(thread.visitorName)} · ${escapeHtml(thread.visitorEmail)}`;

  const html = [
    `<b>New Live Support Visitor</b>`,
    `Visitor: ${nameLine}`,
    `Country: ${escapeHtml(formatLocationLine(thread))}`,
    `Page: ${escapeHtml(thread.page)}`,
    `Ticket: <code>#${escapeHtml(thread.shortCode)}</code>`,
    ``,
    `<i>Swipe-reply to this message (or type /reply ${escapeHtml(thread.shortCode)} your message) to respond directly.</i>`,
  ].join('\n');

  const place = thread.city ? `${thread.city}, ${thread.country}` : thread.country;
  await Promise.allSettled([
    sendTelegramNotification(html, { threadId: thread.id }),
    sendNtfyUrgentAlert({
      title: `URGENT: Visitor Opened Live Support`,
      message: `${thread.visitorName}${thread.isGuest ? ' (Guest)' : ''} from ${place} opened Live Support on ${thread.page} (#${thread.shortCode}).`,
      tags: 'rotating_light,wave',
      threadId: thread.id,
    }),
  ]);
}

async function notifyAdminOfVisitorMessage(thread: SupportThread, msg: SupportMessage): Promise<void> {
  const header = thread.isGuest
    ? `<b>${escapeHtml(thread.visitorName)}</b> (Guest)`
    : `<b>${escapeHtml(thread.visitorName)}</b> · ${escapeHtml(thread.visitorEmail)}`;

  const html = [
    `${header}`,
    `${escapeHtml(formatLocationLine(thread))} · <code>#${escapeHtml(thread.shortCode)}</code>`,
    ``,
    escapeHtml(msg.text),
    ``,
    `<i>Reply to this message to answer on the website.</i>`,
  ].join('\n');

  const place = thread.city ? `${thread.city}, ${thread.country}` : thread.country;
  await Promise.allSettled([
    sendTelegramNotification(html, {
      threadId: thread.id,
      replyToMessageId: thread.lastTelegramMessageId,
    }),
    sendNtfyUrgentAlert({
      title: `URGENT MESSAGE: ${thread.visitorName}`,
      message: `${place} (#${thread.shortCode}): ${msg.text}`,
      tags: 'rotating_light,incoming_envelope',
      threadId: thread.id,
    }),
  ]);
}

function deliverAdminReply(thread: SupportThread, text: string, channel: 'web' | 'telegram', senderName = 'Support Team'): SupportMessage {
  const nowIso = new Date().toISOString();
  const msg: SupportMessage = {
    id: `msg-${crypto.randomBytes(6).toString('hex')}`,
    threadId: thread.id,
    sender: 'admin',
    channel,
    senderName: clampText(senderName, 60) || 'Support Team',
    text: clampText(text, 2000),
    createdAt: nowIso,
  };
  thread.messages.push(msg);
  if (thread.messages.length > 250) {
    thread.messages = thread.messages.slice(-250);
  }
  thread.updatedAt = nowIso;
  thread.lastMessageAt = nowIso;
  thread.lastMessagePreview = msg.text.slice(0, 140);
  thread.unreadForAdmin = 0;
  thread.unreadForVisitor += 1;
  thread.status = 'open';

  broadcastToVisitor(thread.id, 'message:new', { message: msg, thread: sanitizeThreadForVisitor(thread) });
  broadcastToAdmins('message:new', { message: msg, thread: sanitizeThreadForAdmin(thread) });
  if (channel === 'telegram') {
    broadcastToAdmins('telegram:reply', { message: msg, thread: sanitizeThreadForAdmin(thread) });
  }
  return msg;
}

async function handleIncomingTelegramUpdate(update: {
  update_id?: number;
  message?: {
    message_id?: number;
    chat?: { id?: number | string };
    from?: { first_name?: string; username?: string };
    text?: string;
    reply_to_message?: { message_id?: number; text?: string };
  };
}): Promise<void> {
  if (typeof update.update_id === 'number' && update.update_id >= telegramLastUpdateId) {
    telegramLastUpdateId = update.update_id + 1;
  }

  const message = update.message;
  if (!message || !message.chat?.id) return;
  const configuredChatId = getTelegramChatId();
  if (!configuredChatId || String(message.chat.id) !== configuredChatId) {
    // Strictly ignore messages from unauthorized Telegram chats
    return;
  }

  const rawText = clampText(message.text || '', 2000);
  if (!rawText) return;

  const senderLabel = message.from?.first_name
    ? `${message.from.first_name} (Support)`
    : 'Support Team';

  // Command: /help
  if (rawText === '/start' || rawText === '/help') {
    await sendTelegramNotification(
      [
        `<b>Live Support Bot Ready</b>`,
        `• Swipe-reply to any visitor notification to answer them live on the website.`,
        `• Or type <code>/reply CODE your message</code>`,
        `• Type <code>/list</code> to see recent visitors.`,
      ].join('\n')
    );
    return;
  }

  // Command: /list
  if (rawText === '/list') {
    const recent = getSortedAdminThreads().slice(0, 8);
    if (recent.length === 0) {
      await sendTelegramNotification('No active support conversations yet.');
      return;
    }
    const lines = recent.map(
      (t) =>
        `<code>#${escapeHtml(t.shortCode)}</code> ${t.flag} <b>${escapeHtml(t.visitorName)}</b> (${escapeHtml(t.country)})${t.unreadForAdmin > 0 ? ` · <b>${t.unreadForAdmin} unread</b>` : ''}`
    );
    await sendTelegramNotification(`<b>Recent Live Support Visitors</b>\n${lines.join('\n')}`);
    return;
  }

  // Command: /reply CODE message
  const replyCmd = rawText.match(/^\/reply\s+#?([A-Za-z0-9]{4,8})\s+([\s\S]+)$/);
  if (replyCmd) {
    const code = replyCmd[1].toUpperCase();
    const replyBody = replyCmd[2].trim();
    const threadId = threadIdByShortCode.get(code);
    const thread = threadId ? supportThreads.get(threadId) : undefined;
    if (!thread) {
      await sendTelegramNotification(`Could not find visitor ticket <code>#${escapeHtml(code)}</code>.`);
      return;
    }
    deliverAdminReply(thread, replyBody, 'telegram', senderLabel);
    await sendTelegramNotification(`Sent to <b>${escapeHtml(thread.visitorName)}</b> (<code>#${escapeHtml(thread.shortCode)}</code>).`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  // Swipe-reply directly to a visitor alert/message
  const repliedToId = message.reply_to_message?.message_id;
  if (repliedToId) {
    let threadId = threadIdByTelegramMsgId.get(repliedToId);
    if (!threadId && typeof message.reply_to_message?.text === 'string') {
      const codeMatch = message.reply_to_message.text.match(/#([A-F0-9]{4,8})/i);
      if (codeMatch) {
        threadId = threadIdByShortCode.get(codeMatch[1].toUpperCase());
      }
    }
    const thread = threadId ? supportThreads.get(threadId) : undefined;
    if (thread) {
      deliverAdminReply(thread, rawText, 'telegram', senderLabel);
      await sendTelegramNotification(
        `Delivered to <b>${escapeHtml(thread.visitorName)}</b> (${escapeHtml(thread.country)}) · <code>#${escapeHtml(thread.shortCode)}</code>`,
        { replyToMessageId: message.message_id }
      );
      return;
    }
  }

  await sendTelegramNotification(
    `To reply to a visitor, swipe-reply to their alert message or send <code>/reply CODE message</code>.`
  );
}

async function telegramPollingLoop(): Promise<void> {
  if (telegramPollingActive) return;
  telegramPollingActive = true;
  while (telegramPollingActive && telegramState.mode === 'polling') {
    try {
      const updates = (await telegramApiCall(
        'getUpdates',
        { offset: telegramLastUpdateId, timeout: 25, allowed_updates: ['message'] },
        35000
      )) as Array<{
        update_id?: number;
        message?: {
          message_id?: number;
          chat?: { id?: number | string };
          from?: { first_name?: string; username?: string };
          text?: string;
          reply_to_message?: { message_id?: number; text?: string };
        };
      }>;
      if (Array.isArray(updates)) {
        for (const u of updates) {
          await handleIncomingTelegramUpdate(u);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Telegram polling error';
      if (msg.includes('409') || msg.toLowerCase().includes('webhook')) {
        telegramState.mode = 'webhook';
        telegramState.lastError = '';
        broadcastToAdmins('telegram:status', telegramState);
        break;
      }
      telegramState.lastError = msg;
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
  telegramPollingActive = false;
}

async function initializeTelegramBot(): Promise<void> {
  const token = getTelegramToken();
  const chatId = getTelegramChatId();
  telegramState.hasBotToken = Boolean(token);
  telegramState.hasChatId = Boolean(chatId);
  telegramState.configured = Boolean(token && chatId);
  telegramState.ntfyConfigured = Boolean(getNtfyTopic());

  if (!token) {
    telegramState.mode = 'disabled';
    telegramState.botUsername = '';
    telegramState.lastError = '';
    broadcastToAdmins('telegram:status', telegramState);
    return;
  }

  try {
    const me = (await telegramApiCall('getMe', undefined, 7000)) as { username?: string };
    telegramState.botUsername = me?.username || '';
    const webhookInfo = (await telegramApiCall('getWebhookInfo', undefined, 7000)) as { url?: string };
    if (webhookInfo?.url && webhookInfo.url.trim().length > 0) {
      telegramState.mode = 'webhook';
      telegramState.lastError = '';
    } else if (chatId) {
      telegramState.mode = 'polling';
      telegramState.lastError = '';
      void telegramPollingLoop();
    } else {
      telegramState.mode = 'disabled';
      telegramState.lastError = 'TELEGRAM_CHAT_ID is not set yet.';
    }
  } catch (err) {
    telegramState.mode = 'error';
    telegramState.lastError = err instanceof Error ? err.message : 'Unable to reach Telegram Bot API';
  }
  broadcastToAdmins('telegram:status', telegramState);
}

// --- Firebase ID Token Verification (No IAM required) ---
async function verifyAdminBearerToken(req: Request): Promise<{ ok: boolean; email?: string; uid?: string; error?: string }> {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return { ok: false, error: 'Missing Authorization header' };
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) {
    return { ok: false, error: 'Invalid ID token' };
  }
  if (!FIREBASE_API_KEY) {
    return { ok: false, error: 'Firebase Web API key unavailable on server' };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) {
      return { ok: false, error: 'Authentication verification failed' };
    }
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.email) {
      return { ok: false, error: 'Invalid user token' };
    }
    if (!user.emailVerified) {
      return { ok: false, error: 'Admin email must be verified' };
    }
    if (user.email.trim().toLowerCase() !== ADMIN_EMAIL) {
      return { ok: false, error: 'Admin access required' };
    }
    return { ok: true, email: user.email, uid: user.localId };
  } catch {
    return { ok: false, error: 'Token lookup failed' };
  }
}

async function requireAdmin(req: Request, res: Response): Promise<{ email: string; uid: string } | null> {
  const check = await verifyAdminBearerToken(req);
  if (!check.ok || !check.email || !check.uid) {
    res.status(403).json({ ok: false, error: check.error || 'Forbidden' });
    return null;
  }
  return { email: check.email, uid: check.uid };
}

function verifyVisitorThreadAccess(threadId: string, token: string): SupportThread | null {
  if (!threadId || !token) return null;
  const thread = supportThreads.get(threadId);
  if (!thread) return null;
  if (!tokensMatch(token, thread.visitorTokenHash)) return null;
  return thread;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '256kb' }));

  // Clean up expired stream tickets and rate-limit buckets periodically
  setInterval(() => {
    const now = Date.now();
    for (const [ticket, exp] of adminStreamTickets.entries()) {
      if (exp <= now) adminStreamTickets.delete(ticket);
    }
    for (const [key, bucket] of rateBuckets.entries()) {
      if (bucket.resetAt <= now) rateBuckets.delete(key);
    }
  }, 60_000).unref();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'webthreeledgerbackup-platform' });
  });

  app.get('/api/prices', async (_req, res) => {
    const now = Date.now();
    if (priceCache && priceCache.expiresAt > now) {
      res.json({
        ok: true,
        source: priceCache.source,
        updatedAt: priceCache.updatedAt,
        prices: priceCache.prices,
      });
      return;
    }

    try {
      const live = await fetchLiveMarketQuotes();
      const updatedAt = new Date().toISOString();
      priceCache = {
        expiresAt: now + 8_000,
        source: live.source,
        updatedAt,
        prices: live.prices,
      };
      res.json({
        ok: true,
        source: live.source,
        updatedAt,
        prices: live.prices,
      });
    } catch (err) {
      if (priceCache) {
        res.json({
          ok: true,
          source: priceCache.source,
          updatedAt: priceCache.updatedAt,
          prices: priceCache.prices,
        });
        return;
      }
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to fetch live market prices',
      });
    }
  });

  // --- Visitor Support Endpoints (Works without creating an account) ---
  app.post('/api/support/session', async (req, res) => {
    const ipKey = `session:${extractClientIp(req)}`;
    if (!allowRateLimit(ipKey, 30, 60_000)) {
      res.status(429).json({ ok: false, error: 'Too many requests. Please wait a moment.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const requestedThreadId = clampText(body.threadId, 80);
    const requestedToken = clampText(body.visitorToken, 128);
    const localeHint = clampText(body.locale, 32);
    const timezoneHint = clampText(body.timezone, 64);
    const page = clampText(body.page, 80) || 'Landing Page';
    const userName = clampText(body.visitorName, 80);
    const userEmail = clampText(body.visitorEmail, 160);
    const userId = clampText(body.userId, 128);
    const visitorOpened = body.visitorOpened === true;

    const existingThread = requestedThreadId && requestedToken
      ? verifyVisitorThreadAccess(requestedThreadId, requestedToken)
      : null;

    if (existingThread) {
      const nowIso = new Date().toISOString();
      let changed = false;
      if (page && page !== existingThread.page) {
        existingThread.page = page;
        changed = true;
      }
      if (userName && existingThread.isGuest) {
        existingThread.visitorName = userName;
        changed = true;
      }
      if (userEmail && !existingThread.visitorEmail) {
        existingThread.visitorEmail = userEmail;
        changed = true;
      }
      if (userId && !existingThread.userId) {
        existingThread.userId = userId;
        existingThread.isGuest = false;
        changed = true;
      }
      if (existingThread.unreadForVisitor > 0 && visitorOpened) {
        existingThread.unreadForVisitor = 0;
        changed = true;
      }
      if (changed) {
        existingThread.updatedAt = nowIso;
        broadcastToAdmins('thread:upsert', { thread: sanitizeThreadForAdmin(existingThread) });
      }
      res.json({
        ok: true,
        threadId: existingThread.id,
        visitorToken: requestedToken,
        thread: sanitizeThreadForVisitor(existingThread),
      });
      return;
    }

    // Create a brand new visitor thread
    const geo = await resolveVisitorGeo(req, localeHint, timezoneHint);
    const nowIso = new Date().toISOString();
    const shortCode = generateShortCode();
    const threadId = `sup-${crypto.randomBytes(8).toString('hex')}`;
    const visitorToken = crypto.randomBytes(32).toString('hex');
    const isGuest = !userId && !userEmail;
    const defaultName = userName || (isGuest ? `Guest #${shortCode}` : userEmail.split('@')[0] || `User #${shortCode}`);

    const thread: SupportThread = {
      id: threadId,
      shortCode,
      visitorTokenHash: hashToken(visitorToken),
      visitorName: defaultName,
      visitorEmail: userEmail,
      userId,
      isGuest,
      country: geo.country,
      countryCode: geo.countryCode,
      city: geo.city,
      flag: geo.flag,
      page,
      status: 'open',
      createdAt: nowIso,
      updatedAt: nowIso,
      lastMessageAt: nowIso,
      lastMessagePreview: `Opened Live Support on ${page}`,
      unreadForAdmin: 1,
      unreadForVisitor: 0,
      visitorAlertSent: true,
      lastTelegramMessageId: null,
      messages: [
        {
          id: `sys-${crypto.randomBytes(4).toString('hex')}`,
          threadId,
          sender: 'system',
          channel: 'web',
          senderName: 'Support Team',
          text: 'Welcome to Live Support! Ask any question below—our team has been notified and will reply right here.',
          createdAt: nowIso,
        },
      ],
    };

    supportThreads.set(threadId, thread);
    threadIdByShortCode.set(shortCode, threadId);

    const adminPayload = sanitizeThreadForAdmin(thread);
    broadcastToAdmins('thread:upsert', { thread: adminPayload });
    broadcastToAdmins('visitor:alert', {
      type: 'visitor_open',
      thread: adminPayload,
      summary: `${thread.flag} ${thread.visitorName} from ${thread.city ? `${thread.city}, ` : ''}${thread.country} opened Live Support`,
    });

    // Dispatch instant Telegram phone notification in background
    void notifyAdminOfVisitorOpen(thread);

    res.json({
      ok: true,
      threadId,
      visitorToken,
      thread: sanitizeThreadForVisitor(thread),
    });
  });

  app.get('/api/support/thread', (req, res) => {
    const threadId = clampText(req.query.threadId, 80);
    const token = clampText(req.query.token, 128);
    const thread = verifyVisitorThreadAccess(threadId, token);
    if (!thread) {
      res.status(404).json({ ok: false, error: 'Support session not found' });
      return;
    }
    res.json({ ok: true, thread: sanitizeThreadForVisitor(thread) });
  });

  app.post('/api/support/message', async (req, res) => {
    const ipKey = `msg:${extractClientIp(req)}`;
    if (!allowRateLimit(ipKey, 40, 60_000)) {
      res.status(429).json({ ok: false, error: 'Sending too fast. Please wait a moment.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const threadId = clampText(body.threadId, 80);
    const token = clampText(body.visitorToken, 128);
    const text = clampText(body.text, 2000);
    const visitorName = clampText(body.visitorName, 80);
    const visitorEmail = clampText(body.visitorEmail, 160);
    const page = clampText(body.page, 80);

    const thread = verifyVisitorThreadAccess(threadId, token);
    if (!thread) {
      res.status(401).json({ ok: false, error: 'Invalid support session' });
      return;
    }
    if (!text) {
      res.status(400).json({ ok: false, error: 'Message cannot be empty' });
      return;
    }

    const nowIso = new Date().toISOString();
    if (visitorName) thread.visitorName = visitorName;
    if (visitorEmail) thread.visitorEmail = visitorEmail;
    if (page) thread.page = page;

    const msg: SupportMessage = {
      id: `msg-${crypto.randomBytes(6).toString('hex')}`,
      threadId: thread.id,
      sender: 'visitor',
      channel: 'web',
      senderName: thread.visitorName,
      text,
      createdAt: nowIso,
    };

    thread.messages.push(msg);
    if (thread.messages.length > 250) {
      thread.messages = thread.messages.slice(-250);
    }
    thread.updatedAt = nowIso;
    thread.lastMessageAt = nowIso;
    thread.lastMessagePreview = text.slice(0, 140);
    thread.unreadForAdmin += 1;
    thread.unreadForVisitor = 0;
    thread.status = 'open';

    const adminPayload = sanitizeThreadForAdmin(thread);
    broadcastToVisitor(thread.id, 'message:new', { message: msg, thread: sanitizeThreadForVisitor(thread) });
    broadcastToAdmins('message:new', { message: msg, thread: adminPayload });
    broadcastToAdmins('visitor:alert', {
      type: 'visitor_message',
      thread: adminPayload,
      message: msg,
      summary: `${thread.flag} ${thread.visitorName} (${thread.country}): ${text.slice(0, 90)}`,
    });

    void notifyAdminOfVisitorMessage(thread, msg);

    res.json({ ok: true, message: msg, thread: sanitizeThreadForVisitor(thread) });
  });

  app.post('/api/support/visitor/read', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const thread = verifyVisitorThreadAccess(clampText(body.threadId, 80), clampText(body.visitorToken, 128));
    if (!thread) {
      res.status(401).json({ ok: false, error: 'Invalid session' });
      return;
    }
    if (thread.unreadForVisitor > 0) {
      thread.unreadForVisitor = 0;
      broadcastToAdmins('thread:upsert', { thread: sanitizeThreadForAdmin(thread) });
    }
    res.json({ ok: true });
  });

  app.get('/api/support/stream/visitor', (req, res) => {
    const threadId = clampText(req.query.threadId, 80);
    const token = clampText(req.query.token, 128);
    const thread = verifyVisitorThreadAccess(threadId, token);
    if (!thread) {
      res.status(401).json({ ok: false, error: 'Unauthorized stream' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let set = visitorStreams.get(threadId);
    if (!set) {
      set = new Set();
      visitorStreams.set(threadId, set);
    }
    set.add(res);

    writeSseEvent(res, 'init', { thread: sanitizeThreadForVisitor(thread) });
    broadcastToAdmins('thread:upsert', { thread: sanitizeThreadForAdmin(thread) });

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // closed
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      const current = visitorStreams.get(threadId);
      if (current) {
        current.delete(res);
        if (current.size === 0) visitorStreams.delete(threadId);
      }
      if (supportThreads.has(threadId)) {
        broadcastToAdmins('thread:upsert', { thread: sanitizeThreadForAdmin(supportThreads.get(threadId)!) });
      }
    });
  });

  // --- Admin Support Endpoints (Firebase Verified Admin Only) ---
  app.post('/api/support/admin/stream-ticket', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const ticket = crypto.randomBytes(24).toString('hex');
    adminStreamTickets.set(ticket, Date.now() + 60_000);
    res.json({ ok: true, ticket });
  });

  app.get('/api/support/stream/admin', (req, res) => {
    const ticket = clampText(req.query.ticket, 128);
    const expiresAt = adminStreamTickets.get(ticket);
    if (!expiresAt || expiresAt <= Date.now()) {
      res.status(401).json({ ok: false, error: 'Invalid or expired stream ticket' });
      return;
    }
    adminStreamTickets.delete(ticket);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    adminStreams.add(res);
    writeSseEvent(res, 'init', {
      threads: getSortedAdminThreads(),
      telegram: telegramState,
    });

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // closed
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      adminStreams.delete(res);
    });
  });

  app.get('/api/support/admin/threads', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    telegramState.ntfyConfigured = Boolean(getNtfyTopic());
    res.json({
      ok: true,
      threads: getSortedAdminThreads(),
      telegram: telegramState,
    });
  });

  app.post('/api/support/admin/reply', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const threadId = clampText(body.threadId, 80);
    const text = clampText(body.text, 2000);
    const thread = supportThreads.get(threadId);
    if (!thread) {
      res.status(404).json({ ok: false, error: 'Conversation not found' });
      return;
    }
    if (!text) {
      res.status(400).json({ ok: false, error: 'Reply cannot be empty' });
      return;
    }

    const msg = deliverAdminReply(thread, text, 'web', 'Support Team');

    // Also mirror the website reply to Telegram so admin's phone stays in sync
    if (telegramState.configured) {
      void sendTelegramNotification(
        `<b>Replied via Website</b> → ${escapeHtml(thread.visitorName)} (<code>#${escapeHtml(thread.shortCode)}</code>)\n${escapeHtml(msg.text)}`,
        { threadId: thread.id, replyToMessageId: thread.lastTelegramMessageId }
      );
    }

    res.json({ ok: true, message: msg, thread: sanitizeThreadForAdmin(thread) });
  });

  app.post('/api/support/admin/read', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const thread = supportThreads.get(clampText(body.threadId, 80));
    if (!thread) {
      res.status(404).json({ ok: false, error: 'Conversation not found' });
      return;
    }
    thread.unreadForAdmin = 0;
    broadcastToAdmins('thread:upsert', { thread: sanitizeThreadForAdmin(thread) });
    res.json({ ok: true, thread: sanitizeThreadForAdmin(thread) });
  });

  app.post('/api/support/admin/status', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const thread = supportThreads.get(clampText(body.threadId, 80));
    const status = body.status === 'resolved' ? 'resolved' : 'open';
    if (!thread) {
      res.status(404).json({ ok: false, error: 'Conversation not found' });
      return;
    }
    thread.status = status;
    thread.updatedAt = new Date().toISOString();
    broadcastToVisitor(thread.id, 'thread:upsert', { thread: sanitizeThreadForVisitor(thread) });
    broadcastToAdmins('thread:upsert', { thread: sanitizeThreadForAdmin(thread) });
    res.json({ ok: true, thread: sanitizeThreadForAdmin(thread) });
  });

  app.post('/api/support/admin/delete', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const threadId = clampText(body.threadId, 80);
    const thread = supportThreads.get(threadId);
    if (!thread) {
      res.status(404).json({ ok: false, error: 'Conversation not found' });
      return;
    }
    supportThreads.delete(threadId);
    threadIdByShortCode.delete(thread.shortCode);
    broadcastToAdmins('thread:deleted', { threadId });
    res.json({ ok: true });
  });

  app.post('/api/support/admin/hydrate', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const body = (req.body || {}) as { threads?: Array<Partial<PublicSupportThread>> };
    const incoming = Array.isArray(body.threads) ? body.threads.slice(0, 100) : [];
    let restored = 0;

    for (const raw of incoming) {
      const id = clampText(raw.id, 80);
      if (!id || supportThreads.has(id)) continue;
      const shortCode = clampText(raw.shortCode, 8).toUpperCase() || generateShortCode();
      const createdAt = clampText(raw.createdAt, 40) || new Date().toISOString();
      const messages: SupportMessage[] = Array.isArray(raw.messages)
        ? raw.messages.slice(-100).map((m) => ({
            id: clampText(m.id, 80) || `msg-${crypto.randomBytes(4).toString('hex')}`,
            threadId: id,
            sender: m.sender === 'admin' || m.sender === 'system' ? m.sender : 'visitor',
            channel: m.channel === 'telegram' ? 'telegram' : 'web',
            senderName: clampText(m.senderName, 80) || 'Visitor',
            text: clampText(m.text, 2000),
            createdAt: clampText(m.createdAt, 40) || createdAt,
          }))
        : [];
      const thread: SupportThread = {
        id,
        shortCode,
        // Restored read-only history gets a random unmatchable hash so nobody can hijack it
        visitorTokenHash: hashToken(crypto.randomBytes(32).toString('hex')),
        visitorName: clampText(raw.visitorName, 80) || `Guest #${shortCode}`,
        visitorEmail: clampText(raw.visitorEmail, 160),
        userId: clampText(raw.userId, 128),
        isGuest: raw.isGuest !== false,
        country: clampText(raw.country, 64) || 'Unknown Location',
        countryCode: clampText(raw.countryCode, 8),
        city: clampText(raw.city, 64),
        flag: clampText(raw.flag, 12) || '🌍',
        page: clampText(raw.page, 80) || 'Website',
        status: raw.status === 'resolved' ? 'resolved' : 'open',
        createdAt,
        updatedAt: clampText(raw.updatedAt, 40) || createdAt,
        lastMessageAt: clampText(raw.lastMessageAt, 40) || createdAt,
        lastMessagePreview: clampText(raw.lastMessagePreview, 140),
        unreadForAdmin: 0,
        unreadForVisitor: 0,
        visitorAlertSent: true,
        lastTelegramMessageId: null,
        messages,
      };
      supportThreads.set(id, thread);
      threadIdByShortCode.set(shortCode, id);
      restored += 1;
    }

    if (restored > 0) {
      broadcastToAdmins('init', { threads: getSortedAdminThreads(), telegram: telegramState });
    }
    res.json({ ok: true, restored });
  });

  app.post('/api/support/admin/telegram/test', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    await initializeTelegramBot();
    if (!telegramState.configured) {
      res.status(400).json({
        ok: false,
        error: 'Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Settings → Secrets first.',
        telegram: telegramState,
      });
      return;
    }
    const msgId = await sendTelegramNotification(
      `<b>Test Alert Connected</b>\nYour phone is linked to Live Support! Visitor alerts and two-way replies are active.`
    );
    if (!msgId) {
      res.status(502).json({
        ok: false,
        error: telegramState.lastError || 'Telegram failed to deliver the test alert.',
        telegram: telegramState,
      });
      return;
    }
    res.json({ ok: true, messageId: msgId, telegram: telegramState });
  });

  app.post('/api/support/admin/ntfy/test', async (req, res) => {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    telegramState.ntfyConfigured = Boolean(getNtfyTopic());
    if (!telegramState.ntfyConfigured) {
      res.status(400).json({
        ok: false,
        error: 'Add NTFY_TOPIC in Settings → Secrets first (use a unique private topic name, 3–64 letters/numbers/-/_).',
        telegram: telegramState,
      });
      return;
    }
    const result = await sendNtfyUrgentAlert({
      title: 'URGENT TEST: Live Support Alarm Connected',
      message: 'Your phone will wake up with an urgent alarm whenever a visitor opens Live Support or sends a message—even when the website is completely closed.',
      tags: 'rotating_light,white_check_mark',
    });
    if (!result.ok) {
      res.status(502).json({
        ok: false,
        error: result.error || 'Failed to send test ntfy alarm.',
        telegram: telegramState,
      });
      return;
    }
    res.json({ ok: true, telegram: telegramState });
  });

  // Best-effort Telegram relay for Firestore-backed Live Support threads (works across dev & shared hosting)
  app.post('/api/support/telegram/notify', async (req, res) => {
    const ipKey = `tg-relay:${extractClientIp(req)}`;
    if (!allowRateLimit(ipKey, 40, 60_000)) {
      res.status(429).json({ ok: false, error: 'Rate limit exceeded' });
      return;
    }

    const body = (req.body || {}) as {
      event?: string;
      thread?: Partial<PublicSupportThread>;
      message?: Partial<SupportMessage>;
    };
    const rawThread = body.thread;
    const id = clampText(rawThread?.id, 80);
    if (!id || !/^sup-[a-f0-9]{16,40}$/.test(id)) {
      res.status(400).json({ ok: false, error: 'Invalid thread identifier' });
      return;
    }

    const nowIso = new Date().toISOString();
    const shortCode = clampText(rawThread?.shortCode, 12).toUpperCase() || generateShortCode();
    let thread = supportThreads.get(id);
    if (!thread) {
      thread = {
        id,
        shortCode,
        visitorTokenHash: hashToken(crypto.randomBytes(32).toString('hex')),
        visitorName: clampText(rawThread?.visitorName, 80) || `Guest #${shortCode}`,
        visitorEmail: clampText(rawThread?.visitorEmail, 160),
        userId: clampText(rawThread?.userId, 128),
        isGuest: rawThread?.isGuest !== false,
        country: clampText(rawThread?.country, 64) || 'Unknown Location',
        countryCode: clampText(rawThread?.countryCode, 8),
        city: clampText(rawThread?.city, 64),
        flag: clampText(rawThread?.flag, 16) || '🌍',
        page: clampText(rawThread?.page, 80) || 'Website',
        status: rawThread?.status === 'resolved' ? 'resolved' : 'open',
        createdAt: clampText(rawThread?.createdAt, 48) || nowIso,
        updatedAt: nowIso,
        lastMessageAt: nowIso,
        lastMessagePreview: clampText(rawThread?.lastMessagePreview, 140),
        unreadForAdmin: 1,
        unreadForVisitor: 0,
        visitorAlertSent: false,
        lastTelegramMessageId: null,
        messages: [],
      };
      supportThreads.set(id, thread);
      threadIdByShortCode.set(shortCode, id);
    } else {
      if (rawThread?.visitorName) thread.visitorName = clampText(rawThread.visitorName, 80);
      if (rawThread?.visitorEmail) thread.visitorEmail = clampText(rawThread.visitorEmail, 160);
      if (rawThread?.page) thread.page = clampText(rawThread.page, 80);
      if (rawThread?.country) thread.country = clampText(rawThread.country, 64);
      if (rawThread?.city) thread.city = clampText(rawThread.city, 64);
      if (rawThread?.flag) thread.flag = clampText(rawThread.flag, 16);
    }

    if (body.event === 'open' && !thread.visitorAlertSent) {
      thread.visitorAlertSent = true;
      void notifyAdminOfVisitorOpen(thread);
    } else if (body.event === 'message' && body.message?.text) {
      const msg: SupportMessage = {
        id: clampText(body.message.id, 80) || `msg-${crypto.randomBytes(6).toString('hex')}`,
        threadId: thread.id,
        sender: 'visitor',
        channel: 'web',
        senderName: thread.visitorName,
        text: clampText(body.message.text, 2000),
        createdAt: clampText(body.message.createdAt, 48) || nowIso,
      };
      void notifyAdminOfVisitorMessage(thread, msg);
    }

    res.json({
      ok: true,
      telegramConfigured: telegramState.configured,
      ntfyConfigured: Boolean(getNtfyTopic()),
    });
  });

  app.post('/api/support/telegram/webhook', async (req, res) => {
    const secret = getTelegramWebhookSecret();
    if (secret) {
      const provided = clampText(req.headers['x-telegram-bot-api-secret-token'], 256);
      if (provided !== secret) {
        res.status(403).json({ ok: false });
        return;
      }
    }
    try {
      await handleIncomingTelegramUpdate((req.body || {}) as Parameters<typeof handleIncomingTelegramUpdate>[0]);
      res.json({ ok: true });
    } catch {
      res.status(200).json({ ok: true });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    const DEFAULT_OG_ORIGIN = 'https://ais-pre-5m4k3yj4i3yxepapfqa6vg-301789258358.europe-west2.run.app';
    let cachedIndexHtml: string | null = null;

    const resolvePublicOrigin = (req: Request): string => {
      const configured = (process.env.APP_URL || '').trim();
      if (configured) {
        try {
          const u = new URL(configured);
          if (u.protocol === 'https:' || u.protocol === 'http:') return u.origin;
        } catch {
          // fall through to request origin
        }
      }
      const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
      if (/^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost)) {
        const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim().toLowerCase();
        const proto = rawProto === 'http' ? 'http' : 'https';
        return `${proto}://${rawHost}`;
      }
      return DEFAULT_OG_ORIGIN;
    };

    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      try {
        if (!cachedIndexHtml) {
          cachedIndexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
        }
        const origin = resolvePublicOrigin(req);
        const html = origin !== DEFAULT_OG_ORIGIN
          ? cachedIndexHtml.split(DEFAULT_OG_ORIGIN).join(origin)
          : cachedIndexHtml;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
      } catch {
        res.sendFile(path.join(distDir, 'index.html'));
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Webthreeledgerbackup server listening on http://${HOST}:${PORT}`);
    void initializeTelegramBot();
  });
}

void startServer();
