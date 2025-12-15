/**
 * Polygon.io Data Fetching Layer
 * 
 * Fetches OHLCV data for US equities with support for:
 * - Daily, 4-hour, and 1-hour timeframes
 * - In-memory caching to reduce API calls
 * - Rate limiting awareness
 */

interface Bar {
  o: number;  // Open
  h: number;  // High
  l: number;  // Low
  c: number;  // Close
  v: number;  // Volume
  vw: number; // Volume weighted average price
  t: number;  // Timestamp (Unix ms)
  n: number;  // Number of transactions
}

interface AggregatesResponse {
  ticker: string;
  queryCount: number;
  resultsCount: number;
  adjusted: boolean;
  results: Bar[];
  status: string;
  request_id: string;
  count: number;
}

export interface OHLCVBar {
  timestamp: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap: number;
}

export interface OHLCVData {
  ticker: string;
  timeframe: 'daily' | '4h' | '1h';
  bars: OHLCVBar[];
  fetchedAt: Date;
}

// Cache configuration
interface CacheEntry {
  data: OHLCVData;
  expiresAt: Date;
}

const cache = new Map<string, CacheEntry>();

// Cache TTL by timeframe (in milliseconds)
const CACHE_TTL: Record<string, number> = {
  'daily': 60 * 60 * 1000,     // 1 hour for daily data
  '4h': 30 * 60 * 1000,        // 30 minutes for 4H data
  '1h': 15 * 60 * 1000,        // 15 minutes for 1H data
};

// Polygon API configuration
const API_BASE_URL = 'https://api.polygon.io';

function getApiKey(): string {
  const apiKey = process.env.POLYGON_API_KEY;
  if (!apiKey) {
    throw new Error('POLYGON_API_KEY environment variable is not set');
  }
  return apiKey;
}

function getCacheKey(ticker: string, timeframe: string): string {
  return `${ticker}:${timeframe}`;
}

function isCacheValid(entry: CacheEntry): boolean {
  return new Date() < entry.expiresAt;
}

/**
 * Convert timeframe to Polygon API parameters
 */
function getTimeframeParams(timeframe: 'daily' | '4h' | '1h'): { multiplier: number; timespan: string; barsNeeded: number } {
  switch (timeframe) {
    case 'daily':
      return { multiplier: 1, timespan: 'day', barsNeeded: 250 }; // ~1 year of daily data
    case '4h':
      return { multiplier: 4, timespan: 'hour', barsNeeded: 200 }; // ~6 weeks of 4H data
    case '1h':
      return { multiplier: 1, timespan: 'hour', barsNeeded: 200 }; // ~1-2 weeks of 1H data
  }
}

/**
 * Calculate date range for data fetching
 */
function getDateRange(barsNeeded: number, timeframe: 'daily' | '4h' | '1h'): { from: string; to: string } {
  const to = new Date();
  const from = new Date();
  
  // Calculate days back based on timeframe and bars needed
  switch (timeframe) {
    case 'daily':
      from.setDate(from.getDate() - Math.ceil(barsNeeded * 1.5)); // Account for weekends/holidays
      break;
    case '4h':
      from.setDate(from.getDate() - Math.ceil(barsNeeded * 4 / 6.5 / 5 * 7)); // Trading hours per day
      break;
    case '1h':
      from.setDate(from.getDate() - Math.ceil(barsNeeded / 6.5 / 5 * 7)); // Trading hours per day
      break;
  }
  
  return {
    from: from.toISOString().split('T')[0],
    to: to.toISOString().split('T')[0],
  };
}

/**
 * Fetch OHLCV data from Polygon.io
 */
