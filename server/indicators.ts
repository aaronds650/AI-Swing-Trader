/**
 * Technical Indicator Computation Module
 * 
 * All indicators are computed programmatically from OHLCV data.
 * Rules:
 * - Timeframe-specific alignment
 * - No lookahead bias
 * - Deterministic and testable
 */

import { OHLCVBar, OHLCVData } from './polygon-client';
import type { TechnicalData } from './technical-analysis';

/**
 * Compute Exponential Moving Average
 */
function computeEMA(closes: number[], period: number): number[] {
  if (closes.length < period) {
    return [];
  }
  
  const ema: number[] = [];
  const multiplier = 2 / (period + 1);
  
  // First EMA value is SMA
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += closes[i];
  }
  ema.push(sum / period);
  
  // Calculate remaining EMA values
  for (let i = period; i < closes.length; i++) {
    const value = (closes[i] - ema[ema.length - 1]) * multiplier + ema[ema.length - 1];
    ema.push(value);
  }
  
  return ema;
}

/**
 * Compute Simple Moving Average
 */
function computeSMA(values: number[], period: number): number[] {
  if (values.length < period) {
    return [];
  }
  
  const sma: number[] = [];
  
  for (let i = period - 1; i < values.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += values[j];
    }
    sma.push(sum / period);
  }
  
  return sma;
}

/**
 * Compute True Range for a single bar
 */
function computeTR(high: number, low: number, prevClose: number): number {
  return Math.max(
    high - low,
    Math.abs(high - prevClose),
    Math.abs(low - prevClose)
  );
}

/**
 * Compute Average True Range (ATR)
 */
function computeATR(bars: OHLCVBar[], period: number = 14): number[] {
  if (bars.length < period + 1) {
    return [];
  }
  
  const trValues: number[] = [];
  
  // Calculate True Range for each bar (starting from index 1)
  for (let i = 1; i < bars.length; i++) {
    const tr = computeTR(bars[i].high, bars[i].low, bars[i - 1].close);
    trValues.push(tr);
  }
  
  // ATR is the EMA of True Range
  return computeEMA(trValues, period);
}

/**
 * Compute ADX (Average Directional Index)
 */
function computeADX(bars: OHLCVBar[], period: number = 14): { adx: number[]; plusDI: number[]; minusDI: number[] } {
  if (bars.length < period * 2) {
    return { adx: [], plusDI: [], minusDI: [] };
  }
  
  const plusDM: number[] = [];
  const minusDM: number[] = [];
  const trValues: number[] = [];
  
  // Calculate directional movement and true range
  for (let i = 1; i < bars.length; i++) {
    const upMove = bars[i].high - bars[i - 1].high;
    const downMove = bars[i - 1].low - bars[i].low;
    
    if (upMove > downMove && upMove > 0) {
      plusDM.push(upMove);
    } else {
      plusDM.push(0);
    }
    
    if (downMove > upMove && downMove > 0) {
      minusDM.push(downMove);
    } else {
      minusDM.push(0);
    }
    
    trValues.push(computeTR(bars[i].high, bars[i].low, bars[i - 1].close));
  }
  
  // Smooth the values using Wilder's smoothing (similar to EMA)
  const smoothedPlusDM = computeEMA(plusDM, period);
  const smoothedMinusDM = computeEMA(minusDM, period);
  const smoothedTR = computeEMA(trValues, period);
  
  const plusDI: number[] = [];
  const minusDI: number[] = [];
  const dx: number[] = [];
  
  const minLen = Math.min(smoothedPlusDM.length, smoothedMinusDM.length, smoothedTR.length);
  
  for (let i = 0; i < minLen; i++) {
    const pdi = smoothedTR[i] !== 0 ? (smoothedPlusDM[i] / smoothedTR[i]) * 100 : 0;
    const mdi = smoothedTR[i] !== 0 ? (smoothedMinusDM[i] / smoothedTR[i]) * 100 : 0;
    
    plusDI.push(pdi);
    minusDI.push(mdi);
    
    const diSum = pdi + mdi;
    if (diSum !== 0) {
      dx.push((Math.abs(pdi - mdi) / diSum) * 100);
    } else {
      dx.push(0);
    }
  }
  
  // ADX is the smoothed DX
  const adx = computeEMA(dx, period);
  
  return { adx, plusDI, minusDI };
}

/**
 * Compute Bollinger Bands
 */
