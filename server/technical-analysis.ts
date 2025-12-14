export interface TechnicalData {
  ticker: string;
  currentPrice: number;
  ema9: number;
  ema21: number;
  ema50: number;
  ema200: number;
  ichimoku: {
    tenkanSen: number;
    kijunSen: number;
    senkouSpanA: number;
    senkouSpanB: number;
    chikouSpan: number;
    cloudTop: number;
    cloudBottom: number;
    priceAboveCloud: boolean;
    priceBelowCloud: boolean;
    priceInCloud: boolean;
  };
  volume: number;
  avgVolume: number;
  atr: number;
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
  description: string;
  isFormingSetup: boolean;
  proximityToTrigger?: 'close' | 'moderate' | 'far';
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
  const ema9 = currentPrice * (1 - 0.01 * emaMultiplier);
  const ema21 = currentPrice * (1 - 0.02 * emaMultiplier);
  const ema50 = currentPrice * (1 - 0.04 * emaMultiplier);
  const ema200 = currentPrice * (1 - 0.08 * emaMultiplier);

  const cloudTop = currentPrice * (1 + 0.03 * emaMultiplier);
  const cloudBottom = currentPrice * (1 + 0.01 * emaMultiplier);
  
  const priceAboveCloud = currentPrice > cloudTop;
  const priceBelowCloud = currentPrice < cloudBottom;
  const priceInCloud = !priceAboveCloud && !priceBelowCloud;

  return {
    ticker,
    currentPrice,
    ema9,
    ema21,
    ema50,
    ema200,
    ichimoku: {
      tenkanSen: currentPrice * (1 - 0.005 * emaMultiplier),
      kijunSen: currentPrice * (1 - 0.015 * emaMultiplier),
      senkouSpanA: (cloudTop + cloudBottom) / 2,
      senkouSpanB: cloudBottom,
      chikouSpan: currentPrice * 0.98,
      cloudTop,
      cloudBottom,
      priceAboveCloud,
      priceBelowCloud,
      priceInCloud,
    },
    volume: Math.floor(1000000 + Math.random() * 10000000),
    avgVolume: Math.floor(2000000 + Math.random() * 5000000),
    atr: currentPrice * 0.02,
    rsi: 30 + Math.random() * 40,
    trend: trendDir,
  };
}

export function analyzeForSetup(data: TechnicalData, timeframe: string): SetupSignal | null {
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
    stopLoss = entryPrice - (data.atr * atrMultiplier);
    const risk = entryPrice - stopLoss;
    takeProfit1 = entryPrice + (risk * 1.5);
    takeProfit2 = entryPrice + (risk * 2.5);
    takeProfit3 = entryPrice + (risk * 4);
  } else {
    stopLoss = entryPrice + (data.atr * atrMultiplier);
    const risk = stopLoss - entryPrice;
    takeProfit1 = entryPrice - (risk * 1.5);
    takeProfit2 = entryPrice - (risk * 2.5);
    takeProfit3 = entryPrice - (risk * 4);
  }

  const risk = Math.abs(entryPrice - stopLoss);
  const reward = Math.abs(takeProfit2 - entryPrice);
  const riskRewardRatio = reward / risk;

  const indicators: string[] = [];
  if (data.ichimoku.priceAboveCloud && isLong) indicators.push('Ichimoku Cloud Bullish');
  if (data.ichimoku.priceBelowCloud && !isLong) indicators.push('Ichimoku Cloud Bearish');
  if (data.ema9 > data.ema21 && isLong) indicators.push('EMA 9/21 Bullish Cross');
  if (data.ema9 < data.ema21 && !isLong) indicators.push('EMA 9/21 Bearish Cross');
  if (data.currentPrice > data.ema50) indicators.push('Above EMA 50');
  if (data.currentPrice < data.ema50) indicators.push('Below EMA 50');
  if (data.rsi < 35) indicators.push('RSI Oversold');
  if (data.rsi > 65) indicators.push('RSI Overbought');

  if (indicators.length === 0) {
    indicators.push(isLong ? 'Ichimoku TK Cross Bullish' : 'Ichimoku TK Cross Bearish');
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
    description: `${data.ticker} showing ${direction} setup on ${timeframe} with ${indicators.join(', ')}`,
    isFormingSetup,
    proximityToTrigger: isFormingSetup ? (Math.random() > 0.5 ? 'close' : 'moderate') : undefined,
  };
}

export function generateSetupPrompt(data: TechnicalData, timeframe: string): string {
  return `Analyze ${data.ticker} for swing trading setup on ${timeframe} timeframe.

Current Technical Data:
- Price: $${data.currentPrice.toFixed(2)}
- EMA 9: $${data.ema9.toFixed(2)}
- EMA 21: $${data.ema21.toFixed(2)}
- EMA 50: $${data.ema50.toFixed(2)}
- EMA 200: $${data.ema200.toFixed(2)}
- Ichimoku Cloud: ${data.ichimoku.priceAboveCloud ? 'Price above cloud (bullish)' : data.ichimoku.priceBelowCloud ? 'Price below cloud (bearish)' : 'Price in cloud (neutral)'}
- Cloud Top: $${data.ichimoku.cloudTop.toFixed(2)}
- Cloud Bottom: $${data.ichimoku.cloudBottom.toFixed(2)}
- Tenkan-sen: $${data.ichimoku.tenkanSen.toFixed(2)}
- Kijun-sen: $${data.ichimoku.kijunSen.toFixed(2)}
- RSI: ${data.rsi.toFixed(1)}
- ATR: $${data.atr.toFixed(2)}
- Volume: ${data.volume.toLocaleString()} (Avg: ${data.avgVolume.toLocaleString()})
- Overall Trend: ${data.trend}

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
  "rationale": "detailed explanation of the setup",
  "indicators": ["list", "of", "indicators"],
  "risks": ["potential", "risks"],
  "isFormingSetup": boolean (true if setup is forming but not ready),
  "proximityToTrigger": "close", "moderate", or "far" (if forming)
}

If no valid setup exists, respond with:
{
  "hasSetup": false,
  "reason": "brief explanation"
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
  },
  data: TechnicalData
): string {
  return `Review this swing trading setup from another AI:

Ticker: ${ticker}
Timeframe: ${timeframe}
Direction: ${originalAnalysis.direction}
Entry: $${originalAnalysis.entryPrice}
Stop Loss: $${originalAnalysis.stopLoss}
Take Profit 1: $${originalAnalysis.takeProfit1}
Rationale: ${originalAnalysis.rationale}
Indicators: ${originalAnalysis.indicators.join(', ')}

Current Data:
- Price: $${data.currentPrice.toFixed(2)}
- Trend: ${data.trend}
- Ichimoku: ${data.ichimoku.priceAboveCloud ? 'bullish' : data.ichimoku.priceBelowCloud ? 'bearish' : 'neutral'}
- RSI: ${data.rsi.toFixed(1)}

Provide your peer review as JSON:
{
  "agrees": boolean,
  "commentary": "your review (1-3 sentences if agree, detailed breakdown if disagree)"
}`;
}
