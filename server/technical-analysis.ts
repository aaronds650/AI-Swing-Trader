import { fetchOHLCV, OHLCVData } from './polygon-client';
import { computeTechnicalData } from './indicators';

export interface TechnicalData {
  ticker: string;
  currentPrice: number;
  
  // Layer 1: Market Regime Detection
  regime: {
    adx: number;
    adxTrend: 'strong' | 'moderate' | 'weak';
    atr: number;
    atrPercentile: number; // 0-100, where current ATR sits vs historical
    atrExpanding: boolean;
    classification: 'trending' | 'ranging' | 'transitional' | 'volatility_compression' | 'volatility_expansion';
  };
  
  // Layer 2: Structure & Trend
  ema20: number;
  ema50: number;
  ema100: number;
  ema200: number;
  emaAlignment: 'bullish' | 'bearish' | 'mixed';
  emaSlope: 'rising' | 'falling' | 'flat';
  priceStructure: {
    higherHighs: boolean;
    higherLows: boolean;
    lowerHighs: boolean;
    lowerLows: boolean;
    recentSwingHigh: number;
    recentSwingLow: number;
  };
  keyLevels: {
    resistance: number[];
    support: number[];
  };
  
  // Layer 3: Volatility & Expansion
  bollingerBandWidth: number;
  keltnerSqueeze: boolean;
  rangeCompression: boolean;
  
  // Layer 4: Entry Timing (Fibonacci, candlestick context)
  fibLevels: {
    fib382: number;
    fib500: number;
    fib618: number;
  };
  
  // Layer 5: Volume & Institutional Context
  volume: number;
  avgVolume: number;
  relativeVolume: number;
  vwap: number;
  volumePriceDivergence: boolean;
  
  // Optional: Ichimoku (contextual only)
  ichimoku?: {
    tenkanSen: number;
    kijunSen: number;
    senkouSpanA: number;
    senkouSpanB: number;
    cloudTop: number;
    cloudBottom: number;
    priceAboveCloud: boolean;
    priceBelowCloud: boolean;
    priceInCloud: boolean;
  };
  
  // Legacy fields for backward compatibility
  rsi: number;
  trend: 'bullish' | 'bearish' | 'neutral';
}

export interface SetupSignal {
  ticker: string;
  timeframe: string;
  direction: 'long' | 'short';
  strength: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  takeProfit3: number;
  riskRewardRatio: number;
  indicators: string[];
  primaryLayers: string[];
  description: string;
  isFormingSetup: boolean;
  proximityToTrigger?: 'close' | 'moderate' | 'far';
  invalidationLevel: number;
}

const SP500_NASDAQ_TICKERS = [
  'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'BRK.B', 'UNH', 'XOM',
  'JNJ', 'JPM', 'V', 'PG', 'MA', 'HD', 'CVX', 'MRK', 'ABBV', 'LLY',
  'PEP', 'KO', 'COST', 'AVGO', 'TMO', 'MCD', 'WMT', 'CSCO', 'ACN', 'ABT',
  'DHR', 'NEE', 'VZ', 'ADBE', 'TXN', 'CRM', 'PM', 'RTX', 'CMCSA', 'NKE',
  'BMY', 'NFLX', 'AMD', 'INTC', 'QCOM', 'HON', 'UPS', 'T', 'ORCL', 'IBM',
  'LOW', 'SPGI', 'GS', 'CAT', 'MS', 'BA', 'DE', 'AMAT', 'SBUX', 'BLK',
  'GILD', 'INTU', 'ISRG', 'CVS', 'MDLZ', 'ADP', 'MMC', 'SYK', 'TJX', 'CB',
  'BKNG', 'VRTX', 'CI', 'TMUS', 'REGN', 'MO', 'AMT', 'ZTS', 'SO', 'PGR',
  'LRCX', 'BDX', 'NOW', 'FIS', 'CME', 'DUK', 'CL', 'EOG', 'MU', 'ITW',
  'SHW', 'APD', 'ETN', 'AON', 'SNPS', 'ICE', 'NOC', 'CDNS', 'HUM', 'WM'
];

export function getUniverseTickers(): string[] {
  return SP500_NASDAQ_TICKERS;
}

