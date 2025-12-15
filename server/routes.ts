import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { runFullScan, runWatchlistScan, initializeScheduler, getScanningStatus } from "./scheduler";
import { insertTradeAlertSchema, insertTradeOutcomeSchema, insertNotificationSettingsSchema } from "@shared/schema";
import { runValidationScan } from "./validation-scan";
import { getSummaries, getLatestSummary, formatScanSummary } from "./execution-summary";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  initializeScheduler();

  app.get("/api/alerts", async (req: Request, res: Response) => {
    try {
      const status = req.query.status as string | undefined;
      
      let alerts;
      if (status === 'active') {
        alerts = await storage.getActiveAlerts();
      } else {
        alerts = await storage.getAlerts();
      }
      
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching alerts:", error);
      res.status(500).json({ error: "Failed to fetch alerts" });
    }
  });

  app.get("/api/alerts/history", async (req: Request, res: Response) => {
    try {
      const alerts = await storage.getClosedAlerts();
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching alert history:", error);
      res.status(500).json({ error: "Failed to fetch alert history" });
    }
  });

  app.get("/api/alerts/:id", async (req: Request, res: Response) => {
    try {
      const alert = await storage.getAlertById(req.params.id);
      if (!alert) {
        return res.status(404).json({ error: "Alert not found" });
      }
      res.json(alert);
    } catch (error) {
      console.error("Error fetching alert:", error);
      res.status(500).json({ error: "Failed to fetch alert" });
    }
  });

  app.post("/api/alerts", async (req: Request, res: Response) => {
    try {
      const parsed = insertTradeAlertSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid alert data", details: parsed.error.errors });
      }
      
      const alert = await storage.createAlert(parsed.data);
      res.status(201).json(alert);
    } catch (error) {
      console.error("Error creating alert:", error);
      res.status(500).json({ error: "Failed to create alert" });
    }
  });

  app.patch("/api/alerts/:id/status", async (req: Request, res: Response) => {
    try {
      const { status } = req.body;
      if (!['active', 'expired', 'triggered', 'closed'].includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }
      
      const alert = await storage.updateAlertStatus(req.params.id, status);
      if (!alert) {
        return res.status(404).json({ error: "Alert not found" });
      }
      res.json(alert);
    } catch (error) {
      console.error("Error updating alert status:", error);
      res.status(500).json({ error: "Failed to update alert status" });
    }
  });

  app.get("/api/watchlist", async (req: Request, res: Response) => {
    try {
      const activeOnly = req.query.active === 'true';
      
      const watchlist = activeOnly 
        ? await storage.getActiveWatchlist()
        : await storage.getWatchlist();
      
      res.json(watchlist);
    } catch (error) {
      console.error("Error fetching watchlist:", error);
      res.status(500).json({ error: "Failed to fetch watchlist" });
    }
  });

  app.get("/api/watchlist/:id", async (req: Request, res: Response) => {
    try {
      const item = await storage.getWatchlistItemById(req.params.id);
      if (!item) {
        return res.status(404).json({ error: "Watchlist item not found" });
      }
      res.json(item);
    } catch (error) {
      console.error("Error fetching watchlist item:", error);
      res.status(500).json({ error: "Failed to fetch watchlist item" });
    }
  });

  app.delete("/api/watchlist/:id", async (req: Request, res: Response) => {
    try {
      const success = await storage.removeWatchlistItem(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Watchlist item not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error removing watchlist item:", error);
      res.status(500).json({ error: "Failed to remove watchlist item" });
    }
  });

  app.get("/api/scan-status", async (req: Request, res: Response) => {
    try {
      const status = await storage.getScanStatusDisplay();
      res.json(status);
    } catch (error) {
      console.error("Error fetching scan status:", error);
      res.status(500).json({ error: "Failed to fetch scan status" });
    }
  });

  app.post("/api/scan/trigger", async (req: Request, res: Response) => {
    try {
      const { scanType = 'full_universe' } = req.body;
      
      if (getScanningStatus()) {
        return res.status(409).json({ error: "Scan already in progress" });
      }

      res.json({ message: "Scan started", scanType });

      if (scanType === 'watchlist_only') {
        runWatchlistScan().catch(console.error);
      } else {
        runFullScan().catch(console.error);
      }
    } catch (error) {
      console.error("Error triggering scan:", error);
      res.status(500).json({ error: "Failed to trigger scan" });
    }
  });

  app.post("/api/scan/validate", async (req: Request, res: Response) => {
    try {
      console.log("Starting validation scan...");
      const result = await runValidationScan();
      res.json(result);
    } catch (error: any) {
      console.error("Validation scan error:", error);
      res.status(500).json({ error: "Validation scan failed", details: error.message });
    }
  });

  app.get("/api/execution-summaries", async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const format = req.query.format as string;
      const summaries = getSummaries(limit);
      
      if (format === 'text') {
        const textOutput = summaries.map(s => formatScanSummary(s)).join('\n\n---\n\n');
        res.type('text/plain').send(textOutput);
      } else {
        res.json({
          count: summaries.length,
          summaries,
        });
      }
    } catch (error) {
      console.error("Error fetching execution summaries:", error);
      res.status(500).json({ error: "Failed to fetch execution summaries" });
    }
  });

  app.get("/api/execution-summaries/latest", async (req: Request, res: Response) => {
    try {
      const latest = getLatestSummary();
      if (!latest) {
        return res.status(404).json({ error: "No execution summaries available" });
      }
      
      const format = req.query.format as string;
      if (format === 'text') {
        res.type('text/plain').send(formatScanSummary(latest));
      } else {
        res.json(latest);
      }
    } catch (error) {
      console.error("Error fetching latest execution summary:", error);
      res.status(500).json({ error: "Failed to fetch latest execution summary" });
    }
  });

  app.get("/api/stats", async (req: Request, res: Response) => {
    try {
      const alerts = await storage.getAlerts();
      const activeAlerts = await storage.getActiveAlerts();
      const watchlist = await storage.getActiveWatchlist();
      const todayCount = await storage.getTodayAlertCount();
      const scanStatus = await storage.getScanStatusDisplay();

      res.json({
        totalAlerts: alerts.length,
        activeAlerts: activeAlerts.length,
        watchlistItems: watchlist.length,
        todayAlertCount: todayCount,
        alertsRemaining: Math.max(0, 5 - todayCount),
        isScanning: scanStatus.isScanning,
        nextScanTime: scanStatus.nextScanTime,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  app.get("/api/outcomes", async (req: Request, res: Response) => {
    try {
      const outcomes = await storage.getAllOutcomes();
      res.json(outcomes);
    } catch (error) {
      console.error("Error fetching outcomes:", error);
      res.status(500).json({ error: "Failed to fetch outcomes" });
    }
  });

  app.get("/api/alerts/:id/outcomes", async (req: Request, res: Response) => {
    try {
      const outcomes = await storage.getOutcomesByAlertId(req.params.id);
      res.json(outcomes);
    } catch (error) {
      console.error("Error fetching outcomes:", error);
      res.status(500).json({ error: "Failed to fetch outcomes" });
    }
  });

  app.post("/api/outcomes", async (req: Request, res: Response) => {
    try {
      const parsed = insertTradeOutcomeSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid outcome data", details: parsed.error.errors });
      }
      
      const alert = await storage.getAlertById(parsed.data.alertId);
      if (!alert) {
        return res.status(404).json({ error: "Alert not found" });
      }
      
      const outcome = await storage.createOutcome(parsed.data);
      res.status(201).json(outcome);
    } catch (error) {
      console.error("Error creating outcome:", error);
      res.status(500).json({ error: "Failed to create outcome" });
    }
  });

  app.get("/api/analytics", async (req: Request, res: Response) => {
    try {
      const outcomes = await storage.getAllOutcomes();
      const alerts = await storage.getAlerts();
      
      const alertMap = new Map(alerts.map(a => [a.id, a]));
      
      const outcomesWithAlerts = outcomes.map(o => ({
        ...o,
        alert: alertMap.get(o.alertId)
      })).filter(o => o.alert);

      const totalTrades = outcomesWithAlerts.length;
      const wins = outcomesWithAlerts.filter(o => 
        ['tp1_hit', 'tp2_hit', 'tp3_hit'].includes(o.outcome) || 
        (o.profitLossPercent && o.profitLossPercent > 0)
      ).length;
      const losses = outcomesWithAlerts.filter(o => 
        o.outcome === 'sl_hit' || 
        (o.profitLossPercent && o.profitLossPercent < 0)
      ).length;
      
      const winRate = totalTrades > 0 ? (wins / totalTrades) * 100 : 0;
      const avgPnL = outcomesWithAlerts.length > 0 
        ? outcomesWithAlerts.reduce((sum, o) => sum + (o.profitLossPercent || 0), 0) / outcomesWithAlerts.length
        : 0;

      const openaiTrades = outcomesWithAlerts.filter(o => o.alert?.originatingAI === 'openai');
      const grokTrades = outcomesWithAlerts.filter(o => o.alert?.originatingAI === 'grok');
      
      const openaiWins = openaiTrades.filter(o => 
        ['tp1_hit', 'tp2_hit', 'tp3_hit'].includes(o.outcome) || (o.profitLossPercent && o.profitLossPercent > 0)
      ).length;
      const grokWins = grokTrades.filter(o => 
        ['tp1_hit', 'tp2_hit', 'tp3_hit'].includes(o.outcome) || (o.profitLossPercent && o.profitLossPercent > 0)
      ).length;

      const aiPerformance = [
        { 
          ai: 'OpenAI', 
          trades: openaiTrades.length, 
          wins: openaiWins, 
          winRate: openaiTrades.length > 0 ? (openaiWins / openaiTrades.length) * 100 : 0,
          avgPnL: openaiTrades.length > 0 
            ? openaiTrades.reduce((sum, o) => sum + (o.profitLossPercent || 0), 0) / openaiTrades.length 
            : 0
        },
        { 
          ai: 'Grok', 
          trades: grokTrades.length, 
          wins: grokWins, 
          winRate: grokTrades.length > 0 ? (grokWins / grokTrades.length) * 100 : 0,
          avgPnL: grokTrades.length > 0 
            ? grokTrades.reduce((sum, o) => sum + (o.profitLossPercent || 0), 0) / grokTrades.length 
            : 0
        }
      ];

      const indicatorStats: Record<string, { trades: number; wins: number; avgPnL: number }> = {};
      outcomesWithAlerts.forEach(o => {
        const indicators = o.alert?.indicatorsUsed || [];
        const isWin = ['tp1_hit', 'tp2_hit', 'tp3_hit'].includes(o.outcome) || (o.profitLossPercent && o.profitLossPercent > 0);
        indicators.forEach(ind => {
          if (!indicatorStats[ind]) {
            indicatorStats[ind] = { trades: 0, wins: 0, avgPnL: 0 };
          }
          indicatorStats[ind].trades++;
          if (isWin) indicatorStats[ind].wins++;
          indicatorStats[ind].avgPnL += o.profitLossPercent || 0;
        });
      });

      const indicatorPerformance = Object.entries(indicatorStats).map(([indicator, stats]) => ({
        indicator,
        trades: stats.trades,
        wins: stats.wins,
        winRate: stats.trades > 0 ? (stats.wins / stats.trades) * 100 : 0,
        avgPnL: stats.trades > 0 ? stats.avgPnL / stats.trades : 0
      })).sort((a, b) => b.winRate - a.winRate);

      const outcomeDistribution = [
        { outcome: 'TP1 Hit', count: outcomesWithAlerts.filter(o => o.outcome === 'tp1_hit').length },
        { outcome: 'TP2 Hit', count: outcomesWithAlerts.filter(o => o.outcome === 'tp2_hit').length },
        { outcome: 'TP3 Hit', count: outcomesWithAlerts.filter(o => o.outcome === 'tp3_hit').length },
        { outcome: 'Stop Loss', count: outcomesWithAlerts.filter(o => o.outcome === 'sl_hit').length },
        { outcome: 'Manual Exit', count: outcomesWithAlerts.filter(o => o.outcome === 'manual_exit').length },
        { outcome: 'Expired', count: outcomesWithAlerts.filter(o => o.outcome === 'expired').length },
      ].filter(d => d.count > 0);

      res.json({
        summary: {
          totalTrades,
          wins,
          losses,
          winRate: Math.round(winRate * 10) / 10,
          avgPnL: Math.round(avgPnL * 100) / 100
        },
        aiPerformance,
        indicatorPerformance,
        outcomeDistribution
      });
    } catch (error) {
      console.error("Error fetching analytics:", error);
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  app.get("/api/notification-settings", async (req: Request, res: Response) => {
    try {
      const settings = await storage.getNotificationSettings();
      res.json(settings || { 
        email: null, 
        emailEnabled: false, 
        highConfidenceOnly: true, 
        includeWatchlistReady: false 
      });
    } catch (error) {
      console.error("Error fetching notification settings:", error);
      res.status(500).json({ error: "Failed to fetch notification settings" });
    }
  });

  app.post("/api/notification-settings", async (req: Request, res: Response) => {
    try {
      const parsed = insertNotificationSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid settings data", details: parsed.error.errors });
      }
      
      const settings = await storage.updateNotificationSettings(parsed.data);
      res.json(settings);
    } catch (error) {
      console.error("Error updating notification settings:", error);
      res.status(500).json({ error: "Failed to update notification settings" });
    }
  });

  return httpServer;
}
