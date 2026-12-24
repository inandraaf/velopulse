import {
  pgTable,
  uuid,
  text,
  numeric,
  integer,
  timestamp,
  boolean,
  pgEnum,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

// Enums
export const tripCycleStatusEnum = pgEnum("trip_cycle_status", ["active", "reset"]);
export const componentInstallationStatusEnum = pgEnum("component_installation_status", ["active", "replaced"]);
export const chiflowSyncStatusEnum = pgEnum("chiflow_sync_status", ["pending", "synced", "failed"]);
export const pendingIngestStatusEnum = pgEnum("pending_ingest_status", ["pending", "confirmed", "cancelled", "expired"]);
export const pendingIngestTargetEnum = pgEnum("pending_ingest_target", ["velopulse_fuel_log", "velopulse_service_log", "velopulse_telemetry"]);

// 1. vehicles
export const vehicles = pgTable("vehicles", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  merk: text("merk").notNull().default(""),
  tipe: text("tipe").notNull().default(""),
  plate_number: text("plate_number").notNull(),
  tank_capacity_liters: numeric("tank_capacity_liters", { precision: 10, scale: 2 }).notNull(),
  fuel_bars_max: integer("fuel_bars_max").notNull().default(10),
  current_odometer_km: numeric("current_odometer_km", { precision: 10, scale: 2 }).notNull().default("0"),
  last_known_fuel_price_idr: numeric("last_known_fuel_price_idr", { precision: 15, scale: 0 }).notNull().default("0"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// 2. trip_cycles
export const tripCycles = pgTable("trip_cycles", {
  id: uuid("id").defaultRandom().primaryKey(),
  vehicle_id: uuid("vehicle_id").references(() => vehicles.id).notNull(),
  started_at: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  ended_at: timestamp("ended_at", { withTimezone: true }),
  start_odometer_km: numeric("start_odometer_km", { precision: 10, scale: 2 }).notNull(),
  latest_trip_km: numeric("latest_trip_km", { precision: 10, scale: 2 }).notNull().default("0"),
  latest_avg_km_per_l: numeric("latest_avg_km_per_l", { precision: 10, scale: 2 }),
  latest_fuel_bars: integer("latest_fuel_bars").default(0),
  status: tripCycleStatusEnum("status").notNull().default("active"),
});

// 3. telemetry_snapshots
export const telemetrySnapshots = pgTable("telemetry_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  vehicle_id: uuid("vehicle_id").references(() => vehicles.id).notNull(),
  trip_cycle_id: uuid("trip_cycle_id").references(() => tripCycles.id).notNull(),
  recorded_at: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
  odometer_km: numeric("odometer_km", { precision: 10, scale: 2 }).notNull(),
  trip_km: numeric("trip_km", { precision: 10, scale: 2 }).notNull(),
  avg_km_per_l: numeric("avg_km_per_l", { precision: 10, scale: 2 }).notNull(),
  fuel_bars: integer("fuel_bars").notNull(),
  session_distance_km: numeric("session_distance_km", { precision: 10, scale: 2 }).notNull().default("0"),
  session_fuel_liters: numeric("session_fuel_liters", { precision: 10, scale: 2 }).notNull().default("0"),
  session_avg_km_per_l: numeric("session_avg_km_per_l", { precision: 10, scale: 2 }),
  estimated_remaining_liters: numeric("estimated_remaining_liters", { precision: 10, scale: 2 }).notNull().default("0"),
  estimated_remaining_km: numeric("estimated_remaining_km", { precision: 10, scale: 2 }).notNull().default("0"),
  source: text("source").notNull().default("web"),
  raw_input: jsonb("raw_input"),
  idempotency_key: text("idempotency_key").notNull().unique(),
});

// 4. fuel_logs
export const fuelLogs = pgTable("fuel_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  vehicle_id: uuid("vehicle_id").references(() => vehicles.id).notNull(),
  trip_cycle_id: uuid("trip_cycle_id").references(() => tripCycles.id),
  filled_at: timestamp("filled_at", { withTimezone: true }).defaultNow().notNull(),
  odometer_km: numeric("odometer_km", { precision: 10, scale: 2 }).notNull(),
  liters: numeric("liters", { precision: 10, scale: 2 }).notNull(),
  price_per_liter_idr: numeric("price_per_liter_idr", { precision: 15, scale: 0 }).notNull(),
  total_cost_idr: numeric("total_cost_idr", { precision: 15, scale: 0 }).notNull(),
  is_full_tank: boolean("is_full_tank").notNull().default(false),
  fuel_type: text("fuel_type"),
  chiflow_sync_status: chiflowSyncStatusEnum("chiflow_sync_status").notNull().default("pending"),
  idempotency_key: text("idempotency_key").notNull().unique(),
});

// 5. component_templates
// vehicle_id NULL + is_global = true  → template global (dipakai semua kendaraan)
// vehicle_id terisi + is_global = false → template khusus kendaraan tersebut
export const componentTemplates = pgTable(
  "component_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    vehicle_id: uuid("vehicle_id").references(() => vehicles.id),
    name: text("name").notNull(),
    category: text("category").notNull(),
    interval_km: numeric("interval_km", { precision: 10, scale: 2 }).notNull(),
    interval_months: integer("interval_months").notNull(),
    load_multiplier: numeric("load_multiplier", { precision: 5, scale: 2 }).notNull().default("1.00"),
    is_active: boolean("is_active").notNull().default(true),
    is_global: boolean("is_global").notNull().default(false),
  },
  (table) => [
    // Cegah duplikat template global (nama + kategori sama)
    uniqueIndex("component_templates_global_uq")
      .on(table.name, table.category)
      .where(sql`${table.is_global} = true`),
    // Cegah duplikat template per kendaraan (nama + kategori sama)
    uniqueIndex("component_templates_vehicle_uq")
      .on(table.vehicle_id, table.name, table.category)
      .where(sql`${table.vehicle_id} is not null`),
  ]
);