function generateRandomPrice(base: number, volatility: number = 0.05): number {
  const change = (Math.random() - 0.5) * 2 * volatility;
  return base * (1 + change);
}

export function generateMockTechnicalData(ticker: string): TechnicalData {
  const basePrice = 100 + Math.random() * 400;
  const trend = Math.random();
  
  let trendDir: 'bullish' | 'bearish' | 'neutral';
  let emaMultiplier: number;
  
  if (trend > 0.6) {
    trendDir = 'bullish';
    emaMultiplier = 1;
  } else if (trend < 0.4) {
    trendDir = 'bearish';
    emaMultiplier = -1;
  } else {
    trendDir = 'neutral';
    emaMultiplier = 0;
  }

  const currentPrice = basePrice;
  
  // Layer 1: Market Regime Detection
  const adx = 15 + Math.random() * 45; // 15-60 range
  const adxTrend: 'strong' | 'moderate' | 'weak' = adx > 40 ? 'strong' : adx > 25 ? 'moderate' : 'weak';
  const atr = currentPrice * (0.01 + Math.random() * 0.03);
  const atrPercentile = Math.floor(Math.random() * 100);
  const atrExpanding = atrPercentile > 60;
  
  let regimeClassification: 'trending' | 'ranging' | 'transitional' | 'volatility_compression' | 'volatility_expansion';
  if (adx > 35 && atrExpanding) {
    regimeClassification = 'volatility_expansion';
  } else if (adx > 30) {
    regimeClassification = 'trending';
  } else if (atrPercentile < 25) {
    regimeClassification = 'volatility_compression';
  } else if (adx < 20) {
    regimeClassification = 'ranging';
  } else {
    regimeClassification = 'transitional';
  }

  // Layer 2: Structure & Trend
  const ema20 = currentPrice * (1 - 0.01 * emaMultiplier);
  const ema50 = currentPrice * (1 - 0.025 * emaMultiplier);
  const ema100 = currentPrice * (1 - 0.05 * emaMultiplier);
  const ema200 = currentPrice * (1 - 0.08 * emaMultiplier);
  
  const emaAlignment: 'bullish' | 'bearish' | 'mixed' = 
    ema20 > ema50 && ema50 > ema100 ? 'bullish' :
    ema20 < ema50 && ema50 < ema100 ? 'bearish' : 'mixed';
  
  const emaSlope: 'rising' | 'falling' | 'flat' =
    trendDir === 'bullish' ? 'rising' : trendDir === 'bearish' ? 'falling' : 'flat';
  
  const recentSwingHigh = currentPrice * (1 + 0.03 + Math.random() * 0.05);
  const recentSwingLow = currentPrice * (1 - 0.03 - Math.random() * 0.05);
  
  // Layer 3: Volatility
  const bollingerBandWidth = 0.02 + Math.random() * 0.08;
  const keltnerSqueeze = bollingerBandWidth < 0.04;
  const rangeCompression = atrPercentile < 30;
  
  // Layer 4: Fibonacci levels
  const range = recentSwingHigh - recentSwingLow;
  const fib382 = recentSwingLow + range * 0.382;
  const fib500 = recentSwingLow + range * 0.5;
  const fib618 = recentSwingLow + range * 0.618;
  
  // Layer 5: Volume
  const avgVolume = Math.floor(2000000 + Math.random() * 5000000);
  const volume = Math.floor(avgVolume * (0.5 + Math.random() * 1.5));
  const relativeVolume = volume / avgVolume;
  const vwap = currentPrice * (0.98 + Math.random() * 0.04);
  const volumePriceDivergence = Math.random() > 0.7;

  // Optional Ichimoku (for contextual reference only)
  const cloudTop = currentPrice * (1 + 0.03 * emaMultiplier);
  const cloudBottom = currentPrice * (1 + 0.01 * emaMultiplier);
  
  return {
    ticker,
    currentPrice,
    
    regime: {
      adx,
      adxTrend,
      atr,
      atrPercentile,
      atrExpanding,
      classification: regimeClassification,
    },
    
    ema20,
    ema50,
    ema100,
    ema200,
    emaAlignment,
    emaSlope,
    
    priceStructure: {
      higherHighs: trendDir === 'bullish',
      higherLows: trendDir === 'bullish',
      lowerHighs: trendDir === 'bearish',
      lowerLows: trendDir === 'bearish',
      recentSwingHigh,
      recentSwingLow,
    },
    
    keyLevels: {
      resistance: [recentSwingHigh, recentSwingHigh * 1.02, recentSwingHigh * 1.05],
      support: [recentSwingLow, recentSwingLow * 0.98, recentSwingLow * 0.95],
    },
    
    bollingerBandWidth,
    keltnerSqueeze,
    rangeCompression,
    
    fibLevels: {
      fib382,
      fib500,
      fib618,
    },
    
    volume,
    avgVolume,
    relativeVolume,
    vwap,
    volumePriceDivergence,
    
    ichimoku: {
      tenkanSen: currentPrice * (1 - 0.005 * emaMultiplier),
      kijunSen: currentPrice * (1 - 0.015 * emaMultiplier),
      senkouSpanA: (cloudTop + cloudBottom) / 2,
      senkouSpanB: cloudBottom,
      cloudTop,
      cloudBottom,
      priceAboveCloud: currentPrice > cloudTop,
      priceBelowCloud: currentPrice < cloudBottom,
      priceInCloud: currentPrice >= cloudBottom && currentPrice <= cloudTop,
    },
    
    rsi: 30 + Math.random() * 40,
    trend: trendDir,
  };
}

