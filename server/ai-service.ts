import OpenAI from "openai";
import { 
  getTechnicalData, 
  generateSetupPrompt, 
  generateReviewPrompt,
  type TechnicalData,
  type SetupSignal
} from "./technical-analysis";
import type { InsertTradeAlert, InsertWatchlistItem } from "@shared/schema";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

const grok = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
});

interface AIAnalysisResult {
  hasSetup: boolean;
  direction?: 'long' | 'short';
  confidence?: 'high' | 'medium' | 'low';
  entryPrice?: number;
  entryRangeLow?: number;
  entryRangeHigh?: number;
  stopLoss?: number;
  takeProfit1?: number;
  takeProfit2?: number;
  takeProfit3?: number;
  riskRewardRatio?: number;
  rationale?: string;
  primaryLayers?: string[];
  indicators?: string[];
  risks?: string[];
  invalidationLevel?: number;
  isFormingSetup?: boolean;
  proximityToTrigger?: 'close' | 'moderate' | 'far';
  reason?: string;
  setupArchetypes?: string[];
  archetypeRationale?: string;
  invalidationType?: string;
  invalidationReason?: string;
}

interface AIReviewResult {
  agrees: boolean;
  commentary: string;
}

// ============================================================
// LAYER 1: REGIME GATEKEEPER - Server-side validation
// ============================================================
const FAVORABLE_REGIMES = ['trending', 'volatility_expansion'];

function isRegimeFavorable(data: TechnicalData): boolean {
  return FAVORABLE_REGIMES.includes(data.regime.classification);
}

function getRegimeRejectionReason(data: TechnicalData): string {
  const regime = data.regime.classification;
  if (regime === 'ranging') {
    return `Regime blocked: RANGING (ADX: ${data.regime.adx.toFixed(1)}) - no clear trend for swing trades`;
  } else if (regime === 'volatility_compression') {
    return `Regime blocked: VOLATILITY COMPRESSION (ATR: ${data.regime.atrPercentile}th percentile) - wait for expansion`;
  } else if (regime === 'transitional') {
    return `Regime blocked: TRANSITIONAL (ADX: ${data.regime.adx.toFixed(1)}) - trend direction unclear`;
  }
  return `Regime blocked: ${regime} - not favorable for swing trades`;
}

// ============================================================
// VOLATILITY EDGE - Check for expansion potential
// ============================================================
function hasVolatilityEdge(data: TechnicalData): { hasEdge: boolean; edgeType: string | null } {
  // Keltner squeeze indicates pending expansion
  if (data.keltnerSqueeze) {
    return { hasEdge: true, edgeType: 'Keltner Squeeze Active' };
  }
  // Range compression indicates pending expansion
  if (data.rangeCompression) {
    return { hasEdge: true, edgeType: 'Range Compression' };
  }
  // ATR expanding indicates active expansion
  if (data.regime.atrExpanding) {
    return { hasEdge: true, edgeType: 'ATR Expanding' };
  }
  // Volatility expansion regime itself is an edge
  if (data.regime.classification === 'volatility_expansion') {
    return { hasEdge: true, edgeType: 'Volatility Expansion Regime' };
  }
  // Tight Bollinger Bands indicate potential breakout
  if (data.bollingerBandWidth < 0.04) {
    return { hasEdge: true, edgeType: 'Bollinger Band Squeeze' };
  }
  
  return { hasEdge: false, edgeType: null };
}

