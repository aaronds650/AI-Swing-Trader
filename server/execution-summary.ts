/**
 * Execution Summary Module
 * 
 * Provides human-readable summaries of scan execution for observability.
 * This is read-only logging - does not affect trading logic.
 */

export interface SymbolSummary {
  symbol: string;
  timeframe: string;
  indicators: string[];
  outcome: 'REJECTED' | 'WATCHLIST' | 'ALERT';
  reason: string;
  aiPeerReview?: {
    originatingAI: string;
    reviewingAI: string;
    agreement: boolean;
    commentary: string;
  };
}

export interface ScanSummary {
  id: string;
  timestamp: Date;
  scanType: 'FULL_UNIVERSE' | 'WATCHLIST_ONLY' | 'VALIDATION';
  symbolsEvaluated: number;
  rejectedRegime: number;
  rejectedStructure: number;
  rejectedVolatility: number;
  addedToWatchlist: number;
  alertsGenerated: number;
  errors: number;
  errorMessages: string[];
  symbolSummaries: SymbolSummary[];
  durationMs: number;
}

const MAX_SUMMARIES = 50;
const summaries: ScanSummary[] = [];

export function generateScanId(): string {
  return `scan_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

export function storeSummary(summary: ScanSummary): void {
  summaries.unshift(summary);
  if (summaries.length > MAX_SUMMARIES) {
    summaries.pop();
  }
}

export function getSummaries(limit: number = 10): ScanSummary[] {
  return summaries.slice(0, limit);
}

export function getLatestSummary(): ScanSummary | null {
  return summaries[0] || null;
}

export function formatScanSummary(summary: ScanSummary): string {
  const timestamp = summary.timestamp.toLocaleString('en-US', {
    timeZone: 'America/New_York',
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });

  const lines = [
    `Scan Summary - ${timestamp} ET`,
    `Type: ${summary.scanType}`,
    `Duration: ${(summary.durationMs / 1000).toFixed(1)}s`,
    ``,
    `Symbols evaluated: ${summary.symbolsEvaluated}`,
    `Rejected (Regime): ${summary.rejectedRegime}`,
    `Rejected (Structure): ${summary.rejectedStructure}`,
    `Rejected (Volatility): ${summary.rejectedVolatility}`,
    `Added to Watchlist: ${summary.addedToWatchlist}`,
    `Alerts Generated: ${summary.alertsGenerated}`,
    `Errors: ${summary.errors}`,
  ];

  if (summary.errorMessages.length > 0) {
    lines.push(`Error Details:`);
    summary.errorMessages.forEach(e => lines.push(`  - ${e}`));
  }

  return lines.join('\n');
}

export function formatSymbolSummary(summary: SymbolSummary): string {
  const lines = [
    `${summary.symbol} - ${summary.timeframe}`,
    `Indicators: ${summary.indicators.join(', ')}`,
    `Outcome: ${summary.outcome}`,
    `Reason: ${summary.reason}`,
  ];

  if (summary.aiPeerReview) {
    lines.push(`AI #1: ${summary.aiPeerReview.originatingAI}`);
    lines.push(`AI #2: ${summary.aiPeerReview.reviewingAI}`);
    lines.push(`Peer Review: ${summary.aiPeerReview.agreement ? 'AGREES' : 'DISAGREES'}`);
    lines.push(`Commentary: ${summary.aiPeerReview.commentary}`);
  }

  return lines.join('\n');
}

export function logScanSummary(summary: ScanSummary): void {
  console.log('\n' + '='.repeat(60));
  console.log('EXECUTION SUMMARY');
  console.log('='.repeat(60));
  console.log(formatScanSummary(summary));
  console.log('='.repeat(60) + '\n');
}