/**
 * Fetch real technical data from Polygon.io and compute indicators
 * This replaces generateMockTechnicalData for production use
 */
export async function fetchTechnicalData(
  ticker: string,
  timeframe: 'daily' | '4h' | '1h' = 'daily'
): Promise<TechnicalData> {
  try {
    console.log(`[TechnicalAnalysis] Fetching data for ${ticker} (${timeframe})`);
    
    // Fetch OHLCV data from Polygon
    const ohlcvData = await fetchOHLCV(ticker, timeframe);
    
    // Compute all technical indicators
    const technicalData = computeTechnicalData(ohlcvData);
    
    console.log(`[TechnicalAnalysis] Computed indicators for ${ticker}: regime=${technicalData.regime.classification}, trend=${technicalData.trend}`);
    
    return technicalData;
  } catch (error) {
    console.error(`[TechnicalAnalysis] Error fetching data for ${ticker}:`, error);
    throw error;
  }
}

/**
 * Get technical data - uses real data if available, falls back to mock
 */
export async function getTechnicalData(
  ticker: string,
  timeframe: 'daily' | '4h' | '1h' = 'daily',
  useMockData: boolean = false
): Promise<TechnicalData> {
  if (useMockData || !process.env.POLYGON_API_KEY) {
    console.log(`[TechnicalAnalysis] Using mock data for ${ticker}`);
    return generateMockTechnicalData(ticker);
  }
  
  return fetchTechnicalData(ticker, timeframe);
}