// ============================================================
// LAYER 4: COMPUTED ENTRY/STOP/TARGET from ATR and Structure
// ============================================================
function computeTradeLevels(
  data: TechnicalData,
  direction: 'long' | 'short',
  timeframe: string
): {
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  takeProfit3: number;
  riskRewardRatio: number;
} {
  const atrMultiplier = timeframe === 'daily' ? 2 : timeframe === '4h' ? 1.5 : 1;
  const atr = data.regime.atr;
  
  // Entry: ALWAYS computed from structure - current price or Fib level
  // NO AI override allowed
  let entryPrice: number;
  if (direction === 'long') {
    // For longs, pullback entry near Fib 50% or current price (whichever lower)
    entryPrice = Math.min(data.currentPrice, data.fibLevels.fib500);
  } else {
    // For shorts, pullback entry near Fib 50% or current price (whichever higher)
    entryPrice = Math.max(data.currentPrice, data.fibLevels.fib500);
  }
  
  // Stop Loss: ALWAYS ATR-based, validated against structure
  // NO AI override allowed
  let stopLoss: number;
  if (direction === 'long') {
    const atrStop = entryPrice - (atr * atrMultiplier);
    const structureStop = data.priceStructure.recentSwingLow * 0.995; // Just below swing low
    stopLoss = Math.max(atrStop, structureStop); // Use wider of ATR or structure for safety
  } else {
    const atrStop = entryPrice + (atr * atrMultiplier);
    const structureStop = data.priceStructure.recentSwingHigh * 1.005; // Just above swing high
    stopLoss = Math.min(atrStop, structureStop);
  }
  
  // Risk calculation
  const risk = Math.abs(entryPrice - stopLoss);
  
  // Take Profits: ALWAYS R-multiple based from computed risk
  // NO AI override allowed
  let takeProfit1: number;
  let takeProfit2: number;
  let takeProfit3: number;
  
  if (direction === 'long') {
    takeProfit1 = entryPrice + (risk * 1.5);
    takeProfit2 = entryPrice + (risk * 2.5);
    takeProfit3 = entryPrice + (risk * 4);
  } else {
    takeProfit1 = entryPrice - (risk * 1.5);
    takeProfit2 = entryPrice - (risk * 2.5);
    takeProfit3 = entryPrice - (risk * 4);
  }
  
  const reward = Math.abs(takeProfit2 - entryPrice);
  const riskRewardRatio = reward / risk;
  
  return {
    entryPrice: Math.round(entryPrice * 100) / 100,
    stopLoss: Math.round(stopLoss * 100) / 100,
    takeProfit1: Math.round(takeProfit1 * 100) / 100,
    takeProfit2: Math.round(takeProfit2 * 100) / 100,
    takeProfit3: Math.round(takeProfit3 * 100) / 100,
    riskRewardRatio: Math.round(riskRewardRatio * 100) / 100,
  };
}

// ============================================================
// LAYER 5: VOLUME CONVICTION ADJUSTMENT (affects confidence only)
// ============================================================
function getVolumeConvictionAdjustment(data: TechnicalData): { 
  adjustment: number; 
  warning: string | null 
} {
  let adjustment = 0;
  let warning: string | null = null;
  
  // High relative volume increases conviction
  if (data.relativeVolume >= 1.5) {
    adjustment = 1;
  } else if (data.relativeVolume >= 1.2) {
    adjustment = 0.5;
  }
  
  // Low relative volume decreases conviction
  if (data.relativeVolume < 0.7) {
    adjustment = -1;
    warning = `Low volume warning: ${data.relativeVolume.toFixed(2)}x average`;
  }
  
  // Volume/price divergence is a warning
  if (data.volumePriceDivergence) {
    adjustment -= 0.5;
    warning = warning || 'Volume/price divergence detected';
  }
  
  return { adjustment, warning };
}

/**
 * Calculate confidence tier based on the 5-layer AI-optimized framework
 * REQUIRES: Regime layer for high confidence
 * REQUIRES: Structure confirmation for medium+ confidence
 * Volume ONLY adjusts conviction, never blocks
 */
