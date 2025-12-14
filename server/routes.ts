import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { runFullScan, runWatchlistScan, initializeScheduler, getScanningStatus } from "./scheduler";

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

  app.patch("/api/alerts/:id/status", async (req: Request, res: Response) => {
    try {
      const { status } = req.body;
      if (!['active', 'expired', 'triggered'].includes(status)) {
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

  return httpServer;
}
