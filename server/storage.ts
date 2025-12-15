import { 
  type User, type InsertUser,
  type TradeAlert, type InsertTradeAlert,
  type WatchlistItem, type InsertWatchlistItem,
  type ScanStatus, type InsertScanStatus,
  type ScanStatusDisplay,
  type TradeOutcome, type InsertTradeOutcome,
  type NotificationSettings, type InsertNotificationSettings,
  users, tradeAlerts, watchlistItems, scanStatus, tradeOutcomes, notificationSettings
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, gte, sql } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getAlerts(): Promise<TradeAlert[]>;
  getActiveAlerts(): Promise<TradeAlert[]>;
  getClosedAlerts(): Promise<TradeAlert[]>;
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
  
  getOutcomesByAlertId(alertId: string): Promise<TradeOutcome[]>;
  getAllOutcomes(): Promise<TradeOutcome[]>;
  createOutcome(outcome: InsertTradeOutcome): Promise<TradeOutcome>;
  
  getNotificationSettings(): Promise<NotificationSettings | undefined>;
  updateNotificationSettings(settings: InsertNotificationSettings): Promise<NotificationSettings>;
}

export class DatabaseStorage implements IStorage {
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
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getAlerts(): Promise<TradeAlert[]> {
    return await db.select().from(tradeAlerts).orderBy(desc(tradeAlerts.createdAt));
  }

  async getActiveAlerts(): Promise<TradeAlert[]> {
    return await db.select().from(tradeAlerts)
      .where(eq(tradeAlerts.status, 'active'))
      .orderBy(desc(tradeAlerts.createdAt));
  }

  async getClosedAlerts(): Promise<TradeAlert[]> {
    return await db.select().from(tradeAlerts)
      .where(or(
        eq(tradeAlerts.status, 'closed'),
        eq(tradeAlerts.status, 'expired'),
        eq(tradeAlerts.status, 'triggered')
      ))
      .orderBy(desc(tradeAlerts.createdAt));
  }

  async getAlertById(id: string): Promise<TradeAlert | undefined> {
    const [alert] = await db.select().from(tradeAlerts).where(eq(tradeAlerts.id, id));
    return alert || undefined;
  }

  async createAlert(insertAlert: InsertTradeAlert): Promise<TradeAlert> {
    const [alert] = await db.insert(tradeAlerts).values(insertAlert).returning();
    return alert;
  }

  async updateAlertStatus(id: string, status: string): Promise<TradeAlert | undefined> {
    const [updated] = await db.update(tradeAlerts)
      .set({ status })
      .where(eq(tradeAlerts.id, id))
      .returning();
    return updated || undefined;
  }

  async getRecentAlertByTicker(ticker: string, timeframe: string): Promise<TradeAlert | undefined> {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [alert] = await db.select().from(tradeAlerts)
      .where(and(
        eq(tradeAlerts.ticker, ticker),
        eq(tradeAlerts.timeframe, timeframe),
        eq(tradeAlerts.status, 'active'),
        gte(tradeAlerts.createdAt, oneDayAgo)
      ))
      .limit(1);
    return alert || undefined;
  }

  async getTodayAlertCount(): Promise<number> {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const result = await db.select({ count: sql<number>`count(*)::int` })
      .from(tradeAlerts)
      .where(gte(tradeAlerts.createdAt, startOfDay));
    return result[0]?.count || 0;
  }

  async getWatchlist(): Promise<WatchlistItem[]> {
    return await db.select().from(watchlistItems).orderBy(desc(watchlistItems.addedAt));
  }

  async getActiveWatchlist(): Promise<WatchlistItem[]> {
    return await db.select().from(watchlistItems)
      .where(or(
        eq(watchlistItems.status, 'forming'),
        eq(watchlistItems.status, 'ready')
      ))
      .orderBy(desc(watchlistItems.addedAt));
  }

  async getWatchlistItemById(id: string): Promise<WatchlistItem | undefined> {
    const [item] = await db.select().from(watchlistItems).where(eq(watchlistItems.id, id));
    return item || undefined;
  }

  async getWatchlistItemByTicker(ticker: string, timeframe: string): Promise<WatchlistItem | undefined> {
    const [item] = await db.select().from(watchlistItems)
      .where(and(
        eq(watchlistItems.ticker, ticker),
        eq(watchlistItems.timeframe, timeframe),
        or(
          eq(watchlistItems.status, 'forming'),
          eq(watchlistItems.status, 'ready')
        )
      ))
      .limit(1);
    return item || undefined;
  }