function calculateConfidenceTier(
  primaryLayers: string[],
  peerReviewAgrees: boolean,
  riskRewardRatio: number,
  hasVolatilityEdge: boolean,
  volumeAdjustment: number
): 'high' | 'medium' | 'low' {
  let score = 0;

  // Layer 1: Regime Detection (mandatory for high)
  const hasRegime = primaryLayers.some(l => l.toLowerCase().includes('regime'));
  if (hasRegime) {
    score += 3;
  }
  
  // Layer 2: Structure (required for medium+)
  const hasStructure = primaryLayers.some(l => 
    l.toLowerCase().includes('ema') || l.toLowerCase().includes('structure')
  );
  if (hasStructure) {
    score += 3;
  }
  
  // Layer 3: Volatility Edge
  if (hasVolatilityEdge) {
    score += 2;
  }

  // Peer review alignment
  if (peerReviewAgrees) {
    score += 2;
  }

  // Risk/reward scoring
  if (riskRewardRatio >= 3) {
    score += 2;
  } else if (riskRewardRatio >= 2) {
    score += 1;
  }

  // Volume adjustment (can add or subtract)
  score += volumeAdjustment;

  // Determine tier:
  // High: 10+ points AND requires Regime AND Structure
  // Medium: 6-9 points AND requires Structure
  // Low: 0-5 points
  if (score >= 10 && hasRegime && hasStructure) {
    return 'high';
  } else if (score >= 6 && hasStructure) {
    return 'medium';
  } else {
    return 'low';
  }
}

interface DualAIResult {
  alert?: InsertTradeAlert;
  watchlistItem?: InsertWatchlistItem;
  originatingAI: 'openai' | 'grok';
}

const AI_SYSTEM_PROMPT = `You are an expert swing trader using an AI-optimized 5-layer technical analysis framework.

CRITICAL: Indicators are tools, not rules. You must dynamically choose which frameworks to rely on based on market conditions.

The 5 Layers (in order of importance):
1. REGIME DETECTION (Mandatory Gatekeeper) - ADX, ATR behavior, determines if ANY trade should exist
2. STRUCTURE & TREND (Primary Decision) - EMA alignment/slope, price structure (HH/HL or LH/LL), key S/R
3. VOLATILITY & EXPANSION (Edge Creation) - ATR expansion, Bollinger/Keltner squeeze, range compression
4. ENTRY TIMING & RISK (Execution) - Fibonacci levels, ATR-based stops
5. VOLUME & INSTITUTIONAL (Confirmation) - Relative volume, VWAP, divergences

Ichimoku is OPTIONAL contextual confirmation only - never the primary driver.

Always explain which layers drove your decision and why. Respond only with valid JSON.`;

async function analyzeWithOpenAI(prompt: string): Promise<AIAnalysisResult> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: AI_SYSTEM_PROMPT },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 1500,
    });

    const content = response.choices[0]?.message?.content || '{"hasSetup": false}';
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : { hasSetup: false };
  } catch (error) {
    console.error("OpenAI analysis error:", error);
    return { hasSetup: false, reason: "API error" };
  }
}

async function analyzeWithGrok(prompt: string): Promise<AIAnalysisResult> {
  try {
    const response = await grok.chat.completions.create({
      model: "x-ai/grok-3",
      messages: [
        { role: "system", content: AI_SYSTEM_PROMPT },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 1500,
    });

    const content = response.choices[0]?.message?.content || '{"hasSetup": false}';
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : { hasSetup: false };
  } catch (error) {
    console.error("Grok analysis error:", error);
    return { hasSetup: false, reason: "API error" };
  }
}

async function getReviewFromOpenAI(prompt: string): Promise<AIReviewResult> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a peer reviewer for swing trading setups. Provide honest assessment. If you agree, be brief (1-3 sentences). If you disagree, provide detailed reasoning. Respond with JSON."
        },
        { role: "user", content: prompt }
      ],
      temperature: 0.5,
      max_tokens: 500,
    });

    const content = response.choices[0]?.message?.content || '{"agrees": true, "commentary": "Setup looks valid."}';
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : { agrees: true, commentary: "Unable to parse review." };
  } catch (error) {
    console.error("OpenAI review error:", error);
    return { agrees: true, commentary: "Review unavailable due to API error." };
  }
}

