import { fetchOHLCV } from './polygon-client';
import { computeTechnicalData } from './indicators';
import { type TechnicalData } from './technical-analysis';
import { 
  type ScanSummary, 
  type SymbolSummary, 
  generateScanId, 
  storeSummary, 
  logScanSummary 
} from './execution-summary';

interface LayerStatus {
  passed: boolean;
  reason: string;
}

interface SymbolValidationResult {
  ticker: string;
  dataFetched: boolean;
  indicatorsComputed: boolean;
  dataError?: string;
  technicalData?: {
    currentPrice: number;
    regime: string;
    emaAlignment: string;
    priceStructure: string;
    volatilityEdge: string | null;
    relativeVolume: number;
  };
  layers: {
    regime: LayerStatus;
    structure: LayerStatus;
    volatility: LayerStatus;
    entryRisk: LayerStatus;
    volume: LayerStatus;
  };
  outcome: 'rejected' | 'watchlist' | 'alert';
  rejectionReason?: string;
}

interface ValidationSummary {
  symbolsProcessed: number;
  rejectedAtRegime: number;
  rejectedAtStructure: number;
  rejectedAtVolatility: number;
  addedToWatchlist: number;
  fullAlertsGenerated: number;
  errors: string[];
  skippedSymbols: string[];
}

const VALIDATION_SYMBOLS = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'JPM', 'V', 'MA'];

function checkRegimeLayer(data: TechnicalData): LayerStatus {
  const favorableRegimes = ['trending', 'volatility_expansion'];
  const passed = favorableRegimes.includes(data.regime.classification);
  
  if (passed) {
    return {
      passed: true,
      reason: `Favorable regime: ${data.regime.classification} (ADX: ${data.regime.adx.toFixed(1)}, ATR pctl: ${data.regime.atrPercentile})`
    };
  }
  
  return {
    passed: false,
    reason: `Unfavorable regime: ${data.regime.classification} (ADX: ${data.regime.adx.toFixed(1)}, ATR pctl: ${data.regime.atrPercentile})`
  };
}

function checkStructureLayer(data: TechnicalData): LayerStatus {
  const bullishStructure = data.emaAlignment === 'bullish' && 
    data.priceStructure.higherHighs && data.priceStructure.higherLows;
  const bearishStructure = data.emaAlignment === 'bearish' && 
    data.priceStructure.lowerHighs && data.priceStructure.lowerLows;
  
  if (bullishStructure) {
    return {
      passed: true,
      reason: `Bullish structure confirmed: ${data.emaAlignment} EMA alignment + HH/HL`
    };
  }
  
  if (bearishStructure) {
    return {
      passed: true,
      reason: `Bearish structure confirmed: ${data.emaAlignment} EMA alignment + LH/LL`
    };
  }
  
  if (data.emaAlignment === 'bullish' || data.emaAlignment === 'bearish') {
    return {
      passed: true,
      reason: `Partial structure: ${data.emaAlignment} EMA, price structure mixed`
    };
  }
  
  return {
    passed: false,
    reason: `Mixed structure: ${data.emaAlignment} EMA alignment, no clear trend`
  };
}

function checkVolatilityLayer(data: TechnicalData): LayerStatus {
  const edges: string[] = [];
  
  if (data.keltnerSqueeze) edges.push('Keltner Squeeze');
  if (data.rangeCompression) edges.push('Range Compression');
  if (data.regime.atrExpanding) edges.push('ATR Expanding');
  if (data.regime.classification === 'volatility_expansion') edges.push('Vol Expansion Regime');
  if (data.bollingerBandWidth < 0.04) edges.push('BB Squeeze');
  
  if (edges.length > 0) {
    return {
      passed: true,
      reason: `Volatility edge: ${edges.join(', ')}`
    };
  }
  
  return {
    passed: false,
    reason: `No volatility edge (BB Width: ${(data.bollingerBandWidth * 100).toFixed(1)}%, ATR pctl: ${data.regime.atrPercentile})`
  };
}

function checkEntryRiskLayer(data: TechnicalData): LayerStatus {
  const atr = data.regime.atr;
  const price = data.currentPrice;
  const atrPct = (atr / price) * 100;
  
  const hasValidFibLevels = data.fibLevels.fib382 > 0 && 
    data.fibLevels.fib500 > 0 && 
    data.fibLevels.fib618 > 0;
  
  if (hasValidFibLevels && atr > 0) {
    return {
      passed: true,
      reason: `Valid entry/risk: ATR $${atr.toFixed(2)} (${atrPct.toFixed(2)}%), Fib50: $${data.fibLevels.fib500.toFixed(2)}`
    };
  }
  
  return {
    passed: false,
    reason: `Invalid entry/risk calculation: ATR=${atr.toFixed(2)}`
  };
}