export function analyzeForSetup(data: TechnicalData, timeframe: string): SetupSignal | null {
  // LAYER 1: REGIME GATEKEEPER - Mandatory check
  // If regime is unfavorable, NO trade may be proposed
  const favorableRegimes = ['trending', 'volatility_expansion'];
  if (!favorableRegimes.includes(data.regime.classification)) {
    return null; // Regime blocks trade
  }
  
  const hasSetup = Math.random() > 0.85;
  
  if (!hasSetup) return null;

  const isLong = data.trend === 'bullish' || (data.trend === 'neutral' && Math.random() > 0.5);
  const direction = isLong ? 'long' : 'short';
  
  const entryPrice = data.currentPrice;
  const atrMultiplier = timeframe === 'daily' ? 2 : timeframe === '4h' ? 1.5 : 1;
  
  let stopLoss: number;
  let takeProfit1: number;
  let takeProfit2: number;
  let takeProfit3: number;

  if (isLong) {
    stopLoss = entryPrice - (data.regime.atr * atrMultiplier);
    const risk = entryPrice - stopLoss;
    takeProfit1 = entryPrice + (risk * 1.5);
    takeProfit2 = entryPrice + (risk * 2.5);
    takeProfit3 = entryPrice + (risk * 4);
  } else {
    stopLoss = entryPrice + (data.regime.atr * atrMultiplier);
    const risk = stopLoss - entryPrice;
    takeProfit1 = entryPrice - (risk * 1.5);
    takeProfit2 = entryPrice - (risk * 2.5);
    takeProfit3 = entryPrice - (risk * 4);
  }

  const risk = Math.abs(entryPrice - stopLoss);
  const reward = Math.abs(takeProfit2 - entryPrice);
  const riskRewardRatio = reward / risk;

  const indicators: string[] = [];
  const primaryLayers: string[] = [];
  
  // Layer 1: Regime
  if (data.regime.classification === 'trending' || data.regime.classification === 'volatility_expansion') {
    primaryLayers.push('Regime Detection');
    indicators.push(`Regime: ${data.regime.classification}`);
    indicators.push(`ADX: ${data.regime.adx.toFixed(1)} (${data.regime.adxTrend})`);
  }
  
  // Layer 2: Structure
  if (data.emaAlignment === 'bullish' && isLong) {
    primaryLayers.push('EMA Structure');
    indicators.push('Bullish EMA Alignment (20>50>100)');
  } else if (data.emaAlignment === 'bearish' && !isLong) {
    primaryLayers.push('EMA Structure');
    indicators.push('Bearish EMA Alignment (20<50<100)');
  }
  
  if (data.priceStructure.higherHighs && data.priceStructure.higherLows && isLong) {
    indicators.push('Higher Highs/Higher Lows Structure');
  } else if (data.priceStructure.lowerHighs && data.priceStructure.lowerLows && !isLong) {
    indicators.push('Lower Highs/Lower Lows Structure');
  }
  
  // Layer 3: Volatility
  if (data.rangeCompression || data.keltnerSqueeze) {
    primaryLayers.push('Volatility Expansion');
    indicators.push(data.keltnerSqueeze ? 'Keltner Squeeze Active' : 'Range Compression');
  }
  
  // Layer 5: Volume
  if (data.relativeVolume > 1.2) {
    indicators.push(`Above Average Volume (${data.relativeVolume.toFixed(1)}x)`);
  }

  if (indicators.length === 0) {
    indicators.push(isLong ? 'Bullish Structure' : 'Bearish Structure');
    primaryLayers.push('EMA Structure');
  }

  const isFormingSetup = Math.random() > 0.7;
  const strength = 0.6 + Math.random() * 0.4;

  return {
    ticker: data.ticker,
    timeframe,
    direction,
    strength,
    entryPrice: Math.round(entryPrice * 100) / 100,
    stopLoss: Math.round(stopLoss * 100) / 100,
    takeProfit1: Math.round(takeProfit1 * 100) / 100,
    takeProfit2: Math.round(takeProfit2 * 100) / 100,
    takeProfit3: Math.round(takeProfit3 * 100) / 100,
    riskRewardRatio: Math.round(riskRewardRatio * 100) / 100,
    indicators,
    primaryLayers,
    description: `${data.ticker} showing ${direction} setup on ${timeframe}. Primary analysis: ${primaryLayers.join(', ')}`,
    isFormingSetup,
    proximityToTrigger: isFormingSetup ? (Math.random() > 0.5 ? 'close' : 'moderate') : undefined,
    invalidationLevel: isLong ? data.priceStructure.recentSwingLow : data.priceStructure.recentSwingHigh,
  };
}