function computeBollingerBands(
  closes: number[],
  period: number = 20,
  stdDevMultiplier: number = 2
): { upper: number[]; middle: number[]; lower: number[]; width: number[] } {
  if (closes.length < period) {
    return { upper: [], middle: [], lower: [], width: [] };
  }
  
  const middle = computeSMA(closes, period);
  const upper: number[] = [];
  const lower: number[] = [];
  const width: number[] = [];
  
  for (let i = 0; i < middle.length; i++) {
    const dataIndex = i + period - 1;
    
    // Calculate standard deviation
    let sumSquares = 0;
    for (let j = dataIndex - period + 1; j <= dataIndex; j++) {
      sumSquares += Math.pow(closes[j] - middle[i], 2);
    }
    const stdDev = Math.sqrt(sumSquares / period);
    
    const upperBand = middle[i] + stdDevMultiplier * stdDev;
    const lowerBand = middle[i] - stdDevMultiplier * stdDev;
    
    upper.push(upperBand);
    lower.push(lowerBand);
    
    // Bollinger Band Width = (Upper - Lower) / Middle
    width.push(middle[i] !== 0 ? (upperBand - lowerBand) / middle[i] : 0);
  }
  
  return { upper, middle, lower, width };
}

/**
 * Compute Keltner Channels
 */
function computeKeltnerChannels(
  bars: OHLCVBar[],
  emaPeriod: number = 20,
  atrPeriod: number = 10,
  atrMultiplier: number = 1.5
): { upper: number[]; middle: number[]; lower: number[] } {
  const closes = bars.map(b => b.close);
  const middle = computeEMA(closes, emaPeriod);
  const atr = computeATR(bars, atrPeriod);
  
  const upper: number[] = [];
  const lower: number[] = [];
  
  // Align arrays (ATR starts from index 1)
  const offset = middle.length - atr.length;
  
  for (let i = 0; i < atr.length; i++) {
    const midIdx = i + offset;
    if (midIdx >= 0 && midIdx < middle.length) {
      upper.push(middle[midIdx] + atrMultiplier * atr[i]);
      lower.push(middle[midIdx] - atrMultiplier * atr[i]);
    }
  }
  
  // Trim middle to match
  const alignedMiddle = middle.slice(offset);
  
  return { upper, middle: alignedMiddle, lower };
}

/**
 * Detect Keltner Squeeze (Bollinger Bands inside Keltner Channels)
 */
function detectKeltnerSqueeze(
  bollingerUpper: number,
  bollingerLower: number,
  keltnerUpper: number,
  keltnerLower: number
): boolean {
  return bollingerLower > keltnerLower && bollingerUpper < keltnerUpper;
}

/**
 * Compute VWAP (Volume Weighted Average Price)
 * For intraday, reset daily. For daily, use rolling period.
 */
function computeVWAP(bars: OHLCVBar[], period?: number): number {
  if (bars.length === 0) return 0;
  
  // Use last N bars or all bars
  const barsToUse = period ? bars.slice(-period) : bars;
  
  let cumulativeTPV = 0;
  let cumulativeVolume = 0;
  
  for (const bar of barsToUse) {
    const typicalPrice = (bar.high + bar.low + bar.close) / 3;
    cumulativeTPV += typicalPrice * bar.volume;
    cumulativeVolume += bar.volume;
  }
  
  return cumulativeVolume !== 0 ? cumulativeTPV / cumulativeVolume : 0;
}

/**
 * Compute relative volume compared to average
 */
function computeRelativeVolume(bars: OHLCVBar[], period: number = 20): { current: number; average: number; relative: number } {
  if (bars.length < period + 1) {
    const current = bars.length > 0 ? bars[bars.length - 1].volume : 0;
    return { current, average: current, relative: 1 };
  }
  
  const current = bars[bars.length - 1].volume;
  
  // Average of previous N bars (excluding current)
  let sum = 0;
  for (let i = bars.length - period - 1; i < bars.length - 1; i++) {
    sum += bars[i].volume;
  }
  const average = sum / period;
  
  return {
    current,
    average,
    relative: average !== 0 ? current / average : 1,
  };
}

/**
 * Detect swing highs and lows
 */