  async createWatchlistItem(insertItem: InsertWatchlistItem): Promise<WatchlistItem> {
    const [item] = await db.insert(watchlistItems).values(insertItem).returning();
    return item;
  }

  async updateWatchlistItem(id: string, updates: Partial<WatchlistItem>): Promise<WatchlistItem | undefined> {
    const [updated] = await db.update(watchlistItems)
      .set(updates)
      .where(eq(watchlistItems.id, id))
      .returning();
    return updated || undefined;
  }

  async removeWatchlistItem(id: string): Promise<boolean> {
    const result = await db.delete(watchlistItems).where(eq(watchlistItems.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async decrementScansRemaining(): Promise<void> {
    await db.update(watchlistItems)
      .set({ 
        scansRemaining: sql`${watchlistItems.scansRemaining} - 1`,
        status: sql`CASE WHEN ${watchlistItems.scansRemaining} <= 1 THEN 'expired' ELSE ${watchlistItems.status} END`
      })
      .where(and(
        eq(watchlistItems.status, 'forming'),
        sql`${watchlistItems.scansRemaining} > 0`
      ));
  }

  async getScanStatus(): Promise<ScanStatus | undefined> {
    const [status] = await db.select().from(scanStatus).limit(1);
    if (!status) {
      const [newStatus] = await db.insert(scanStatus).values({
        scanType: 'full_universe',
        status: 'idle',
        tickersScanned: 0,
        totalTickers: 0,
        alertsGenerated: 0,
        nextScheduledScan: this.getNextScheduledScan(),
      }).returning();
      return newStatus;
    }
    return status;
  }

  async getScanStatusDisplay(): Promise<ScanStatusDisplay> {
    const s = await this.getScanStatus();
    if (!s) {
      return {
        isScanning: false,
        scanType: null,
        progress: 0,
        tickersScanned: 0,
        totalTickers: 0,
        nextScanTime: null,
        lastScanTime: null,
      };
    }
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
    const current = await this.getScanStatus();
    const [updated] = await db.update(scanStatus)
      .set(updates)
      .where(eq(scanStatus.id, current!.id))
      .returning();
    return updated;
  }

  async startScan(scanType: 'full_universe' | 'watchlist_only', totalTickers: number): Promise<ScanStatus> {
    return await this.updateScanStatus({
      scanType,
      status: 'scanning',
      startedAt: new Date(),
      completedAt: null,
      tickersScanned: 0,
      totalTickers,
      alertsGenerated: 0,
      errorMessage: null,
    });
  }

  async updateScanProgress(tickersScanned: number, alertsGenerated?: number): Promise<ScanStatus> {
    const current = await this.getScanStatus();
    return await this.updateScanStatus({
      tickersScanned,
      alertsGenerated: alertsGenerated ?? current!.alertsGenerated,
    });
  }

  async completeScan(alertsGenerated: number, nextScan: Date): Promise<ScanStatus> {
    return await this.updateScanStatus({
      status: 'completed',
      completedAt: new Date(),
      alertsGenerated,
      nextScheduledScan: nextScan,
    });
  }

  async failScan(errorMessage: string): Promise<ScanStatus> {
    return await this.updateScanStatus({
      status: 'error',
      completedAt: new Date(),
      errorMessage,
    });
  }

  async getOutcomesByAlertId(alertId: string): Promise<TradeOutcome[]> {
    return await db.select().from(tradeOutcomes)
      .where(eq(tradeOutcomes.alertId, alertId))
      .orderBy(desc(tradeOutcomes.recordedAt));
  }

  async getAllOutcomes(): Promise<TradeOutcome[]> {
    return await db.select().from(tradeOutcomes)
      .orderBy(desc(tradeOutcomes.recordedAt));
  }

  async createOutcome(insertOutcome: InsertTradeOutcome): Promise<TradeOutcome> {
    const [outcome] = await db.insert(tradeOutcomes).values(insertOutcome).returning();
    await this.updateAlertStatus(insertOutcome.alertId, 'closed');
    return outcome;
  }

  async getNotificationSettings(): Promise<NotificationSettings | undefined> {
    const [settings] = await db.select().from(notificationSettings).limit(1);
    return settings || undefined;
  }

  async updateNotificationSettings(settings: InsertNotificationSettings): Promise<NotificationSettings> {
    const existing = await this.getNotificationSettings();
    if (existing) {
      const [updated] = await db.update(notificationSettings)
        .set({ ...settings, updatedAt: new Date() })
        .where(eq(notificationSettings.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(notificationSettings).values(settings).returning();
      return created;
    }
  }
}

export const storage = new DatabaseStorage();
