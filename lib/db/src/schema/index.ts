import { pgTable, text, boolean, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  username: text("username").primaryKey(),
  password: text("password").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
  isViewer: boolean("is_viewer").notNull().default(false),
  viewerGuildId: text("viewer_guild_id").notNull().default(""),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(usersTable);
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;

export const userConfigsTable = pgTable("user_configs", {
  username: text("username").primaryKey().references(() => usersTable.username, { onDelete: "cascade" }),
  userKey: text("user_key").notNull().default(""),
  theme: text("theme").notNull().default("kirito"),
});

export type UserConfig = typeof userConfigsTable.$inferSelect;

export const userBotSettingsTable = pgTable("user_bot_settings", {
  username: text("username").primaryKey().references(() => usersTable.username, { onDelete: "cascade" }),
  giroInterval: integer("giro_interval").notNull().default(40000),
  giroCommand: text("giro_command").notNull().default("$wa"),
  giroChannelConfigs: text("giro_channel_configs").notNull().default("[]"),
  klInterval: integer("kl_interval").notNull().default(65000),
  klNumber: integer("kl_number").notNull().default(12000),
  klDelayArlp: integer("kl_delay_arlp").notNull().default(1500),
  klDelayReenvio: integer("kl_delay_reenvio").notNull().default(1500),
  wishlist: text("wishlist").notNull().default(""),
  autoDk: boolean("auto_dk").notNull().default(true),
  kakeraTypes: text("kakera_types").notNull().default("kakera,kakeraY,kakeraO,kakeraR,kakeraW,kakeraP,kakeraB,kakeraT,kakeraG,kakeraL"),
  channelAutoClaim: text("channel_auto_claim").notNull().default(""),
  channelAutoGiro: text("channel_auto_giro").notNull().default(""),
  channelAutoKL: text("channel_auto_kl").notNull().default(""),
  channelAutoReact: text("channel_auto_react").notNull().default(""),
  channelAutoSphere: text("channel_auto_sphere").notNull().default(""),
  channelAutoSoul: text("channel_auto_soul").notNull().default(""),
  channelAutoSoulWish: text("channel_auto_soul_wish").notNull().default(""),
  autoSoulWishlist: text("auto_soul_wishlist").notNull().default(""),
  soulKeysThreshold: integer("soul_keys_threshold").notNull().default(5000),
  soulKeysBlacklist: text("soul_keys_blacklist").notNull().default(""),
});

export type UserBotSettings = typeof userBotSettingsTable.$inferSelect;

export const userBotStatusTable = pgTable("user_bot_status", {
  username: text("username").primaryKey().references(() => usersTable.username, { onDelete: "cascade" }),
  autoClaim: boolean("auto_claim").notNull().default(false),
  autoGiro: boolean("auto_giro").notNull().default(false),
  autoKL: boolean("auto_kl").notNull().default(false),
  autoReact: boolean("auto_react").notNull().default(false),
  autoSphere: boolean("auto_sphere").notNull().default(false),
  autoSoul: boolean("auto_soul").notNull().default(false),
});

export type UserBotStatus = typeof userBotStatusTable.$inferSelect;

export const serverClaimBlocksTable = pgTable("server_claim_blocks", {
  serverId: text("server_id").primaryKey(),
  label: text("label").notNull().default(""),
  blocked: boolean("blocked").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type ServerClaimBlock = typeof serverClaimBlocksTable.$inferSelect;