function detectSwingPoints(
  bars: OHLCVBar[],
  lookback: number = 5
): { swingHighs: { index: number; price: number }[]; swingLows: { index: number; price: number }[] } {
  const swingHighs: { index: number; price: number }[] = [];
  const swingLows: { index: number; price: number }[] = [];
  
  for (let i = lookback; i < bars.length - lookback; i++) {
    let isSwingHigh = true;
    let isSwingLow = true;
    
    for (let j = i - lookback; j <= i + lookback; j++) {
      if (j !== i) {
        if (bars[j].high >= bars[i].high) isSwingHigh = false;
        if (bars[j].low <= bars[i].low) isSwingLow = false;
      }
    }
    
    if (isSwingHigh) swingHighs.push({ index: i, price: bars[i].high });
    if (isSwingLow) swingLows.push({ index: i, price: bars[i].low });
  }
  
  return { swingHighs, swingLows };
}

/**
 * Analyze price structure (HH/HL/LH/LL)
 */
function analyzePriceStructure(
  swingHighs: { index: number; price: number }[],
  swingLows: { index: number; price: number }[]
): { higherHighs: boolean; higherLows: boolean; lowerHighs: boolean; lowerLows: boolean } {
  const recentHighs = swingHighs.slice(-3);
  const recentLows = swingLows.slice(-3);
  
  let higherHighs = false;
  let lowerHighs = false;
  let higherLows = false;
  let lowerLows = false;
  
  if (recentHighs.length >= 2) {
    const lastHigh = recentHighs[recentHighs.length - 1].price;
    const prevHigh = recentHighs[recentHighs.length - 2].price;
    higherHighs = lastHigh > prevHigh;
    lowerHighs = lastHigh < prevHigh;
  }
  
  if (recentLows.length >= 2) {
    const lastLow = recentLows[recentLows.length - 1].price;
    const prevLow = recentLows[recentLows.length - 2].price;
    higherLows = lastLow > prevLow;
    lowerLows = lastLow < prevLow;
  }
  
  return { higherHighs, higherLows, lowerHighs, lowerLows };
}

/**
 * Compute ATR percentile (where current ATR sits vs historical)
 */
function computeATRPercentile(atrValues: number[]): number {
  if (atrValues.length < 10) return 50;
  
  const currentATR = atrValues[atrValues.length - 1];
  let countBelow = 0;
  
  for (let i = 0; i < atrValues.length - 1; i++) {
    if (atrValues[i] < currentATR) countBelow++;
  }
  
  return Math.round((countBelow / (atrValues.length - 1)) * 100);
}

/**
 * Classify market regime based on indicators
 */
function classifyRegime(
  adx: number,
  atrPercentile: number,
  atrExpanding: boolean,
  bbWidth: number,
  keltnerSqueeze: boolean
): 'trending' | 'ranging' | 'transitional' | 'volatility_compression' | 'volatility_expansion' {
  // Volatility expansion: high ADX + expanding ATR
  if (adx > 35 && atrExpanding && atrPercentile > 60) {
    return 'volatility_expansion';
  }
  
  // Strong trend
  if (adx > 30) {
    return 'trending';
  }
  
  // Volatility compression: squeeze or low ATR
  if (keltnerSqueeze || atrPercentile < 25 || bbWidth < 0.03) {
    return 'volatility_compression';
  }
  
  // Ranging market: low ADX
  if (adx < 20) {
    return 'ranging';
  }
  
  // Transitional
  return 'transitional';
}

/**
 * Determine EMA alignment
 */
function determineEMAAlignment(
  ema20: number,
  ema50: number,
  ema100: number,
  ema200: number
): 'bullish' | 'bearish' | 'mixed' {
  if (ema20 > ema50 && ema50 > ema100 && ema100 > ema200) {
    return 'bullish';
  }
  if (ema20 < ema50 && ema50 < ema100 && ema100 < ema200) {
    return 'bearish';
  }
  return 'mixed';
}

/**
 * Determine EMA slope
 */
function determineEMASlope(emaValues: number[], lookback: number = 5): 'rising' | 'falling' | 'flat' {
  if (emaValues.length < lookback + 1) return 'flat';
  
  const current = emaValues[emaValues.length - 1];
  const past = emaValues[emaValues.length - 1 - lookback];
  
  const change = (current - past) / past;
  
  if (change > 0.005) return 'rising';
  if (change < -0.005) return 'falling';
  return 'flat';
}

/**
 * Detect volume-price divergence
 */
