import { 
  type User, type InsertUser,
  type TradeAlert, type InsertTradeAlert,
  type WatchlistItem, type InsertWatchlistItem,
  type ScanStatus, type InsertScanStatus,
  type ScanStatusDisplay
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getAlerts(): Promise<TradeAlert[]>;
  getActiveAlerts(): Promise<TradeAlert[]>;
  getAlertById(id: string): Promise<TradeAlert | undefined>;
  createAlert(alert: InsertTradeAlert): Promise<TradeAlert>;
  updateAlertStatus(id: string, status: string): Promise<TradeAlert | undefined>;
  getRecentAlertByTicker(ticker: string, timeframe: string): Promise<TradeAlert | undefined>;
  getTodayAlertCount(): Promise<number>;
  
  getWatchlist(): Promise<WatchlistItem[]>;
  getActiveWatchlist(): Promise<WatchlistItem[]>;
  getWatchlistItemById(id: string): Promise<WatchlistItem | undefined>;
  getWatchlistItemByTicker(ticker: string, timeframe: string): Promise<WatchlistItem | undefined>;
  createWatchlistItem(item: InsertWatchlistItem): Promise<WatchlistItem>;
  updateWatchlistItem(id: string, updates: Partial<WatchlistItem>): Promise<WatchlistItem | undefined>;
  removeWatchlistItem(id: string): Promise<boolean>;
  decrementScansRemaining(): Promise<void>;
  
  getScanStatus(): Promise<ScanStatus | undefined>;
  getScanStatusDisplay(): Promise<ScanStatusDisplay>;
  updateScanStatus(updates: Partial<ScanStatus>): Promise<ScanStatus>;
  startScan(scanType: 'full_universe' | 'watchlist_only', totalTickers: number): Promise<ScanStatus>;
  updateScanProgress(tickersScanned: number, alertsGenerated?: number): Promise<ScanStatus>;
  completeScan(alertsGenerated: number, nextScan: Date): Promise<ScanStatus>;
  failScan(errorMessage: string): Promise<ScanStatus>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private alerts: Map<string, TradeAlert>;
  private watchlist: Map<string, WatchlistItem>;
  private currentScanStatus: ScanStatus;

  constructor() {
    this.users = new Map();
    this.alerts = new Map();
    this.watchlist = new Map();
    this.currentScanStatus = {
      id: randomUUID(),
      scanType: 'full_universe',
      status: 'idle',
      startedAt: null,
      completedAt: null,
      tickersScanned: 0,
      totalTickers: 0,
      alertsGenerated: 0,
      nextScheduledScan: this.getNextScheduledScan(),
      errorMessage: null,
    };
  }

  private getNextScheduledScan(): Date {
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

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getAlerts(): Promise<TradeAlert[]> {
    return Array.from(this.alerts.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getActiveAlerts(): Promise<TradeAlert[]> {
    return (await this.getAlerts()).filter(a => a.status === 'active');
  }

  async getAlertById(id: string): Promise<TradeAlert | undefined> {
    return this.alerts.get(id);
  }

  async createAlert(insertAlert: InsertTradeAlert): Promise<TradeAlert> {
    const id = randomUUID();
    const alert: TradeAlert = {
      ...insertAlert,
      id,
      createdAt: new Date(),
    };
    this.alerts.set(id, alert);
    return alert;
  }

  async updateAlertStatus(id: string, status: string): Promise<TradeAlert | undefined> {
    const alert = this.alerts.get(id);
    if (!alert) return undefined;
    const updated = { ...alert, status };
    this.alerts.set(id, updated);
    return updated;
  }

  async getRecentAlertByTicker(ticker: string, timeframe: string): Promise<TradeAlert | undefined> {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return Array.from(this.alerts.values()).find(
      a => a.ticker === ticker && 
           a.timeframe === timeframe && 
           new Date(a.createdAt) > oneDayAgo &&
           a.status === 'active'
    );
  }

  async getTodayAlertCount(): Promise<number> {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    return Array.from(this.alerts.values()).filter(
      a => new Date(a.createdAt) >= startOfDay
    ).length;
  }

  async getWatchlist(): Promise<WatchlistItem[]> {
    return Array.from(this.watchlist.values()).sort(
      (a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime()
    );
  }

  async getActiveWatchlist(): Promise<WatchlistItem[]> {
    return (await this.getWatchlist()).filter(
      w => w.status === 'forming' || w.status === 'ready'
    );
  }

  async getWatchlistItemById(id: string): Promise<WatchlistItem | undefined> {
    return this.watchlist.get(id);
  }

  async getWatchlistItemByTicker(ticker: string, timeframe: string): Promise<WatchlistItem | undefined> {
    return Array.from(this.watchlist.values()).find(
      w => w.ticker === ticker && w.timeframe === timeframe && 
           (w.status === 'forming' || w.status === 'ready')
    );
  }

  async createWatchlistItem(insertItem: InsertWatchlistItem): Promise<WatchlistItem> {
    const id = randomUUID();
    const item: WatchlistItem = {
      ...insertItem,
      id,
      addedAt: new Date(),
      lastScanned: new Date(),
    };
    this.watchlist.set(id, item);
    return item;
  }

  async updateWatchlistItem(id: string, updates: Partial<WatchlistItem>): Promise<WatchlistItem | undefined> {
    const item = this.watchlist.get(id);
    if (!item) return undefined;
    const updated = { ...item, ...updates };
    this.watchlist.set(id, updated);
    return updated;
  }

  async removeWatchlistItem(id: string): Promise<boolean> {
    return this.watchlist.delete(id);
  }

  async decrementScansRemaining(): Promise<void> {
    for (const [id, item] of this.watchlist.entries()) {
      if (item.status === 'forming' && item.scansRemaining > 0) {
        const newScans = item.scansRemaining - 1;
        if (newScans <= 0) {
          this.watchlist.set(id, { ...item, scansRemaining: 0, status: 'expired' });
        } else {
          this.watchlist.set(id, { ...item, scansRemaining: newScans });
        }
      }
    }
  }

  async getScanStatus(): Promise<ScanStatus | undefined> {
    return this.currentScanStatus;
  }

  async getScanStatusDisplay(): Promise<ScanStatusDisplay> {
    const s = this.currentScanStatus;
    return {
      isScanning: s.status === 'scanning',
      scanType: s.scanType as 'full_universe' | 'watchlist_only',
      progress: s.totalTickers ? Math.round((s.tickersScanned! / s.totalTickers) * 100) : 0,
      tickersScanned: s.tickersScanned || 0,
      totalTickers: s.totalTickers || 0,
      nextScanTime: s.nextScheduledScan,
      lastScanTime: s.completedAt,
    };
  }

  async updateScanStatus(updates: Partial<ScanStatus>): Promise<ScanStatus> {
    this.currentScanStatus = { ...this.currentScanStatus, ...updates };
    return this.currentScanStatus;
  }

  async startScan(scanType: 'full_universe' | 'watchlist_only', totalTickers: number): Promise<ScanStatus> {
    this.currentScanStatus = {
      ...this.currentScanStatus,
      scanType,
      status: 'scanning',
      startedAt: new Date(),
      completedAt: null,
      tickersScanned: 0,
      totalTickers,
      alertsGenerated: 0,
      errorMessage: null,
    };
    return this.currentScanStatus;
  }

  async updateScanProgress(tickersScanned: number, alertsGenerated?: number): Promise<ScanStatus> {
    this.currentScanStatus = {
      ...this.currentScanStatus,
      tickersScanned,
      alertsGenerated: alertsGenerated ?? this.currentScanStatus.alertsGenerated,
    };
    return this.currentScanStatus;
  }

  async completeScan(alertsGenerated: number, nextScan: Date): Promise<ScanStatus> {
    this.currentScanStatus = {
      ...this.currentScanStatus,
      status: 'completed',
      completedAt: new Date(),
      alertsGenerated,
      nextScheduledScan: nextScan,
    };
    return this.currentScanStatus;
  }

  async failScan(errorMessage: string): Promise<ScanStatus> {
    this.currentScanStatus = {
      ...this.currentScanStatus,
      status: 'error',
      completedAt: new Date(),
      errorMessage,
    };
    return this.currentScanStatus;
  }
}

export const storage = new MemStorage();