async function getReviewFromGrok(prompt: string): Promise<AIReviewResult> {
  try {
    const response = await grok.chat.completions.create({
      model: "x-ai/grok-3",
      messages: [
        {
          role: "system",
          content: "You are a peer reviewer for swing trading setups. Provide honest assessment. If you agree, be brief (1-3 sentences). If you disagree, provide detailed reasoning. Respond with JSON."
        },
        { role: "user", content: prompt }
      ],
      temperature: 0.5,
      max_tokens: 500,
    });

    const content = response.choices[0]?.message?.content || '{"agrees": true, "commentary": "Setup looks valid."}';
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : { agrees: true, commentary: "Unable to parse review." };
  } catch (error) {
    console.error("Grok review error:", error);
    return { agrees: true, commentary: "Review unavailable due to API error." };
  }
}

export async function scanTickerWithDualAI(
  ticker: string,
  timeframe: string
): Promise<DualAIResult | null> {
  // Map timeframe string to polygon timeframe type
  const polygonTimeframe = timeframe === 'daily' ? 'daily' : timeframe === '4h' ? '4h' : '1h';
  
  // Fetch real technical data from Polygon + compute indicators
  const technicalData = await getTechnicalData(ticker, polygonTimeframe as 'daily' | '4h' | '1h');
  
  // ============================================================
  // STEP 1: REGIME GATEKEEPER (Server-side, mandatory)
  // No AI inference can override this check
  // ============================================================
  if (!isRegimeFavorable(technicalData)) {
    console.log(`[${ticker}] ${getRegimeRejectionReason(technicalData)}`);
    return null;
  }
  
  // ============================================================
  // STEP 2: Get AI analysis (with regime-validated data)
  // ============================================================
  const analysisPrompt = generateSetupPrompt(technicalData, timeframe);
  const [openaiResult, grokResult] = await Promise.all([
    analyzeWithOpenAI(analysisPrompt),
    analyzeWithGrok(analysisPrompt),
  ]);

  let primaryResult: AIAnalysisResult | null = null;
  let originatingAI: 'openai' | 'grok' = 'openai';
  let reviewerAI: 'openai' | 'grok' = 'grok';

  if (openaiResult.hasSetup && !grokResult.hasSetup) {
    primaryResult = openaiResult;
    originatingAI = 'openai';
    reviewerAI = 'grok';
  } else if (grokResult.hasSetup && !openaiResult.hasSetup) {
    primaryResult = grokResult;
    originatingAI = 'grok';
    reviewerAI = 'openai';
  } else if (openaiResult.hasSetup && grokResult.hasSetup) {
    const openaiConfidenceScore = openaiResult.confidence === 'high' ? 3 : openaiResult.confidence === 'medium' ? 2 : 1;
    const grokConfidenceScore = grokResult.confidence === 'high' ? 3 : grokResult.confidence === 'medium' ? 2 : 1;
    
    if (openaiConfidenceScore >= grokConfidenceScore) {
      primaryResult = openaiResult;
      originatingAI = 'openai';
      reviewerAI = 'grok';
    } else {
      primaryResult = grokResult;
      originatingAI = 'grok';
      reviewerAI = 'openai';
    }
  }

  if (!primaryResult || !primaryResult.hasSetup) {
    return null;
  }

  // ============================================================
  // STEP 3: COMPUTE DIRECTION FROM STRUCTURE (Server-side)
  // Direction is DERIVED from computed structure, not AI inference
  // ============================================================
  let direction: 'long' | 'short';
  
  // Determine direction from computed structure
  if (technicalData.emaAlignment === 'bullish' && 
      technicalData.priceStructure.higherHighs && 
      technicalData.priceStructure.higherLows) {
    direction = 'long';
  } else if (technicalData.emaAlignment === 'bearish' && 
             technicalData.priceStructure.lowerHighs && 
             technicalData.priceStructure.lowerLows) {
    direction = 'short';
  } else if (technicalData.emaAlignment === 'bullish') {
    direction = 'long';
  } else if (technicalData.emaAlignment === 'bearish') {
    direction = 'short';
  } else {
    // Mixed structure - reject trade
    console.log(`[${ticker}] Structure rejected: Mixed EMA alignment (${technicalData.emaAlignment}) with ambiguous price structure`);
    return null;
  }
  
  // Validate AI direction matches computed direction
  const aiDirection = primaryResult.direction || 'long';
  if (aiDirection !== direction) {
    console.log(`[${ticker}] AI direction (${aiDirection}) overridden by computed structure (${direction})`);
  }

  // ============================================================
  // STEP 4: VOLATILITY EDGE CHECK (Required for trade generation)
  // ============================================================
  const volatilityCheck = hasVolatilityEdge(technicalData);
  if (!volatilityCheck.hasEdge) {
    // No volatility edge - add to watchlist with COMPUTED direction
    const watchlistItem: InsertWatchlistItem = {
      ticker,
      timeframe,
      direction, // Use computed direction, not AI direction
      potentialEntry: technicalData.currentPrice,
      setupDescription: `Waiting for volatility edge. Structure: ${technicalData.emaAlignment} EMA, ${direction} bias.`,
      originatingAI,
      indicatorsForming: ['Awaiting Volatility Expansion'],
      scansRemaining: 3,
      status: 'forming',
      proximityToTrigger: 'moderate',
      marketRegime: technicalData.regime.classification,
    };
    
    console.log(`[${ticker}] Added to watchlist - awaiting volatility edge`);
    return { watchlistItem, originatingAI };
  }

  // If AI marked as forming setup, add to watchlist
  if (primaryResult.isFormingSetup) {
    const watchlistItem: InsertWatchlistItem = {
      ticker,
      timeframe,
      direction,
      potentialEntry: primaryResult.entryPrice || technicalData.currentPrice,
      setupDescription: primaryResult.rationale || `Forming ${direction} setup`,
      originatingAI,
      indicatorsForming: primaryResult.indicators || primaryResult.primaryLayers || ['EMA Structure'],
      scansRemaining: 3,
      status: 'forming',
      proximityToTrigger: primaryResult.proximityToTrigger || 'moderate',
      marketRegime: technicalData.regime.classification,
    };

    return { watchlistItem, originatingAI };
  }

  // ============================================================
  // STEP 5: COMPUTE TRADE LEVELS from ATR and Structure (NO AI override)
  // ============================================================
  const tradeLevels = computeTradeLevels(
    technicalData,
    direction,
    timeframe
  );

  // ============================================================
  // STEP 6: PEER REVIEW
  // ============================================================
  const reviewPrompt = generateReviewPrompt(
    ticker,
    timeframe,
    {
      direction,
      entryPrice: tradeLevels.entryPrice,
      stopLoss: tradeLevels.stopLoss,
      takeProfit1: tradeLevels.takeProfit1,
      rationale: primaryResult.rationale || 'Technical setup identified',
      indicators: primaryResult.indicators || [],
      primaryLayers: primaryResult.primaryLayers,
      invalidationLevel: primaryResult.invalidationLevel,
    },
    technicalData
  );

  const review = reviewerAI === 'openai' 
    ? await getReviewFromOpenAI(reviewPrompt)
    : await getReviewFromGrok(reviewPrompt);

  // ============================================================
  // STEP 7: VOLUME CONVICTION ADJUSTMENT (affects confidence only)
  // ============================================================
  const volumeConviction = getVolumeConvictionAdjustment(technicalData);

  // ============================================================
  // STEP 8: BUILD PRIMARY LAYERS FROM COMPUTED CHECKS (Server-side)
  // Do NOT use AI-supplied primaryLayers - compute from validation results
  // ============================================================
  const primaryLayers: string[] = [
    'Regime Detection', // Always present - passed gatekeeper
    'EMA Structure',    // Always present - direction computed from structure
  ];
  
  // Add volatility layer only if edge was confirmed
  if (volatilityCheck.hasEdge) {
    primaryLayers.push('Volatility Expansion');
  }
  
  // Add price structure if confirmed
  if ((direction === 'long' && technicalData.priceStructure.higherHighs && technicalData.priceStructure.higherLows) ||
      (direction === 'short' && technicalData.priceStructure.lowerHighs && technicalData.priceStructure.lowerLows)) {
    primaryLayers.push('Price Structure');
  }

  const calculatedConfidence = calculateConfidenceTier(
    primaryLayers,
    review.agrees,
    tradeLevels.riskRewardRatio,
    volatilityCheck.hasEdge,
    volumeConviction.adjustment
  );

  // Build indicators array ONLY from computed values (server-side)
  const indicators: string[] = [
    `Regime: ${technicalData.regime.classification}`,
    `ADX: ${technicalData.regime.adx.toFixed(1)} (${technicalData.regime.adxTrend})`,
    `ATR: $${technicalData.regime.atr.toFixed(2)} (${technicalData.regime.atrPercentile}th pctl)`,
    `EMA Alignment: ${technicalData.emaAlignment}`,
    `EMA Slope: ${technicalData.emaSlope}`,
    ...(volatilityCheck.edgeType ? [volatilityCheck.edgeType] : []),
    `Relative Volume: ${technicalData.relativeVolume.toFixed(2)}x`,
  ];

  // Add volume warning to risks if applicable
  const risks = [...(primaryResult.risks || [])];
  if (volumeConviction.warning) {
    risks.push(volumeConviction.warning);
  }

  // ============================================================
  // STEP 9: BUILD ALERT with computed values
  // ============================================================
  const alert: InsertTradeAlert = {
    ticker,
    timeframe,
    direction,
    entryPrice: tradeLevels.entryPrice,
    entryRangeHigh: primaryResult.entryRangeHigh,
    entryRangeLow: primaryResult.entryRangeLow,
    stopLoss: tradeLevels.stopLoss,
    takeProfit1: tradeLevels.takeProfit1,
    takeProfit2: tradeLevels.takeProfit2,
    takeProfit3: tradeLevels.takeProfit3,
    riskRewardRatio: tradeLevels.riskRewardRatio,
    originatingAI,
    ai1Rationale: primaryResult.rationale || 'Technical setup identified based on 5-layer framework confluence.',
    ai2Commentary: review.commentary,
    ai2Agreement: review.agrees,
    indicatorsUsed: indicators,
    additionalTimeframes: [],
    risks,
    confidence: calculatedConfidence,
    priority: calculatedConfidence === 'high' ? 1 : calculatedConfidence === 'medium' ? 2 : 3,
    status: 'active',
    setupArchetypes: primaryResult.setupArchetypes || ['trend_pullback'],
    archetypeRationale: primaryResult.archetypeRationale || 'Default archetype classification',
    marketRegime: technicalData.regime.classification,
    invalidationLevel: primaryResult.invalidationLevel || (direction === 'long' 
      ? technicalData.priceStructure.recentSwingLow 
      : technicalData.priceStructure.recentSwingHigh),
    invalidationType: primaryResult.invalidationType || 'structure_break',
    invalidationReason: primaryResult.invalidationReason || `Setup invalidated if price ${direction === 'long' ? 'breaks below' : 'breaks above'} swing ${direction === 'long' ? 'low' : 'high'}`,
  };

  console.log(`[${ticker}] Alert generated: ${direction.toUpperCase()} | Confidence: ${calculatedConfidence} | R:R ${tradeLevels.riskRewardRatio}`);
  return { alert, originatingAI };
}

export async function scanTickers(
  tickers: string[],
  timeframes: string[] = ['daily', '4h'],
  onProgress?: (scanned: number, total: number) => void
): Promise<{ alerts: InsertTradeAlert[]; watchlistItems: InsertWatchlistItem[] }> {
  const alerts: InsertTradeAlert[] = [];
  const watchlistItems: InsertWatchlistItem[] = [];
  const total = tickers.length * timeframes.length;
  let scanned = 0;

  for (const ticker of tickers) {
    for (const timeframe of timeframes) {
      try {
        const result = await scanTickerWithDualAI(ticker, timeframe);
        
        if (result?.alert) {
          alerts.push(result.alert);
        }
        if (result?.watchlistItem) {
          watchlistItems.push(result.watchlistItem);
        }
      } catch (error) {
        console.error(`Error scanning ${ticker} on ${timeframe}:`, error);
      }

      scanned++;
      onProgress?.(scanned, total);
      
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  return { alerts, watchlistItems };
}
