import express from 'express';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = process.cwd();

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

  // 1. Primary: CoinGecko batch query for all 20 supported coins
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

  // 2. Fill any missing coins or refresh via Kraken + Coinbase concurrently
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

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

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Webthreeledgerbackup server listening on http://${HOST}:${PORT}`);
  });
}

void startServer();
