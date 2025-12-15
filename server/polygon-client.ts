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

// Rate limiter for Polygon API (5 requests per minute max for free tier)
// Uses a mutex-based queue to guarantee serialization even under concurrent calls
class RateLimiter {
  private lastRequestTime: number = 0;
  private readonly minDelayMs: number;
  private queue: Promise<void> = Promise.resolve();
  
  constructor(requestsPerMinute: number = 5) {
    // 60000ms / 5 req = 12000ms minimum + 1000ms buffer = 13000ms between requests
    this.minDelayMs = Math.ceil(60000 / requestsPerMinute) + 1000;
  }
  
  async waitForSlot(): Promise<void> {
    // Chain this request onto the queue to serialize all API calls
    const previousQueue = this.queue;
    let resolveSlot: () => void;
    
    // Create a new promise for this slot in the queue
    this.queue = new Promise(resolve => {
      resolveSlot = resolve;
    });
    
    // Wait for previous requests to complete
    await previousQueue;
    
    // Now we have exclusive access - check timing
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.minDelayMs) {
      const waitTime = this.minDelayMs - timeSinceLastRequest;
      console.log(`[Polygon] Rate limiting: waiting ${(waitTime/1000).toFixed(1)}s before next request`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
    
    // Release the slot after request completes (caller should await their fetch first)
    // We release immediately so next request can start waiting
    resolveSlot!();
  }
}

const rateLimiter = new RateLimiter(5);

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
    // Wait for rate limiter before making request
    await rateLimiter.waitForSlot();
    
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
 * Note: Rate limiting is handled by the mutex-based rate limiter in fetchOHLCV,
 * so requests are automatically serialized with proper delays.
 */
export async function fetchMultipleOHLCV(
  tickers: string[],
  timeframe: 'daily' | '4h' | '1h'
): Promise<Map<string, OHLCVData>> {
  const results = new Map<string, OHLCVData>();
  
  // Process sequentially - rate limiter handles timing automatically
  for (const ticker of tickers) {
    try {
      const data = await fetchOHLCV(ticker, timeframe);
      results.set(ticker, data);
    } catch (error) {
      console.error(`[Polygon] Failed to fetch ${ticker}:`, error);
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
