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
  try {
    const cg = (await fetchJsonWithTimeout(
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,usd-coin,ripple,stellar,binancecoin&vs_currencies=usd&include_24hr_change=true'
    )) as Record<string, { usd?: number; usd_24h_change?: number }>;
    const map: Record<string, string> = {
      bitcoin: 'BTC',
      ethereum: 'ETH',
      solana: 'SOL',
      'usd-coin': 'USDC',
      ripple: 'XRP',
      stellar: 'XLM',
      binancecoin: 'BNB',
    };
    const prices: Record<string, CachedQuote> = {};
    for (const [id, sym] of Object.entries(map)) {
      const row = cg?.[id];
      if (row && typeof row.usd === 'number' && row.usd > 0) {
        prices[sym] = {
          symbol: sym,
          usd: row.usd,
          change24hPct: typeof row.usd_24h_change === 'number' ? row.usd_24h_change : null,
        };
      }
    }
    if (prices.BTC && prices.ETH && prices.SOL && prices.USDC && prices.XRP && prices.XLM) {
      return { source: 'coingecko', prices };
    }
  } catch {
    // Fall through to Kraken + Coinbase
  }

  const [krakenRes, coinbaseRes] = await Promise.allSettled([
    fetchJsonWithTimeout('https://api.kraken.com/0/public/Ticker?pair=XBTUSD,ETHUSD,SOLUSD,USDCUSD,XRPUSD,XLMUSD'),
    fetchJsonWithTimeout('https://api.coinbase.com/v2/exchange-rates?currency=USD'),
  ]);

  const prices: Record<string, CachedQuote> = {};
  const krakenPairs: Record<string, string> = {
    XXBTZUSD: 'BTC',
    XBTUSD: 'BTC',
    XETHZUSD: 'ETH',
    ETHUSD: 'ETH',
    SOLUSD: 'SOL',
    USDCUSD: 'USDC',
    XXRPZUSD: 'XRP',
    XRPUSD: 'XRP',
    XXLMZUSD: 'XLM',
    XLMUSD: 'XLM',
  };

  if (krakenRes.status === 'fulfilled') {
    const kData = krakenRes.value as { result?: Record<string, { c?: [string, string]; o?: string }> };
    for (const [pair, ticker] of Object.entries(kData?.result || {})) {
      const sym = krakenPairs[pair];
      if (!sym) continue;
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
    for (const sym of ['BTC', 'ETH', 'SOL', 'USDC', 'XRP', 'XLM', 'BNB']) {
      const inv = Number(rates[sym]);
      if (Number.isFinite(inv) && inv > 0 && !prices[sym]) {
        prices[sym] = { symbol: sym, usd: 1 / inv, change24hPct: null };
      }
    }
  }

  if (!prices.BTC || !prices.ETH || !prices.SOL || !prices.USDC || !prices.XRP || !prices.XLM) {
    throw new Error('Upstream crypto feeds unavailable');
  }

  return { source: 'kraken+coinbase', prices };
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
        expiresAt: now + 20_000,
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
