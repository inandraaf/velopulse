import { db } from "@/db";
import {
  componentTemplates,
  componentInstallations,
  vehicles,
  maintenanceLogs,
} from "@/db/schema";
import { eq, desc, and, sql, lte, gte } from "drizzle-orm";
import { calculateWearPercentage, roundPrecision } from "@/lib/math";

/**
 * Status keausan komponen berdasarkan persentase wear.
 */
export type WearStatus = "healthy" | "warning" | "critical" | "overdue";

/**
 * Hasil perhitungan wear untuk satu instalasi komponen.
 */
export interface ComponentWearCalculation {
  installationId: string;
  templateId: string;
  componentName: string;
  category: string;
  installedOdometerKm: number;
  currentOdometerKm: number;
  intervalKm: number;
  intervalMonths: number;
  loadMultiplier: number;
  wearPercentage: number;
  wearStatus: WearStatus;
  kmRemaining: number;
  nextDueOdometerKm: number;
  isDue: boolean;
  isOverdue: boolean;
}

/**
 * Input untuk pemasangan komponen baru.
 */
export interface InstallComponentInput {
  vehicleId: string;
  templateId: string;
  installedOdometerKm: number;
  installedAt?: Date;
}

/**
 * Input untuk pencatatan log maintenance.
 */
export interface MaintenanceLogInput {
  vehicleId: string;
  servicedAt?: Date;
  odometerKm: number;
  workshopName: string;
  totalCostIdr: number;
  notes?: string;
  idempotencyKey: string;
}

/**
 * Ambang batas status wear (persentase).
 */
const WEAR_THRESHOLDS = {
  warning: 70,   // >= 70% = warning
  critical: 90,  // >= 90% = critical
  overdue: 100,  // >= 100% = overdue
} as const;

/**
 * Tentukan status wear berdasarkan persentase.
 */
function determineWearStatus(wearPercentage: number): WearStatus {
  if (wearPercentage >= WEAR_THRESHOLDS.overdue) return "overdue";
  if (wearPercentage >= WEAR_THRESHOLDS.critical) return "critical";
  if (wearPercentage >= WEAR_THRESHOLDS.warning) return "warning";
  return "healthy";
}

/**
 * Pasang komponen baru pada vehicle.
 * Akan menentukan next_due_odometer_km berdasarkan interval template.
 */
export async function installComponent(
  input: InstallComponentInput
): Promise<{ installationId: string; nextDueOdometerKm: number }> {
  const { vehicleId, templateId, installedOdometerKm, installedAt } = input;

  // Ambil template untuk interval
  const template = await db
    .select({
      id: componentTemplates.id,
      intervalKm: componentTemplates.interval_km,
      intervalMonths: componentTemplates.interval_months,
      loadMultiplier: componentTemplates.load_multiplier,
    })
    .from(componentTemplates)
    .where(eq(componentTemplates.id, templateId))
    .limit(1);

  if (template.length === 0) {
    throw new Error(`Component template ${templateId} not found`);
  }

  const intervalKm = Number(template[0].intervalKm);
  const loadMultiplier = Number(template[0].loadMultiplier ?? 1);

  // Hitung next due odometer dengan load multiplier
  const nextDueOdometerKm = roundPrecision(
    installedOdometerKm + intervalKm * loadMultiplier
  );

  const [inserted] = await db
    .insert(componentInstallations)
    .values({
      vehicle_id: vehicleId,
      template_id: templateId,
      installed_at: installedAt ?? new Date(),
      installed_odometer_km: installedOdometerKm.toString(),
      next_due_odometer_km: nextDueOdometerKm.toString(),
      status: "active",
    })
    .returning({ id: componentInstallations.id });

  return {
    installationId: inserted.id,
    nextDueOdometerKm,
  };
}

/**
 * Hitung wear percentage untuk satu instalasi komponen.
 */
export async function calculateComponentWear(
  installationId: string
): Promise<ComponentWearCalculation | null> {
  const installation = await db
    .select({
      id: componentInstallations.id,
      templateId: componentInstallations.template_id,
      vehicleId: componentInstallations.vehicle_id,
      installedOdometerKm: componentInstallations.installed_odometer_km,
      nextDueOdometerKm: componentInstallations.next_due_odometer_km,
      status: componentInstallations.status,
    })
    .from(componentInstallations)
    .where(eq(componentInstallations.id, installationId))
    .limit(1);

  if (installation.length === 0) {
    return null;
  }

  const inst = installation[0];

  // Ambil template
  const template = await db
    .select({
      name: componentTemplates.name,
      category: componentTemplates.category,
      intervalKm: componentTemplates.interval_km,
      intervalMonths: componentTemplates.interval_months,
      loadMultiplier: componentTemplates.load_multiplier,
    })
    .from(componentTemplates)
    .where(eq(componentTemplates.id, inst.templateId))
    .limit(1);

  if (template.length === 0) {
    return null;
  }

  const tmpl = template[0];

  // Ambil current odometer dari vehicle
  const vehicle = await db
    .select({ currentOdometerKm: vehicles.current_odometer_km })
    .from(vehicles)
    .where(eq(vehicles.id, inst.vehicleId))
    .limit(1);

  if (vehicle.length === 0) {
    return null;
  }

  const currentOdometerKm = Number(vehicle[0].currentOdometerKm);
  const installedOdometerKm = Number(inst.installedOdometerKm);
  const intervalKm = Number(tmpl.intervalKm);
  const loadMultiplier = Number(tmpl.loadMultiplier ?? 1);

  // Hitung wear percentage
  const wearPercentage = calculateWearPercentage(
    currentOdometerKm,
    installedOdometerKm,
    intervalKm,
    loadMultiplier
  );

  const wearStatus = determineWearStatus(wearPercentage);
  const kmRemaining = Math.max(0, Number(inst.nextDueOdometerKm) - currentOdometerKm);
  const isDue = wearPercentage >= WEAR_THRESHOLDS.warning;
  const isOverdue = wearPercentage >= WEAR_THRESHOLDS.overdue;

  return {
    installationId: inst.id,
    templateId: inst.templateId,
    componentName: tmpl.name,
    category: tmpl.category,
    installedOdometerKm,
    currentOdometerKm,
    intervalKm,
    intervalMonths: tmpl.intervalMonths,
    loadMultiplier,
    wearPercentage: roundPrecision(wearPercentage),
    wearStatus,
    kmRemaining: roundPrecision(kmRemaining),
    nextDueOdometerKm: Number(inst.nextDueOdometerKm),
    isDue,
    isOverdue,
  };
}