function checkVolumeLayer(data: TechnicalData): LayerStatus {
  const relVol = data.relativeVolume;
  const hasDivergence = data.volumePriceDivergence;
  
  let status = `RelVol: ${relVol.toFixed(2)}x`;
  if (hasDivergence) status += ' (DIVERGENCE WARNING)';
  
  if (relVol >= 1.2) {
    return { passed: true, reason: `Above average volume: ${status}` };
  }
  
  if (relVol >= 0.7) {
    return { passed: true, reason: `Normal volume: ${status}` };
  }
  
  return { passed: true, reason: `Low volume (not blocking): ${status}` };
}

async function validateSymbol(ticker: string): Promise<SymbolValidationResult> {
  const result: SymbolValidationResult = {
    ticker,
    dataFetched: false,
    indicatorsComputed: false,
    layers: {
      regime: { passed: false, reason: 'Not evaluated' },
      structure: { passed: false, reason: 'Not evaluated' },
      volatility: { passed: false, reason: 'Not evaluated' },
      entryRisk: { passed: false, reason: 'Not evaluated' },
      volume: { passed: false, reason: 'Not evaluated' },
    },
    outcome: 'rejected',
  };

  try {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`VALIDATING: ${ticker}`);
    console.log('='.repeat(60));

    const ohlcvData = await fetchOHLCV(ticker, 'daily');
    result.dataFetched = true;
    console.log(`[${ticker}] Data fetched: ${ohlcvData.bars.length} bars`);

    const technicalData = computeTechnicalData(ohlcvData);
    result.indicatorsComputed = true;
    console.log(`[${ticker}] Indicators computed successfully`);

    result.technicalData = {
      currentPrice: technicalData.currentPrice,
      regime: technicalData.regime.classification,
      emaAlignment: technicalData.emaAlignment,
      priceStructure: technicalData.priceStructure.higherHighs && technicalData.priceStructure.higherLows 
        ? 'HH/HL' 
        : technicalData.priceStructure.lowerHighs && technicalData.priceStructure.lowerLows 
          ? 'LH/LL' 
          : 'Mixed',
      volatilityEdge: technicalData.keltnerSqueeze ? 'Keltner Squeeze' 
        : technicalData.rangeCompression ? 'Range Compression'
        : technicalData.regime.atrExpanding ? 'ATR Expanding'
        : null,
      relativeVolume: technicalData.relativeVolume,
    };

    console.log(`[${ticker}] Regime: ${technicalData.regime.classification}`);
    console.log(`[${ticker}] Price: $${technicalData.currentPrice.toFixed(2)}`);
    console.log(`[${ticker}] EMA Alignment: ${technicalData.emaAlignment}`);

    result.layers.regime = checkRegimeLayer(technicalData);
    console.log(`[${ticker}] Layer 1 (Regime): ${result.layers.regime.passed ? 'PASS' : 'FAIL'} - ${result.layers.regime.reason}`);

    if (!result.layers.regime.passed) {
      result.outcome = 'rejected';
      result.rejectionReason = `Rejected at Regime: ${result.layers.regime.reason}`;
      console.log(`[${ticker}] OUTCOME: REJECTED (Regime Gatekeeper)`);
      return result;
    }

    result.layers.structure = checkStructureLayer(technicalData);
    console.log(`[${ticker}] Layer 2 (Structure): ${result.layers.structure.passed ? 'PASS' : 'FAIL'} - ${result.layers.structure.reason}`);

    if (!result.layers.structure.passed) {
      result.outcome = 'rejected';
      result.rejectionReason = `Rejected at Structure: ${result.layers.structure.reason}`;
      console.log(`[${ticker}] OUTCOME: REJECTED (Structure)`);
      return result;
    }

    result.layers.volatility = checkVolatilityLayer(technicalData);
    console.log(`[${ticker}] Layer 3 (Volatility): ${result.layers.volatility.passed ? 'PASS' : 'FAIL'} - ${result.layers.volatility.reason}`);

    result.layers.entryRisk = checkEntryRiskLayer(technicalData);
    console.log(`[${ticker}] Layer 4 (Entry/Risk): ${result.layers.entryRisk.passed ? 'PASS' : 'FAIL'} - ${result.layers.entryRisk.reason}`);

    result.layers.volume = checkVolumeLayer(technicalData);
    console.log(`[${ticker}] Layer 5 (Volume): ${result.layers.volume.passed ? 'PASS' : 'FAIL'} - ${result.layers.volume.reason}`);

    if (!result.layers.volatility.passed) {
      result.outcome = 'watchlist';
      console.log(`[${ticker}] OUTCOME: WATCHLIST (awaiting volatility edge)`);
    } else {
      result.outcome = 'alert';
      console.log(`[${ticker}] OUTCOME: POTENTIAL ALERT (all layers passed)`);
    }

    return result;

  } catch (error: any) {
    result.dataError = error.message || 'Unknown error';
    result.rejectionReason = `Error: ${result.dataError}`;
    console.error(`[${ticker}] ERROR: ${result.dataError}`);
    return result;
  }
}