export async function fetchOHLCV(
  ticker: string,
  timeframe: 'daily' | '4h' | '1h'
): Promise<OHLCVData> {
  const cacheKey = getCacheKey(ticker, timeframe);
  
  // Check cache first
  const cachedEntry = cache.get(cacheKey);
  if (cachedEntry && isCacheValid(cachedEntry)) {
    console.log(`[Polygon] Cache hit for ${ticker} ${timeframe}`);
    return cachedEntry.data;
  }
  
  console.log(`[Polygon] Fetching ${ticker} ${timeframe} from API`);
  
  const apiKey = getApiKey();
  const { multiplier, timespan, barsNeeded } = getTimeframeParams(timeframe);
  const { from, to } = getDateRange(barsNeeded, timeframe);
  
  const url = `${API_BASE_URL}/v2/aggs/ticker/${ticker}/range/${multiplier}/${timespan}/${from}/${to}?adjusted=true&sort=asc&limit=5000&apiKey=${apiKey}`;
  
  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Polygon API error (${response.status}): ${errorText}`);
    }
    
    const data: AggregatesResponse = await response.json();
    
    if (data.status !== 'OK' && data.status !== 'DELAYED') {
      throw new Error(`Polygon API returned status: ${data.status}`);
    }
    
    if (!data.results || data.results.length === 0) {
      throw new Error(`No data returned for ${ticker}`);
    }
    
    // Transform to our format
    const bars: OHLCVBar[] = data.results.map(bar => ({
      timestamp: new Date(bar.t),
      open: bar.o,
      high: bar.h,
      low: bar.l,
      close: bar.c,
      volume: bar.v,
      vwap: bar.vw || ((bar.h + bar.l + bar.c) / 3), // Fallback if vwap not available
    }));
    
    const ohlcvData: OHLCVData = {
      ticker,
      timeframe,
      bars,
      fetchedAt: new Date(),
    };
    
    // Cache the result
    const ttl = CACHE_TTL[timeframe] || CACHE_TTL['daily'];
    cache.set(cacheKey, {
      data: ohlcvData,
      expiresAt: new Date(Date.now() + ttl),
    });
    
    console.log(`[Polygon] Fetched ${bars.length} bars for ${ticker} ${timeframe}`);
    
    return ohlcvData;
  } catch (error) {
    console.error(`[Polygon] Error fetching ${ticker} ${timeframe}:`, error);
    throw error;
  }
}

/**
 * Fetch OHLCV data for multiple tickers (with rate limiting)
 */
export async function fetchMultipleOHLCV(
  tickers: string[],
  timeframe: 'daily' | '4h' | '1h',
  concurrency: number = 5
): Promise<Map<string, OHLCVData>> {
  const results = new Map<string, OHLCVData>();
  
  // Process in batches to respect rate limits
  for (let i = 0; i < tickers.length; i += concurrency) {
    const batch = tickers.slice(i, i + concurrency);
    
    const batchResults = await Promise.allSettled(
      batch.map(ticker => fetchOHLCV(ticker, timeframe))
    );
    
    batchResults.forEach((result, index) => {
      const ticker = batch[index];
      if (result.status === 'fulfilled') {
        results.set(ticker, result.value);
      } else {
        console.error(`[Polygon] Failed to fetch ${ticker}:`, result.reason);
      }
    });
    
    // Small delay between batches to respect rate limits
    if (i + concurrency < tickers.length) {
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }
  
  return results;
}

/**
 * Clear cache for a specific ticker or all cached data
 */
export function clearCache(ticker?: string, timeframe?: string): void {
  if (ticker && timeframe) {
    cache.delete(getCacheKey(ticker, timeframe));
  } else if (ticker) {
    // Clear all timeframes for this ticker
    const keys = Array.from(cache.keys());
    for (const key of keys) {
      if (key.startsWith(`${ticker}:`)) {
        cache.delete(key);
      }
    }
  } else {
    cache.clear();
  }
}

/**
 * Get cache statistics
 */
export function getCacheStats(): { size: number; entries: string[] } {
  return {
    size: cache.size,
    entries: Array.from(cache.keys()),
  };
}