/**
 * Ambil semua wear calculation untuk semua komponen aktif pada sebuah vehicle.
 */
export async function getVehicleComponentWear(
  vehicleId: string
): Promise<ComponentWearCalculation[]> {
  const installations = await db
    .select({
      id: componentInstallations.id,
      templateId: componentInstallations.template_id,
      installedOdometerKm: componentInstallations.installed_odometer_km,
      nextDueOdometerKm: componentInstallations.next_due_odometer_km,
      status: componentInstallations.status,
    })
    .from(componentInstallations)
    .where(
      and(
        eq(componentInstallations.vehicle_id, vehicleId),
        eq(componentInstallations.status, "active")
      )
    );

  const results: ComponentWearCalculation[] = [];

  for (const inst of installations) {
    const wear = await calculateComponentWear(inst.id);
    if (wear) {
      results.push(wear);
    }
  }

  return results.sort((a, b) => b.wearPercentage - a.wearPercentage);
}

/**
 * Tandai komponen sebagai diganti (replaced).
 */
export async function replaceComponent(
  installationId: string
): Promise<void> {
  await db
    .update(componentInstallations)
    .set({ status: "replaced" })
    .where(eq(componentInstallations.id, installationId));
}

/**
 * Catat log maintenance baru.
 * Cek idempotency key untuk mencegah duplikasi.
 */
export async function logMaintenance(
  input: MaintenanceLogInput
): Promise<{ logId: string }> {
  const { vehicleId, idempotencyKey } = input;

  // Cek idempotency
  const existing = await db
    .select({ id: maintenanceLogs.id })
    .from(maintenanceLogs)
    .where(eq(maintenanceLogs.idempotency_key, idempotencyKey))
    .limit(1);

  if (existing.length > 0) {
    return { logId: existing[0].id };
  }

  const [inserted] = await db
    .insert(maintenanceLogs)
    .values({
      vehicle_id: vehicleId,
      serviced_at: input.servicedAt ?? new Date(),
      odometer_km: input.odometerKm.toString(),
      workshop_name: input.workshopName,
      total_cost_idr: input.totalCostIdr.toString(),
      notes: input.notes,
      idempotency_key: idempotencyKey,
    })
    .returning({ id: maintenanceLogs.id });

  return { logId: inserted.id };
}

/**
 * Ambil riwayat maintenance log untuk vehicle.
 */
export interface MaintenanceHistoryItem {
  id: string;
  servicedAt: Date;
  odometerKm: number;
  workshopName: string;
  totalCostIdr: number;
  notes: string | null;
}

export async function getMaintenanceHistory(
  vehicleId: string,
  limit: number = 50
): Promise<MaintenanceHistoryItem[]> {
  const rows = await db
    .select({
      id: maintenanceLogs.id,
      servicedAt: maintenanceLogs.serviced_at,
      odometerKm: maintenanceLogs.odometer_km,
      workshopName: maintenanceLogs.workshop_name,
      totalCostIdr: maintenanceLogs.total_cost_idr,
      notes: maintenanceLogs.notes,
    })
    .from(maintenanceLogs)
    .where(eq(maintenanceLogs.vehicle_id, vehicleId))
    .orderBy(desc(maintenanceLogs.serviced_at))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    servicedAt: row.servicedAt,
    odometerKm: Number(row.odometerKm),
    workshopName: row.workshopName,
    totalCostIdr: Number(row.totalCostIdr),
    notes: row.notes,
  }));
}

/**
 * Cek komponen yang sudah melewati ambang batas warning/critical/overdue.
 * Digunakan untuk cron job atau notifikasi.
 */
export interface DueComponentAlert {
  installationId: string;
  vehicleId: string;
  componentName: string;
  wearPercentage: number;
  wearStatus: WearStatus;
  kmRemaining: number;
}

export async function getDueComponentsAlerts(): Promise<DueComponentAlert[]> {
  const installations = await db
    .select({
      id: componentInstallations.id,
      vehicleId: componentInstallations.vehicle_id,
      installedOdometerKm: componentInstallations.installed_odometer_km,
      nextDueOdometerKm: componentInstallations.next_due_odometer_km,
      status: componentInstallations.status,
    })
    .from(componentInstallations)
    .where(eq(componentInstallations.status, "active"));

  const alerts: DueComponentAlert[] = [];

  for (const inst of installations) {
    const wear = await calculateComponentWear(inst.id);
    if (wear && (wear.isDue || wear.isOverdue)) {
      alerts.push({
        installationId: wear.installationId,
        vehicleId: inst.vehicleId,
        componentName: wear.componentName,
        wearPercentage: wear.wearPercentage,
        wearStatus: wear.wearStatus,
        kmRemaining: wear.kmRemaining,
      });
    }
  }

  return alerts.sort((a, b) => b.wearPercentage - a.wearPercentage);
}