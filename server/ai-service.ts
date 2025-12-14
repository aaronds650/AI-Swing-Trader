import OpenAI from "openai";
import { 
  generateMockTechnicalData, 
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
  indicators?: string[];
  risks?: string[];
  isFormingSetup?: boolean;
  proximityToTrigger?: 'close' | 'moderate' | 'far';
  reason?: string;
}

interface AIReviewResult {
  agrees: boolean;
  commentary: string;
}

/**
 * Calculate confidence tier based on indicator confluence and peer review alignment
 * @param indicators - Array of indicators used in the setup
 * @param peerReviewAgrees - Whether the peer AI agrees with the setup
 * @param riskRewardRatio - The risk/reward ratio of the trade
 * @param aiConfidence - The AI's own confidence assessment
 * @returns 'high' | 'medium' | 'low'
 */
function calculateConfidenceTier(
  indicators: string[],
  peerReviewAgrees: boolean,
  riskRewardRatio: number,
  aiConfidence?: 'high' | 'medium' | 'low'
): 'high' | 'medium' | 'low' {
  let score = 0;

  // Indicator confluence scoring (max 4 points)
  // More indicators = stronger confluence
  const indicatorCount = indicators.length;
  if (indicatorCount >= 4) {
    score += 4;
  } else if (indicatorCount >= 3) {
    score += 3;
  } else if (indicatorCount >= 2) {
    score += 2;
  } else {
    score += 1;
  }

  // Key indicator bonus (max 2 points)
  // Ichimoku Cloud and EMA confluence are particularly valuable
  const hasIchimoku = indicators.some(i => i.toLowerCase().includes('ichimoku'));
  const hasEMA = indicators.some(i => i.toLowerCase().includes('ema'));
  if (hasIchimoku && hasEMA) {
    score += 2;
  } else if (hasIchimoku || hasEMA) {
    score += 1;
  }

  // Peer review alignment (max 3 points)
  // This is critical - if the other AI agrees, confidence increases significantly
  if (peerReviewAgrees) {
    score += 3;
  }

  // Risk/reward scoring (max 2 points)
  if (riskRewardRatio >= 3) {
    score += 2;
  } else if (riskRewardRatio >= 2) {
    score += 1;
  }

  // AI's own confidence as a tiebreaker (max 1 point)
  if (aiConfidence === 'high') {
    score += 1;
  }

  // Determine tier based on total score
  // Max possible score: 12
  // High: 9-12 points
  // Medium: 5-8 points
  // Low: 0-4 points
  if (score >= 9) {
    return 'high';
  } else if (score >= 5) {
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

async function analyzeWithOpenAI(prompt: string): Promise<AIAnalysisResult> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5",
      messages: [
        {
          role: "system",
          content: "You are an expert swing trader specializing in technical analysis. Focus on Ichimoku Cloud and EMA indicators. Respond only with valid JSON."
        },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 1000,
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
        {
          role: "system",
          content: "You are an expert swing trader specializing in technical analysis. Focus on Ichimoku Cloud and EMA indicators. Respond only with valid JSON."
        },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 1000,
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
      model: "gpt-5",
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
  const technicalData = generateMockTechnicalData(ticker);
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

  if (primaryResult.isFormingSetup) {
    const watchlistItem: InsertWatchlistItem = {
      ticker,
      timeframe,
      direction: primaryResult.direction || 'long',
      potentialEntry: primaryResult.entryPrice || technicalData.currentPrice,
      setupDescription: primaryResult.rationale || `Forming ${primaryResult.direction} setup`,
      originatingAI,
      indicatorsForming: primaryResult.indicators || ['Ichimoku Cloud'],
      scansRemaining: 3,
      status: 'forming',
      proximityToTrigger: primaryResult.proximityToTrigger || 'moderate',
    };

    return { watchlistItem, originatingAI };
  }

  const reviewPrompt = generateReviewPrompt(
    ticker,
    timeframe,
    {
      direction: primaryResult.direction || 'long',
      entryPrice: primaryResult.entryPrice || technicalData.currentPrice,
      stopLoss: primaryResult.stopLoss || technicalData.currentPrice * 0.95,
      takeProfit1: primaryResult.takeProfit1 || technicalData.currentPrice * 1.05,
      rationale: primaryResult.rationale || 'Technical setup identified',
      indicators: primaryResult.indicators || [],
    },
    technicalData
  );

  const review = reviewerAI === 'openai' 
    ? await getReviewFromOpenAI(reviewPrompt)
    : await getReviewFromGrok(reviewPrompt);

  // Calculate confidence tier based on indicator confluence and peer review alignment
  const indicators = primaryResult.indicators || ['Ichimoku Cloud', 'EMA'];
  const riskReward = primaryResult.riskRewardRatio || 2.0;
  const calculatedConfidence = calculateConfidenceTier(
    indicators,
    review.agrees,
    riskReward,
    primaryResult.confidence
  );

  const alert: InsertTradeAlert = {
    ticker,
    timeframe,
    direction: primaryResult.direction || 'long',
    entryPrice: primaryResult.entryPrice || technicalData.currentPrice,
    entryRangeHigh: primaryResult.entryRangeHigh,
    entryRangeLow: primaryResult.entryRangeLow,
    stopLoss: primaryResult.stopLoss || technicalData.currentPrice * (primaryResult.direction === 'long' ? 0.95 : 1.05),
    takeProfit1: primaryResult.takeProfit1 || technicalData.currentPrice * (primaryResult.direction === 'long' ? 1.05 : 0.95),
    takeProfit2: primaryResult.takeProfit2,
    takeProfit3: primaryResult.takeProfit3,
    riskRewardRatio: riskReward,
    originatingAI,
    ai1Rationale: primaryResult.rationale || 'Technical setup identified based on indicator confluence.',
    ai2Commentary: review.commentary,
    ai2Agreement: review.agrees,
    indicatorsUsed: indicators,
    additionalTimeframes: [],
    risks: primaryResult.risks || [],
    confidence: calculatedConfidence,
    priority: calculatedConfidence === 'high' ? 1 : calculatedConfidence === 'medium' ? 2 : 3,
    status: 'active',
  };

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