export function generateSetupPrompt(data: TechnicalData, timeframe: string): string {
  return `You are analyzing ${data.ticker} for a swing trading setup on the ${timeframe} timeframe.

=== AI-OPTIMIZED TECHNICAL ANALYSIS FRAMEWORK ===

IMPORTANT: Indicators are tools, not rules. You must dynamically choose which frameworks to rely on based on market conditions and explain WHY.

No single indicator is mandatory. You must explain which framework(s) were most important for each trade.

=== LAYER 1: MARKET REGIME DETECTION (MANDATORY GATEKEEPER) ===
If regime conditions are unfavorable, NO trade may be proposed.

Current Regime Data:
- ADX: ${data.regime.adx.toFixed(1)} (${data.regime.adxTrend} trend strength)
- ATR: $${data.regime.atr.toFixed(2)} (${data.regime.atrPercentile}th percentile, ${data.regime.atrExpanding ? 'EXPANDING' : 'contracting'})
- Current Regime Classification: ${data.regime.classification.toUpperCase()}

You MUST classify the regime as one of: Trending, Ranging, Transitional, Volatility Compression, Volatility Expansion

=== LAYER 2: STRUCTURE & TREND (PRIMARY DECISION LAYER) ===
This layer determines IF the trade exists.

EMA Structure:
- EMA 20: $${data.ema20.toFixed(2)}
- EMA 50: $${data.ema50.toFixed(2)}
- EMA 100: $${data.ema100.toFixed(2)}
- EMA 200: $${data.ema200.toFixed(2)}
- Alignment: ${data.emaAlignment.toUpperCase()}
- Slope: ${data.emaSlope.toUpperCase()}

Price Structure:
- Current Price: $${data.currentPrice.toFixed(2)}
- Higher Highs: ${data.priceStructure.higherHighs}
- Higher Lows: ${data.priceStructure.higherLows}
- Lower Highs: ${data.priceStructure.lowerHighs}
- Lower Lows: ${data.priceStructure.lowerLows}
- Recent Swing High: $${data.priceStructure.recentSwingHigh.toFixed(2)}
- Recent Swing Low: $${data.priceStructure.recentSwingLow.toFixed(2)}

Key Levels:
- Resistance: ${data.keyLevels.resistance.map(r => '$' + r.toFixed(2)).join(', ')}
- Support: ${data.keyLevels.support.map(s => '$' + s.toFixed(2)).join(', ')}

=== LAYER 3: VOLATILITY & EXPANSION (EDGE CREATION) ===
Swing trades should favor volatility expansion environments.

- Bollinger Band Width: ${(data.bollingerBandWidth * 100).toFixed(1)}%
- Keltner Squeeze: ${data.keltnerSqueeze ? 'ACTIVE' : 'Not Active'}
- Range Compression: ${data.rangeCompression ? 'YES' : 'No'}

=== LAYER 4: ENTRY TIMING & RISK CONSTRUCTION ===
Fibonacci Levels (from recent swing):
- 38.2%: $${data.fibLevels.fib382.toFixed(2)}
- 50.0%: $${data.fibLevels.fib500.toFixed(2)}
- 61.8%: $${data.fibLevels.fib618.toFixed(2)}

ATR for Stop Placement: $${data.regime.atr.toFixed(2)}

=== LAYER 5: VOLUME & INSTITUTIONAL CONTEXT ===
- Current Volume: ${data.volume.toLocaleString()}
- Average Volume: ${data.avgVolume.toLocaleString()}
- Relative Volume: ${data.relativeVolume.toFixed(2)}x
- VWAP: $${data.vwap.toFixed(2)}
- Volume/Price Divergence: ${data.volumePriceDivergence ? 'WARNING' : 'None'}

=== OPTIONAL CONTEXTUAL FRAMEWORK: ICHIMOKU ===
${data.ichimoku ? `
- Cloud Position: ${data.ichimoku.priceAboveCloud ? 'Price ABOVE cloud' : data.ichimoku.priceBelowCloud ? 'Price BELOW cloud' : 'Price IN cloud'}
- Cloud Top: $${data.ichimoku.cloudTop.toFixed(2)}
- Cloud Bottom: $${data.ichimoku.cloudBottom.toFixed(2)}
NOTE: Ichimoku is for secondary confirmation only. It must NOT override regime detection, EMA structure, or volatility logic.
` : 'Ichimoku data not available'}

=== SETUP ARCHETYPE CLASSIFICATION (REQUIRED) ===
Every setup MUST be classified into one or more archetypes for learning and performance analysis.

Available archetypes:
- trend_pullback: EMA-based pullback in established trend
- break_and_retest: Breakout followed by retest of broken level
- volatility_expansion: Expansion after compression/squeeze
- failed_breakout: Failed breakout becoming reversal opportunity
- failed_breakdown: Failed breakdown becoming reversal opportunity
- range_breakout: Breakout from established trading range
- momentum_continuation: Strong momentum continuation pattern

=== INVALIDATION LOGIC (REQUIRED) ===
Every setup MUST include explicit, non-ambiguous invalidation criteria.

Invalidation types (choose one):
- structure_break: Price breaks key swing high/low invalidating the pattern
- ema_failure: Price closes below/above critical EMA level
- volatility_failure: Squeeze fails to expand or volatility contracts unexpectedly
- regime_change: Market regime shifts from favorable to unfavorable

You MUST specify:
1. The exact price level where the setup is invalidated
2. The type of invalidation from the list above
3. A clear explanation of WHY that level/condition invalidates the thesis

=== RESPONSE FORMAT ===

If you identify a valid swing trading setup, respond with JSON:
{
  "hasSetup": true,
  "direction": "long" or "short",
  "confidence": "high", "medium", or "low",
  "entryPrice": number,
  "entryRangeLow": number (optional),
  "entryRangeHigh": number (optional),
  "stopLoss": number,
  "takeProfit1": number,
  "takeProfit2": number,
  "takeProfit3": number (optional),
  "riskRewardRatio": number,
  "rationale": "Explain which layers were most important and WHY those frameworks were selected.",
  "primaryLayers": ["list of primary analysis layers used, e.g., 'Regime Detection', 'EMA Structure', 'Volatility Expansion'"],
  "indicators": ["specific indicators/signals that drove the decision"],
  "risks": ["potential risks"],
  "invalidationLevel": number (REQUIRED: exact price where setup is invalidated),
  "invalidationType": "structure_break" | "ema_failure" | "volatility_failure" | "regime_change" (REQUIRED),
  "invalidationReason": "REQUIRED: Clear explanation of why this level/condition invalidates the trade thesis",
  "setupArchetypes": ["at least one archetype from the list above"],
  "archetypeRationale": "Brief explanation of why these archetypes apply to this setup",
  "isFormingSetup": boolean,
  "proximityToTrigger": "close", "moderate", or "far" (if forming)
}

If no valid setup exists (including if regime is unfavorable), respond with:
{
  "hasSetup": false,
  "reason": "Explain why, especially if regime detection blocked the trade"
}`;
}

