import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, real, boolean, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Trade Alert - represents a complete trade setup from dual-AI analysis
export const tradeAlerts = pgTable("trade_alerts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticker: text("ticker").notNull(),
  timeframe: text("timeframe").notNull(), // 'daily', '4h', '1h'
  direction: text("direction").notNull(), // 'long', 'short'
  entryPrice: real("entry_price").notNull(),
  entryRangeHigh: real("entry_range_high"),
  entryRangeLow: real("entry_range_low"),
  stopLoss: real("stop_loss").notNull(),
  takeProfit1: real("take_profit_1").notNull(),
  takeProfit2: real("take_profit_2"),
  takeProfit3: real("take_profit_3"),
  riskRewardRatio: real("risk_reward_ratio").notNull(),
  originatingAI: text("originating_ai").notNull(), // 'openai' or 'grok'
  ai1Rationale: text("ai1_rationale").notNull(),
  ai2Commentary: text("ai2_commentary").notNull(),
  ai2Agreement: boolean("ai2_agreement").notNull(), // true = agrees, false = disagrees
  indicatorsUsed: text("indicators_used").array().notNull(),
  additionalTimeframes: text("additional_timeframes").array(),
  risks: text("risks").array(),
  confidence: text("confidence").notNull(), // 'high', 'medium', 'low'
  priority: integer("priority").notNull(), // 1-5, lower is higher priority
  createdAt: timestamp("created_at").defaultNow().notNull(),
  status: text("status").notNull().default("active"), // 'active', 'expired', 'triggered'
  setupArchetypes: text("setup_archetypes").array(), // AI-only metadata for learning: 'trend_pullback', 'break_and_retest', etc.
  archetypeRationale: text("archetype_rationale"), // AI explanation of why archetype applies
  marketRegime: text("market_regime"), // AI-only metadata: 'trending', 'ranging', 'transitional', 'volatility_compression', 'volatility_expansion'
  invalidationLevel: real("invalidation_level"), // Price level where setup is invalidated
  invalidationType: text("invalidation_type"), // 'structure_break', 'ema_failure', 'volatility_failure', 'regime_change'
  invalidationReason: text("invalidation_reason"), // Explicit explanation of invalidation logic
});

export const insertTradeAlertSchema = createInsertSchema(tradeAlerts).omit({
  id: true,
  createdAt: true,
});

export type InsertTradeAlert = z.infer<typeof insertTradeAlertSchema>;
export type TradeAlert = typeof tradeAlerts.$inferSelect;

// Watchlist Item - forming setups being monitored
export const watchlistItems = pgTable("watchlist_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticker: text("ticker").notNull(),
  timeframe: text("timeframe").notNull(),
  direction: text("direction").notNull(),
  potentialEntry: real("potential_entry"),
  setupDescription: text("setup_description").notNull(),
  originatingAI: text("originating_ai").notNull(),
  indicatorsForming: text("indicators_forming").array().notNull(),
  scansRemaining: integer("scans_remaining").notNull().default(3), // expires after 3 full scans
  lastScanned: timestamp("last_scanned").defaultNow().notNull(),
  addedAt: timestamp("added_at").defaultNow().notNull(),
  status: text("status").notNull().default("forming"), // 'forming', 'ready', 'invalidated', 'expired'
  proximityToTrigger: text("proximity_to_trigger"), // 'close', 'moderate', 'far'
  marketRegime: text("market_regime"), // AI-only metadata: 'trending', 'ranging', 'transitional', 'volatility_compression', 'volatility_expansion'
});

export const insertWatchlistItemSchema = createInsertSchema(watchlistItems).omit({
  id: true,
  addedAt: true,
  lastScanned: true,
});

export type InsertWatchlistItem = z.infer<typeof insertWatchlistItemSchema>;
export type WatchlistItem = typeof watchlistItems.$inferSelect;

// Scan Status - tracks scanning state
export const scanStatus = pgTable("scan_status", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  scanType: text("scan_type").notNull(), // 'full_universe', 'watchlist_only'
  status: text("status").notNull(), // 'idle', 'scanning', 'completed', 'error'
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  tickersScanned: integer("tickers_scanned").default(0),
  totalTickers: integer("total_tickers").default(0),
  alertsGenerated: integer("alerts_generated").default(0),
  nextScheduledScan: timestamp("next_scheduled_scan"),
  errorMessage: text("error_message"),
});

export const insertScanStatusSchema = createInsertSchema(scanStatus).omit({
  id: true,
});

export type InsertScanStatus = z.infer<typeof insertScanStatusSchema>;
export type ScanStatus = typeof scanStatus.$inferSelect;

// Trade Outcome - logs actual trade results for performance tracking
export const tradeOutcomes = pgTable("trade_outcomes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  alertId: varchar("alert_id").notNull().references(() => tradeAlerts.id),
  outcome: text("outcome").notNull(), // 'sl_hit', 'tp1_hit', 'tp2_hit', 'tp3_hit', 'manual_exit', 'expired'
  exitPrice: real("exit_price"),
  profitLossPercent: real("profit_loss_percent"),
  notes: text("notes"),
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
});

export const insertTradeOutcomeSchema = createInsertSchema(tradeOutcomes).omit({
  id: true,
  recordedAt: true,
});

export type InsertTradeOutcome = z.infer<typeof insertTradeOutcomeSchema>;
export type TradeOutcome = typeof tradeOutcomes.$inferSelect;

// Keep users table for future auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Notification Settings - email notification preferences
export const notificationSettings = pgTable("notification_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email"),
  emailEnabled: boolean("email_enabled").default(false).notNull(),
  highConfidenceOnly: boolean("high_confidence_only").default(true).notNull(),
  includeWatchlistReady: boolean("include_watchlist_ready").default(false).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertNotificationSettingsSchema = createInsertSchema(notificationSettings).omit({
  id: true,
  updatedAt: true,
});

export type InsertNotificationSettings = z.infer<typeof insertNotificationSettingsSchema>;
export type NotificationSettings = typeof notificationSettings.$inferSelect;

// Frontend-only types for UI state
export interface ScanStatusDisplay {
  isScanning: boolean;
  scanType: 'full_universe' | 'watchlist_only' | null;
  progress: number; // 0-100
  tickersScanned: number;
  totalTickers: number;
  nextScanTime: Date | null;
  lastScanTime: Date | null;
}

export interface AlertFilters {
  direction?: 'long' | 'short' | 'all';
  timeframe?: 'daily' | '4h' | '1h' | 'all';
  agreement?: boolean | 'all';
  originatingAI?: 'openai' | 'grok' | 'all';
}
