import cron from "node-cron";
import { storage } from "./storage";
import { scanTickers, scanTickerWithDualAI } from "./ai-service";
import { getUniverseTickers } from "./technical-analysis";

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
  const tickers = getUniverseTickers();
  const timeframes = ['daily', '4h'];
  const totalScans = tickers.length * timeframes.length;

  console.log(`Starting full universe scan: ${tickers.length} tickers, ${timeframes.length} timeframes`);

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

          if (result?.alert && alertsCreated < remainingAlertSlots) {
            await storage.createAlert(result.alert);
            alertsCreated++;
            
            if (existingWatchlist) {
              await storage.updateWatchlistItem(existingWatchlist.id, { status: 'ready' });
            }
          }

          if (result?.watchlistItem && !existingWatchlist) {
            await storage.createWatchlistItem(result.watchlistItem);
            watchlistAdded++;
          } else if (result?.watchlistItem && existingWatchlist) {
            await storage.updateWatchlistItem(existingWatchlist.id, {
              proximityToTrigger: result.watchlistItem.proximityToTrigger,
              lastScanned: new Date(),
            });
          }
        } catch (error) {
          console.error(`Error scanning ${ticker} on ${timeframe}:`, error);
        }

        scanned++;
        await storage.updateScanProgress(scanned, alertsCreated);
        // Rate limiting is handled by polygon-client.ts - minimal delay for iteration
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    }

    await storage.decrementScansRemaining();
    
    const nextScan = getNextScheduledScan();
    await storage.completeScan(alertsCreated, nextScan);

    console.log(`Full scan complete: ${alertsCreated} alerts, ${watchlistAdded} watchlist items`);
    return { alertsCreated, watchlistAdded };

  } catch (error) {
    console.error("Full scan error:", error);
    await storage.failScan(error instanceof Error ? error.message : 'Unknown error');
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
  const watchlist = await storage.getActiveWatchlist();
  
  if (watchlist.length === 0) {
    isScanning = false;
    return { alertsCreated: 0, updated: 0 };
  }

  console.log(`Starting watchlist scan: ${watchlist.length} items`);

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

        if (result?.alert && alertsCreated < remainingAlertSlots) {
          await storage.createAlert(result.alert);
          alertsCreated++;
          await storage.updateWatchlistItem(item.id, { status: 'ready' });
        } else if (result?.watchlistItem) {
          await storage.updateWatchlistItem(item.id, {
            proximityToTrigger: result.watchlistItem.proximityToTrigger,
            lastScanned: new Date(),
          });
          updated++;
        }
      } catch (error) {
        console.error(`Error scanning watchlist item ${item.ticker}:`, error);
      }

      await storage.updateScanProgress(i + 1, alertsCreated);
      // Rate limiting is handled by polygon-client.ts - minimal delay for iteration
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    const nextScan = new Date(Date.now() + 60 * 60 * 1000);
    await storage.completeScan(alertsCreated, nextScan);

    console.log(`Watchlist scan complete: ${alertsCreated} alerts, ${updated} updated`);
    return { alertsCreated, updated };

  } catch (error) {
    console.error("Watchlist scan error:", error);
    await storage.failScan(error instanceof Error ? error.message : 'Unknown error');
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