// 6. component_installations
export const componentInstallations = pgTable("component_installations", {
  id: uuid("id").defaultRandom().primaryKey(),
  vehicle_id: uuid("vehicle_id").references(() => vehicles.id).notNull(),
  template_id: uuid("template_id").references(() => componentTemplates.id).notNull(),
  installed_at: timestamp("installed_at", { withTimezone: true }).defaultNow().notNull(),
  installed_odometer_km: numeric("installed_odometer_km", { precision: 10, scale: 2 }).notNull(),
  next_due_odometer_km: numeric("next_due_odometer_km", { precision: 10, scale: 2 }).notNull(),
  status: componentInstallationStatusEnum("status").notNull().default("active"),
});

// 7. maintenance_logs
export const maintenanceLogs = pgTable("maintenance_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  vehicle_id: uuid("vehicle_id").references(() => vehicles.id).notNull(),
  serviced_at: timestamp("serviced_at", { withTimezone: true }).defaultNow().notNull(),
  odometer_km: numeric("odometer_km", { precision: 10, scale: 2 }).notNull(),
  workshop_name: text("workshop_name").notNull(),
  total_cost_idr: numeric("total_cost_idr", { precision: 15, scale: 0 }).notNull(),
  notes: text("notes"),
  chiflow_sync_status: chiflowSyncStatusEnum("chiflow_sync_status").notNull().default("pending"),
  idempotency_key: text("idempotency_key").notNull().unique(),
});

// 8. pending_ingests (Human-in-the-Loop drafts for Discord bot)
export const pendingIngests = pgTable("pending_ingests", {
  id: uuid("id").defaultRandom().primaryKey(),
  idempotency_key: text("idempotency_key").notNull().unique(),
  source: text("source").notNull().default("discord"),
  target: pendingIngestTargetEnum("target").notNull(),
  status: pendingIngestStatusEnum("status").notNull().default("pending"),
  raw_input: text("raw_input"),
  discord_channel_id: text("discord_channel_id"),
  discord_message_id: text("discord_message_id"),
  parsed_payload: jsonb("parsed_payload").notNull(),
  expires_at: timestamp("expires_at", { withTimezone: true }).notNull().default(sql`now() + interval '24 hours'`),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// NextAuth tables
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", { withTimezone: true }),
  image: text("image"),
  password: text("password"),
  role: text("role").notNull().default("user"),
  createdAt: timestamp("createdAt", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).defaultNow().notNull(),
});

export const accounts = pgTable("accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  provider: text("provider").notNull(),
  providerAccountId: text("providerAccountId").notNull(),
  refresh_token: text("refresh_token"),
  access_token: text("access_token"),
  expires_at: integer("expires_at"),
  token_type: text("token_type"),
  scope: text("scope"),
  id_token: text("id_token"),
  session_state: text("session_state"),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionToken: text("sessionToken").notNull().unique(),
  userId: uuid("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable("verificationTokens", {
  identifier: text("identifier").notNull(),
  token: text("token").notNull(),
  expires: timestamp("expires", { withTimezone: true }).notNull(),
});

// Relations
export const vehiclesRelations = relations(vehicles, ({ many }) => ({
  tripCycles: many(tripCycles),
  telemetrySnapshots: many(telemetrySnapshots),
  fuelLogs: many(fuelLogs),
  componentTemplates: many(componentTemplates),
  componentInstallations: many(componentInstallations),
  maintenanceLogs: many(maintenanceLogs),
}));

export const tripCyclesRelations = relations(tripCycles, ({ one, many }) => ({
  vehicle: one(vehicles, { fields: [tripCycles.vehicle_id], references: [vehicles.id] }),
  telemetrySnapshots: many(telemetrySnapshots),
  fuelLogs: many(fuelLogs),
}));

export const telemetrySnapshotsRelations = relations(telemetrySnapshots, ({ one }) => ({
  vehicle: one(vehicles, { fields: [telemetrySnapshots.vehicle_id], references: [vehicles.id] }),
  tripCycle: one(tripCycles, { fields: [telemetrySnapshots.trip_cycle_id], references: [tripCycles.id] }),
}));

export const fuelLogsRelations = relations(fuelLogs, ({ one }) => ({
  vehicle: one(vehicles, { fields: [fuelLogs.vehicle_id], references: [vehicles.id] }),
  tripCycle: one(tripCycles, { fields: [fuelLogs.trip_cycle_id], references: [tripCycles.id] }),
}));

export const componentTemplatesRelations = relations(componentTemplates, ({ one, many }) => ({
  vehicle: one(vehicles, { fields: [componentTemplates.vehicle_id], references: [vehicles.id] }),
  componentInstallations: many(componentInstallations),
}));

export const componentInstallationsRelations = relations(componentInstallations, ({ one }) => ({
  vehicle: one(vehicles, { fields: [componentInstallations.vehicle_id], references: [vehicles.id] }),
  template: one(componentTemplates, { fields: [componentInstallations.template_id], references: [componentTemplates.id] }),
}));

export const maintenanceLogsRelations = relations(maintenanceLogs, ({ one }) => ({
  vehicle: one(vehicles, { fields: [maintenanceLogs.vehicle_id], references: [vehicles.id] }),
}));

export const pendingIngestsRelations = relations(pendingIngests, ({ one }) => ({
  // No direct foreign key relations, but could add vehicle relation if needed
}));

// NextAuth relations
export const usersRelations = relations(users, ({ many }) => ({
  accounts: many(accounts),
  sessions: many(sessions),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, { fields: [accounts.userId], references: [users.id] }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));