function detectVolumePriceDivergence(bars: OHLCVBar[], lookback: number = 10): boolean {
  if (bars.length < lookback) return false;
  
  const recentBars = bars.slice(-lookback);
  
  // Calculate price trend
  const priceChange = recentBars[recentBars.length - 1].close - recentBars[0].close;
  const priceUp = priceChange > 0;
  
  // Calculate volume trend
  const firstHalfVolume = recentBars.slice(0, Math.floor(lookback / 2))
    .reduce((sum, b) => sum + b.volume, 0);
  const secondHalfVolume = recentBars.slice(Math.floor(lookback / 2))
    .reduce((sum, b) => sum + b.volume, 0);
  const volumeUp = secondHalfVolume > firstHalfVolume;
  
  // Divergence: price going one way, volume going the other
  return (priceUp && !volumeUp) || (!priceUp && volumeUp);
}

/**
 * Compute Ichimoku Cloud (optional, for contextual reference)
 */
function computeIchimoku(bars: OHLCVBar[]): TechnicalData['ichimoku'] | undefined {
  if (bars.length < 52) return undefined;
  
  // Tenkan-sen (Conversion Line): (9-period high + 9-period low) / 2
  const tenkanPeriod = 9;
  const kijunPeriod = 26;
  const senkouBPeriod = 52;
  
  const recentBars = bars.slice(-senkouBPeriod);
  
  const tenkanHigh = Math.max(...recentBars.slice(-tenkanPeriod).map(b => b.high));
  const tenkanLow = Math.min(...recentBars.slice(-tenkanPeriod).map(b => b.low));
  const tenkanSen = (tenkanHigh + tenkanLow) / 2;
  
  const kijunHigh = Math.max(...recentBars.slice(-kijunPeriod).map(b => b.high));
  const kijunLow = Math.min(...recentBars.slice(-kijunPeriod).map(b => b.low));
  const kijunSen = (kijunHigh + kijunLow) / 2;
  
  // Senkou Span A: (Tenkan + Kijun) / 2
  const senkouSpanA = (tenkanSen + kijunSen) / 2;
  
  // Senkou Span B: (52-period high + 52-period low) / 2
  const senkouBHigh = Math.max(...recentBars.map(b => b.high));
  const senkouBLow = Math.min(...recentBars.map(b => b.low));
  const senkouSpanB = (senkouBHigh + senkouBLow) / 2;
  
  const cloudTop = Math.max(senkouSpanA, senkouSpanB);
  const cloudBottom = Math.min(senkouSpanA, senkouSpanB);
  
  const currentPrice = bars[bars.length - 1].close;
  
  return {
    tenkanSen,
    kijunSen,
    senkouSpanA,
    senkouSpanB,
    cloudTop,
    cloudBottom,
    priceAboveCloud: currentPrice > cloudTop,
    priceBelowCloud: currentPrice < cloudBottom,
    priceInCloud: currentPrice >= cloudBottom && currentPrice <= cloudTop,
  };
}

/**
 * Compute RSI (Relative Strength Index)
 */
function computeRSI(closes: number[], period: number = 14): number[] {
  if (closes.length < period + 1) return [];
  
  const gains: number[] = [];
  const losses: number[] = [];
  
  for (let i = 1; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];
    gains.push(change > 0 ? change : 0);
    losses.push(change < 0 ? -change : 0);
  }
  
  // Calculate first average gain/loss
  let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
  let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;
  
  const rsi: number[] = [];
  
  // First RSI
  if (avgLoss === 0) {
    rsi.push(100);
  } else {
    rsi.push(100 - (100 / (1 + avgGain / avgLoss)));
  }
  
  // Calculate remaining RSI values
  for (let i = period; i < gains.length; i++) {
    avgGain = (avgGain * (period - 1) + gains[i]) / period;
    avgLoss = (avgLoss * (period - 1) + losses[i]) / period;
    
    if (avgLoss === 0) {
      rsi.push(100);
    } else {
      rsi.push(100 - (100 / (1 + avgGain / avgLoss)));
    }
  }
  
  return rsi;
}

/**
 * Main function: Compute all technical data from OHLCV
 */