export function generateReviewPrompt(
  ticker: string,
  timeframe: string,
  originalAnalysis: {
    direction: string;
    entryPrice: number;
    stopLoss: number;
    takeProfit1: number;
    rationale: string;
    indicators: string[];
    primaryLayers?: string[];
    invalidationLevel?: number;
  },
  data: TechnicalData
): string {
  return `You are peer-reviewing a swing trading setup from another AI.

=== ORIGINAL ANALYSIS ===
Ticker: ${ticker}
Timeframe: ${timeframe}
Direction: ${originalAnalysis.direction.toUpperCase()}
Entry: $${originalAnalysis.entryPrice.toFixed(2)}
Stop Loss: $${originalAnalysis.stopLoss.toFixed(2)}
Take Profit 1: $${originalAnalysis.takeProfit1.toFixed(2)}
${originalAnalysis.invalidationLevel ? `Invalidation Level: $${originalAnalysis.invalidationLevel.toFixed(2)}` : ''}

Rationale: ${originalAnalysis.rationale}
Primary Layers Used: ${originalAnalysis.primaryLayers?.join(', ') || 'Not specified'}
Indicators: ${originalAnalysis.indicators.join(', ')}

=== CURRENT MARKET DATA ===
Regime:
- ADX: ${data.regime.adx.toFixed(1)} (${data.regime.adxTrend})
- Classification: ${data.regime.classification}
- ATR Expanding: ${data.regime.atrExpanding}

Structure:
- Price: $${data.currentPrice.toFixed(2)}
- EMA Alignment: ${data.emaAlignment}
- EMA Slope: ${data.emaSlope}
- Price Structure: ${data.priceStructure.higherHighs && data.priceStructure.higherLows ? 'Bullish' : data.priceStructure.lowerHighs && data.priceStructure.lowerLows ? 'Bearish' : 'Mixed'}

Volume:
- Relative Volume: ${data.relativeVolume.toFixed(2)}x
- Volume/Price Divergence: ${data.volumePriceDivergence ? 'WARNING' : 'None'}

=== YOUR TASK ===
1. Verify the regime classification supports a swing trade
2. Check if the primary layers cited actually justify the setup
3. Validate the invalidation logic
4. Assess if Ichimoku (if used) was appropriately weighted as secondary

Respond with JSON:
{
  "agrees": boolean,
  "commentary": "If you agree, be brief (1-3 sentences). If you disagree, explain which layer analysis was flawed and why. Always reference the framework layers."
}`;
}
