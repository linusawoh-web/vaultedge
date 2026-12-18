import type { CryptoAssetSymbol } from '../context/VaultContext';

export type TrackedPriceSymbol = CryptoAssetSymbol;

export interface LiveAssetQuote {
  symbol: TrackedPriceSymbol;
  usd: number;
  change24hPct: number | null;
}

export interface LivePriceFeedResult {
  quotes: Partial<Record<TrackedPriceSymbol, LiveAssetQuote>>;
  source: string;
  updatedAt: string;
}

const COINGECKO_IDS: Record<string, TrackedPriceSymbol> = {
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

const KRAKEN_PAIRS: Record<string, TrackedPriceSymbol> = {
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

const ALL_TRACKED_SYMBOLS: TrackedPriceSymbol[] = Object.values(COINGECKO_IDS);

function hasRequiredQuotes(map: Partial<Record<TrackedPriceSymbol, LiveAssetQuote>>): boolean {
  const required: TrackedPriceSymbol[] = ['BTC', 'ETH', 'SOL', 'USDC'];
  return required.every((sym) => {
    const q = map[sym];
    return Boolean(q && Number.isFinite(q.usd) && q.usd > 0);
  });
}

async function fetchWithTimeout(url: string, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromServerProxy(): Promise<LivePriceFeedResult | null> {
  try {
    const res = await fetchWithTimeout(`/api/prices?t=${Date.now()}`, 4500);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      source?: string;
      updatedAt?: string;
      prices?: Partial<Record<TrackedPriceSymbol, LiveAssetQuote>>;
    };
    if (!data?.ok || !data.prices || !hasRequiredQuotes(data.prices)) return null;
    return {
      quotes: data.prices,
      source: data.source || 'live-proxy',
      updatedAt: data.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

async function fetchFromCoinGecko(): Promise<LivePriceFeedResult | null> {
  try {
    const ids = Object.keys(COINGECKO_IDS).join(',');
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`;
    const res = await fetchWithTimeout(url, 6000);
    if (!res.ok) return null;
    const json = (await res.json()) as Record<string, { usd?: number; usd_24h_change?: number }>;
    const quotes: Partial<Record<TrackedPriceSymbol, LiveAssetQuote>> = {};
    for (const [id, sym] of Object.entries(COINGECKO_IDS)) {
      const entry = json[id];
      if (entry && typeof entry.usd === 'number' && entry.usd > 0) {
        quotes[sym] = {
          symbol: sym,
          usd: entry.usd,
          change24hPct: typeof entry.usd_24h_change === 'number' ? entry.usd_24h_change : null,
        };
      }
    }
    if (!hasRequiredQuotes(quotes)) return null;
    return {
      quotes,
      source: 'coingecko',
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

async function fetchFromKrakenAndCoinbase(): Promise<LivePriceFeedResult | null> {
  try {
    const [krakenRes, coinbaseRes] = await Promise.allSettled([
      fetchWithTimeout(
        'https://api.kraken.com/0/public/Ticker?pair=XBTUSD,ETHUSD,SOLUSD,USDCUSD,USDTUSD,XRPUSD,XLMUSD,ADAUSD,DOGEUSD,AVAXUSD,TRXUSD,DOTUSD,LINKUSD,LTCUSD,TONUSD,SHIBUSD,UNIUSD,POLUSD,ARBUSD,ALGOUSD,HBARUSD',
        6000
      ),
      fetchWithTimeout('https://api.coinbase.com/v2/exchange-rates?currency=USD', 6000),
    ]);

    const quotes: Partial<Record<TrackedPriceSymbol, LiveAssetQuote>> = {};

    if (krakenRes.status === 'fulfilled' && krakenRes.value.ok) {
      const data = (await krakenRes.value.json()) as {
        result?: Record<string, { c?: [string, string]; o?: string }>;
      };
      for (const [pair, ticker] of Object.entries(data.result || {})) {
        const sym = KRAKEN_PAIRS[pair];
        if (!sym) continue;
        const last = Number(ticker?.c?.[0]);
        const open = Number(ticker?.o);
        if (Number.isFinite(last) && last > 0) {
          const change24hPct = Number.isFinite(open) && open > 0 ? ((last - open) / open) * 100 : null;
          quotes[sym] = { symbol: sym, usd: last, change24hPct };
        }
      }
    }

    if (coinbaseRes.status === 'fulfilled' && coinbaseRes.value.ok) {
      const data = (await coinbaseRes.value.json()) as { data?: { rates?: Record<string, string> } };
      const rates = data?.data?.rates || {};
      for (const sym of ALL_TRACKED_SYMBOLS) {
        const rateKey = sym === 'POL' && !rates.POL ? 'MATIC' : sym;
        const inv = Number(rates[rateKey]);
        if (Number.isFinite(inv) && inv > 0 && !quotes[sym]) {
          quotes[sym] = { symbol: sym, usd: 1 / inv, change24hPct: null };
        }
      }
    }

    if (!hasRequiredQuotes(quotes)) return null;
    return {
      quotes,
      source: 'kraken+coinbase',
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function fetchLiveCryptoPrices(): Promise<LivePriceFeedResult | null> {
  const fromProxy = await fetchFromServerProxy();
  if (fromProxy) return fromProxy;

  const fromCg = await fetchFromCoinGecko();
  if (fromCg) return fromCg;

  return fetchFromKrakenAndCoinbase();
}

export function formatCoinUsdPrice(priceUsd: number): string {
  if (!Number.isFinite(priceUsd) || priceUsd <= 0) return 'Live...';
  const decimals = priceUsd < 0.005 ? 6 : priceUsd < 2 ? 4 : 2;
  return `$${priceUsd.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatCoinAmount(amount: number, symbol: string): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    return symbol === 'USDC' || symbol === 'USDT' ? '0.00' : '0.0000';
  }
  if (symbol === 'USDC' || symbol === 'USDT') return amount.toFixed(2);
  if (symbol === 'SHIB') return amount >= 1 ? amount.toLocaleString('en-US', { maximumFractionDigits: 0 }) : amount.toFixed(2);
  if (amount >= 100) return amount.toFixed(2);
  if (amount >= 1) return amount.toFixed(4);
  return amount.toFixed(6);
}

export function formatChange24h(pct: number | null | undefined): string {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return 'Live';
  const sign = pct >= 0 ? '+' : '';
  return `${sign}${pct.toFixed(2)}%`;
}