export function computeTechnicalData(ohlcvData: OHLCVData): TechnicalData {
  const { ticker, bars } = ohlcvData;
  
  if (bars.length < 200) {
    throw new Error(`Insufficient data for ${ticker}: need at least 200 bars, got ${bars.length}`);
  }
  
  const closes = bars.map(b => b.close);
  const currentPrice = closes[closes.length - 1];
  
  // Compute EMAs
  const ema20Values = computeEMA(closes, 20);
  const ema50Values = computeEMA(closes, 50);
  const ema100Values = computeEMA(closes, 100);
  const ema200Values = computeEMA(closes, 200);
  
  const ema20 = ema20Values[ema20Values.length - 1];
  const ema50 = ema50Values[ema50Values.length - 1];
  const ema100 = ema100Values[ema100Values.length - 1];
  const ema200 = ema200Values[ema200Values.length - 1];
  
  // Compute ATR and ADX
  const atrValues = computeATR(bars, 14);
  const atr = atrValues[atrValues.length - 1];
  const atrPercentile = computeATRPercentile(atrValues);
  const atrExpanding = atrValues.length >= 5 && atrValues[atrValues.length - 1] > atrValues[atrValues.length - 5];
  
  const { adx: adxValues } = computeADX(bars, 14);
  const adx = adxValues.length > 0 ? adxValues[adxValues.length - 1] : 25;
  const adxTrend: 'strong' | 'moderate' | 'weak' = adx > 40 ? 'strong' : adx > 25 ? 'moderate' : 'weak';
  
  // Compute Bollinger Bands
  const bb = computeBollingerBands(closes, 20, 2);
  const bollingerBandWidth = bb.width.length > 0 ? bb.width[bb.width.length - 1] : 0.05;
  
  // Compute Keltner Channels
  const kc = computeKeltnerChannels(bars, 20, 10, 1.5);
  const keltnerSqueeze = kc.upper.length > 0 && bb.upper.length > 0 ?
    detectKeltnerSqueeze(
      bb.upper[bb.upper.length - 1],
      bb.lower[bb.lower.length - 1],
      kc.upper[kc.upper.length - 1],
      kc.lower[kc.lower.length - 1]
    ) : false;
  
  // Classify regime
  const regimeClassification = classifyRegime(adx, atrPercentile, atrExpanding, bollingerBandWidth, keltnerSqueeze);
  
  // EMA analysis
  const emaAlignment = determineEMAAlignment(ema20, ema50, ema100, ema200);
  const emaSlope = determineEMASlope(ema20Values, 5);
  
  // Swing point detection
  const { swingHighs, swingLows } = detectSwingPoints(bars, 5);
  const priceStructure = analyzePriceStructure(swingHighs, swingLows);
  
  const recentSwingHigh = swingHighs.length > 0 ? swingHighs[swingHighs.length - 1].price : currentPrice * 1.03;
  const recentSwingLow = swingLows.length > 0 ? swingLows[swingLows.length - 1].price : currentPrice * 0.97;
  
  // Fibonacci levels
  const range = recentSwingHigh - recentSwingLow;
  const fib382 = recentSwingLow + range * 0.382;
  const fib500 = recentSwingLow + range * 0.5;
  const fib618 = recentSwingLow + range * 0.618;
  
  // Volume analysis
  const volumeData = computeRelativeVolume(bars, 20);
  const vwap = computeVWAP(bars, 20);
  const volumePriceDivergence = detectVolumePriceDivergence(bars, 10);
  
  // RSI
  const rsiValues = computeRSI(closes, 14);
  const rsi = rsiValues.length > 0 ? rsiValues[rsiValues.length - 1] : 50;
  
  // Range compression
  const rangeCompression = atrPercentile < 30 || bollingerBandWidth < 0.03;
  
  // Trend
  const trend: 'bullish' | 'bearish' | 'neutral' = 
    emaAlignment === 'bullish' && priceStructure.higherHighs && priceStructure.higherLows ? 'bullish' :
    emaAlignment === 'bearish' && priceStructure.lowerHighs && priceStructure.lowerLows ? 'bearish' :
    'neutral';
  
  // Key levels
  const resistance = swingHighs.slice(-3).map(s => s.price).sort((a, b) => a - b);
  const support = swingLows.slice(-3).map(s => s.price).sort((a, b) => b - a);
  
  // Ichimoku (optional)
  const ichimoku = computeIchimoku(bars);
  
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
      ...priceStructure,
      recentSwingHigh,
      recentSwingLow,
    },
    
    keyLevels: {
      resistance: resistance.length > 0 ? resistance : [currentPrice * 1.02, currentPrice * 1.04, currentPrice * 1.06],
      support: support.length > 0 ? support : [currentPrice * 0.98, currentPrice * 0.96, currentPrice * 0.94],
    },
    
    bollingerBandWidth,
    keltnerSqueeze,
    rangeCompression,
    
    fibLevels: {
      fib382,
      fib500,
      fib618,
    },
    
    volume: volumeData.current,
    avgVolume: volumeData.average,
    relativeVolume: volumeData.relative,
    vwap,
    volumePriceDivergence,
    
    ichimoku,
    
    rsi,
    trend,
  };
}
