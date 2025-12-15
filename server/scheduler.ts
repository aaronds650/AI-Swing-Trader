import cron from "node-cron";
import { storage } from "./storage";
import { scanTickers, scanTickerWithDualAI } from "./ai-service";
import { getUniverseTickers } from "./technical-analysis";
import {
  SymbolSummary,
  ScanSummary,
  generateScanId,
  storeSummary,
  logScanSummary,
} from "./execution-summary";

const DAILY_ALERT_LIMIT = 5;

let isScanning = false;

function getNextScheduledScan(): Date {
  const now = new Date();
  const et = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const scheduledTimes = [
    { hour: 10, minute: 30 },
    { hour: 13, minute: 0 },
    { hour: 15, minute: 30 },
  ];
  
  for (const time of scheduledTimes) {
    const scheduled = new Date(et);
    scheduled.setHours(time.hour, time.minute, 0, 0);
    if (scheduled > et) {
      return scheduled;
    }
  }
  
  const tomorrow = new Date(et);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 30, 0, 0);
  return tomorrow;
}

export async function runFullScan(): Promise<{ alertsCreated: number; watchlistAdded: number }> {
  if (isScanning) {
    console.log("Scan already in progress, skipping...");
    return { alertsCreated: 0, watchlistAdded: 0 };
  }

  isScanning = true;
  const startTime = Date.now();
  const tickers = getUniverseTickers();
  const timeframes = ['daily', '4h'];
  const totalScans = tickers.length * timeframes.length;

  console.log(`Starting full universe scan: ${tickers.length} tickers, ${timeframes.length} timeframes`);

  const symbolSummaries: SymbolSummary[] = [];
  let rejectedCount = 0;
  let errorCount = 0;
  const errorMessages: string[] = [];

  try {
    await storage.startScan('full_universe', totalScans);
    
    const todayAlerts = await storage.getTodayAlertCount();
    const remainingAlertSlots = Math.max(0, DAILY_ALERT_LIMIT - todayAlerts);

    let alertsCreated = 0;
    let watchlistAdded = 0;
    let scanned = 0;

    for (const ticker of tickers) {
      for (const timeframe of timeframes) {
        try {
          const existingAlert = await storage.getRecentAlertByTicker(ticker, timeframe);
          if (existingAlert) {
            scanned++;
            await storage.updateScanProgress(scanned);
            continue;
          }

          const existingWatchlist = await storage.getWatchlistItemByTicker(ticker, timeframe);
          
          const result = await scanTickerWithDualAI(ticker, timeframe);

          if (result === null) {
            rejectedCount++;
            symbolSummaries.push({
              symbol: ticker,
              timeframe,
              indicators: [],
              outcome: 'REJECTED',
              reason: 'Failed regime/structure validation',
            });
          } else if (result.alert) {
            if (alertsCreated < remainingAlertSlots) {
              await storage.createAlert(result.alert);
              alertsCreated++;
              
              symbolSummaries.push({
                symbol: ticker,
                timeframe,
                indicators: result.alert.indicatorsUsed || [],
                outcome: 'ALERT',
                reason: 'High-confidence setup identified',
                aiPeerReview: {
                  originatingAI: result.originatingAI === 'openai' ? 'OpenAI' : 'Grok',
                  reviewingAI: result.originatingAI === 'openai' ? 'Grok' : 'OpenAI',
                  agreement: result.alert.ai2Agreement,
                  commentary: result.alert.ai2Commentary || 'No commentary',
                },
              });
              
              if (existingWatchlist) {
                await storage.updateWatchlistItem(existingWatchlist.id, { status: 'ready' });
              }
            } else {
              symbolSummaries.push({
                symbol: ticker,
                timeframe,
                indicators: result.alert.indicatorsUsed || [],
                outcome: 'WATCHLIST',
                reason: 'Alert identified but daily limit reached',
                aiPeerReview: {
                  originatingAI: result.originatingAI === 'openai' ? 'OpenAI' : 'Grok',
                  reviewingAI: result.originatingAI === 'openai' ? 'Grok' : 'OpenAI',
                  agreement: result.alert.ai2Agreement,
                  commentary: result.alert.ai2Commentary || 'No commentary',
                },
              });
            }
          } else if (result.watchlistItem) {
            if (!existingWatchlist) {
              await storage.createWatchlistItem(result.watchlistItem);
              watchlistAdded++;
            } else {
              await storage.updateWatchlistItem(existingWatchlist.id, {
                proximityToTrigger: result.watchlistItem.proximityToTrigger,
                lastScanned: new Date(),
              });
            }
            
            symbolSummaries.push({
              symbol: ticker,
              timeframe,
              indicators: result.watchlistItem.indicatorsForming || [],
              outcome: 'WATCHLIST',
              reason: 'Setup forming, added to watchlist',
            });
          }
        } catch (error) {
          const errorMsg = `${ticker}/${timeframe}: ${error instanceof Error ? error.message : 'Unknown error'}`;
          console.error(`Error scanning ${ticker} on ${timeframe}:`, error);
          errorCount++;
          errorMessages.push(errorMsg);
        }

        scanned++;
        await storage.updateScanProgress(scanned, alertsCreated);
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    }

    await storage.decrementScansRemaining();
    
    const nextScan = getNextScheduledScan();
    await storage.completeScan(alertsCreated, nextScan);

    const scanSummary: ScanSummary = {
      id: generateScanId(),
      timestamp: new Date(),
      scanType: 'FULL_UNIVERSE',
      symbolsEvaluated: scanned,
      rejectedRegime: rejectedCount,
      rejectedStructure: 0,
      rejectedVolatility: 0,
      addedToWatchlist: watchlistAdded,
      alertsGenerated: alertsCreated,
      errors: errorCount,
      errorMessages,
      symbolSummaries,
      durationMs: Date.now() - startTime,
    };

    storeSummary(scanSummary);
    logScanSummary(scanSummary);

    console.log(`Full scan complete: ${alertsCreated} alerts, ${watchlistAdded} watchlist items`);
    return { alertsCreated, watchlistAdded };

  } catch (error) {
    console.error("Full scan error:", error);
    await storage.failScan(error instanceof Error ? error.message : 'Unknown error');
    
    errorMessages.push(error instanceof Error ? error.message : 'Unknown error');
    errorCount++;
    
    const scanSummary: ScanSummary = {
      id: generateScanId(),
      timestamp: new Date(),
      scanType: 'FULL_UNIVERSE',
      symbolsEvaluated: symbolSummaries.length,
      rejectedRegime: rejectedCount,
      rejectedStructure: 0,
      rejectedVolatility: 0,
      addedToWatchlist: symbolSummaries.filter(s => s.outcome === 'WATCHLIST').length,
      alertsGenerated: symbolSummaries.filter(s => s.outcome === 'ALERT').length,
      errors: errorCount,
      errorMessages,
      symbolSummaries,
      durationMs: Date.now() - startTime,
    };
    storeSummary(scanSummary);
    logScanSummary(scanSummary);
    
    return { alertsCreated: 0, watchlistAdded: 0 };
  } finally {
    isScanning = false;
  }
}

export async function runWatchlistScan(): Promise<{ alertsCreated: number; updated: number }> {
  if (isScanning) {
    console.log("Scan already in progress, skipping watchlist scan...");
    return { alertsCreated: 0, updated: 0 };
  }

  isScanning = true;
  const startTime = Date.now();
  const watchlist = await storage.getActiveWatchlist();
  
  if (watchlist.length === 0) {
    isScanning = false;
    return { alertsCreated: 0, updated: 0 };
  }

  console.log(`Starting watchlist scan: ${watchlist.length} items`);

  const symbolSummaries: SymbolSummary[] = [];
  let rejectedCount = 0;
  let errorCount = 0;
  const errorMessages: string[] = [];

  try {
    await storage.startScan('watchlist_only', watchlist.length);

    const todayAlerts = await storage.getTodayAlertCount();
    const remainingAlertSlots = Math.max(0, DAILY_ALERT_LIMIT - todayAlerts);

    let alertsCreated = 0;
    let updated = 0;

    for (let i = 0; i < watchlist.length; i++) {
      const item = watchlist[i];
      
      try {
        const result = await scanTickerWithDualAI(item.ticker, item.timeframe);

        if (result === null) {
          rejectedCount++;
          symbolSummaries.push({
            symbol: item.ticker,
            timeframe: item.timeframe,
            indicators: [],
            outcome: 'REJECTED',
            reason: 'Failed regime/structure validation',
          });
        } else if (result.alert) {
          if (alertsCreated < remainingAlertSlots) {
            await storage.createAlert(result.alert);
            alertsCreated++;
            await storage.updateWatchlistItem(item.id, { status: 'ready' });
            
            symbolSummaries.push({
              symbol: item.ticker,
              timeframe: item.timeframe,
              indicators: result.alert.indicatorsUsed || [],
              outcome: 'ALERT',
              reason: 'Setup triggered from watchlist',
              aiPeerReview: {
                originatingAI: result.originatingAI === 'openai' ? 'OpenAI' : 'Grok',
                reviewingAI: result.originatingAI === 'openai' ? 'Grok' : 'OpenAI',
                agreement: result.alert.ai2Agreement,
                commentary: result.alert.ai2Commentary || 'No commentary',
              },
            });
          } else {
            symbolSummaries.push({
              symbol: item.ticker,
              timeframe: item.timeframe,
              indicators: result.alert.indicatorsUsed || [],
              outcome: 'WATCHLIST',
              reason: 'Alert identified but daily limit reached',
              aiPeerReview: {
                originatingAI: result.originatingAI === 'openai' ? 'OpenAI' : 'Grok',
                reviewingAI: result.originatingAI === 'openai' ? 'Grok' : 'OpenAI',
                agreement: result.alert.ai2Agreement,
                commentary: result.alert.ai2Commentary || 'No commentary',
              },
            });
          }
        } else if (result.watchlistItem) {
          await storage.updateWatchlistItem(item.id, {
            proximityToTrigger: result.watchlistItem.proximityToTrigger,
            lastScanned: new Date(),
          });
          updated++;
          
          symbolSummaries.push({
            symbol: item.ticker,
            timeframe: item.timeframe,
            indicators: result.watchlistItem.indicatorsForming || [],
            outcome: 'WATCHLIST',
            reason: 'Still forming, updated proximity',
          });
        }
      } catch (error) {
        const errorMsg = `${item.ticker}/${item.timeframe}: ${error instanceof Error ? error.message : 'Unknown error'}`;
        console.error(`Error scanning watchlist item ${item.ticker}:`, error);
        errorCount++;
        errorMessages.push(errorMsg);
      }

      await storage.updateScanProgress(i + 1, alertsCreated);
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    const nextScan = new Date(Date.now() + 60 * 60 * 1000);
    await storage.completeScan(alertsCreated, nextScan);

    const scanSummary: ScanSummary = {
      id: generateScanId(),
      timestamp: new Date(),
      scanType: 'WATCHLIST_ONLY',
      symbolsEvaluated: watchlist.length,
      rejectedRegime: rejectedCount,
      rejectedStructure: 0,
      rejectedVolatility: 0,
      addedToWatchlist: 0,
      alertsGenerated: alertsCreated,
      errors: errorCount,
      errorMessages,
      symbolSummaries,
      durationMs: Date.now() - startTime,
    };

    storeSummary(scanSummary);
    logScanSummary(scanSummary);

    console.log(`Watchlist scan complete: ${alertsCreated} alerts, ${updated} updated`);
    return { alertsCreated, updated };

  } catch (error) {
    console.error("Watchlist scan error:", error);
    await storage.failScan(error instanceof Error ? error.message : 'Unknown error');
    
    errorMessages.push(error instanceof Error ? error.message : 'Unknown error');
    errorCount++;
    
    const scanSummary: ScanSummary = {
      id: generateScanId(),
      timestamp: new Date(),
      scanType: 'WATCHLIST_ONLY',
      symbolsEvaluated: symbolSummaries.length,
      rejectedRegime: rejectedCount,
      rejectedStructure: 0,
      rejectedVolatility: 0,
      addedToWatchlist: 0,
      alertsGenerated: symbolSummaries.filter(s => s.outcome === 'ALERT').length,
      errors: errorCount,
      errorMessages,
      symbolSummaries,
      durationMs: Date.now() - startTime,
    };
    storeSummary(scanSummary);
    logScanSummary(scanSummary);
    
    return { alertsCreated: 0, updated: 0 };
  } finally {
    isScanning = false;
  }
}

export function initializeScheduler(): void {
  cron.schedule('30 10 * * 1-5', () => {
    console.log('Running scheduled 10:30 AM ET scan');
    runFullScan();
  }, {
    timezone: "America/New_York"
  });

  cron.schedule('0 13 * * 1-5', () => {
    console.log('Running scheduled 1:00 PM ET scan');
    runFullScan();
  }, {
    timezone: "America/New_York"
  });

  cron.schedule('30 15 * * 1-5', () => {
    console.log('Running scheduled 3:30 PM ET scan');
    runFullScan();
  }, {
    timezone: "America/New_York"
  });

  cron.schedule('0 * * * 1-5', () => {
    console.log('Running hourly watchlist scan');
    runWatchlistScan();
  }, {
    timezone: "America/New_York"
  });

  console.log('Scheduler initialized with:');
  console.log('- Full scans at 10:30 AM, 1:00 PM, 3:30 PM ET (weekdays)');
  console.log('- Watchlist scans hourly (weekdays)');
}

export function getScanningStatus(): boolean {
  return isScanning;
}