export async function runValidationScan(): Promise<{
  results: SymbolValidationResult[];
  summary: ValidationSummary;
  executionSummary: ScanSummary;
}> {
  const startTime = Date.now();
  const scanId = generateScanId();
  
  console.log('\n' + '='.repeat(80));
  console.log('SYSTEM EXECUTION VERIFICATION SCAN');
  console.log('='.repeat(80));
  console.log(`Timestamp: ${new Date().toISOString()}`);
  console.log(`Symbols to process: ${VALIDATION_SYMBOLS.length}`);
  console.log('='.repeat(80));

  const results: SymbolValidationResult[] = [];
  const symbolSummaries: SymbolSummary[] = [];
  const summary: ValidationSummary = {
    symbolsProcessed: 0,
    rejectedAtRegime: 0,
    rejectedAtStructure: 0,
    rejectedAtVolatility: 0,
    addedToWatchlist: 0,
    fullAlertsGenerated: 0,
    errors: [],
    skippedSymbols: [],
  };

  for (const ticker of VALIDATION_SYMBOLS) {
    const result = await validateSymbol(ticker);
    results.push(result);
    summary.symbolsProcessed++;

    // Build symbol-level summary
    const indicators = ['EMA', 'ADX', 'ATR', 'BB Width', 'Keltner', 'VWAP', 'RSI'];
    let outcome: 'REJECTED' | 'WATCHLIST' | 'ALERT';
    let reason: string;
    
    if (result.dataError) {
      summary.errors.push(`${ticker}: ${result.dataError}`);
      outcome = 'REJECTED';
      reason = `Error: ${result.dataError}`;
    } else if (result.outcome === 'rejected') {
      outcome = 'REJECTED';
      if (!result.layers.regime.passed) {
        summary.rejectedAtRegime++;
        reason = result.layers.regime.reason;
      } else if (!result.layers.structure.passed) {
        summary.rejectedAtStructure++;
        reason = result.layers.structure.reason;
      } else {
        reason = result.rejectionReason || 'Unknown rejection reason';
      }
    } else if (result.outcome === 'watchlist') {
      outcome = 'WATCHLIST';
      summary.addedToWatchlist++;
      summary.rejectedAtVolatility++;
      reason = result.layers.volatility.reason;
    } else {
      outcome = 'ALERT';
      summary.fullAlertsGenerated++;
      reason = 'All 5-layer checks passed; setup meets criteria';
    }

    symbolSummaries.push({
      symbol: ticker,
      timeframe: 'Daily',
      indicators,
      outcome,
      reason,
    });
  }

  const durationMs = Date.now() - startTime;

  // Create and store execution summary
  const executionSummary: ScanSummary = {
    id: scanId,
    timestamp: new Date(),
    scanType: 'VALIDATION',
    symbolsEvaluated: summary.symbolsProcessed,
    rejectedRegime: summary.rejectedAtRegime,
    rejectedStructure: summary.rejectedAtStructure,
    rejectedVolatility: summary.rejectedAtVolatility,
    addedToWatchlist: summary.addedToWatchlist,
    alertsGenerated: summary.fullAlertsGenerated,
    errors: summary.errors.length,
    errorMessages: summary.errors,
    symbolSummaries,
    durationMs,
  };

  storeSummary(executionSummary);
  logScanSummary(executionSummary);

  console.log('\n' + '='.repeat(80));
  console.log('SYSTEM HEALTH CHECK SUMMARY');
  console.log('='.repeat(80));
  console.log(`Symbols Processed: ${summary.symbolsProcessed}`);
  console.log(`Rejected at Regime Layer: ${summary.rejectedAtRegime}`);
  console.log(`Rejected at Structure Layer: ${summary.rejectedAtStructure}`);
  console.log(`Added to Watchlist (no vol edge): ${summary.addedToWatchlist}`);
  console.log(`Full Alerts Generated: ${summary.fullAlertsGenerated}`);
  console.log(`Errors: ${summary.errors.length}`);
  if (summary.errors.length > 0) {
    summary.errors.forEach(e => console.log(`  - ${e}`));
  }
  console.log('='.repeat(80));

  return { results, summary, executionSummary };
}
