"use server";

import { db } from "@/db";
import {
  componentTemplates,
  componentInstallations,
  vehicles,
} from "@/db/schema";
import { eq, and, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { calculateWearPercentage, roundPrecision } from "@/lib/math";

export interface InstallComponentData {
  vehicleId: string;
  templateId: string;
  installedOdometerKm: number;
  installedAt?: Date;
}

export async function installComponent(
  data: InstallComponentData
): Promise<{ success: boolean; error?: string; installationId?: string; nextDueOdometerKm?: number }> {
  try {
    // Verify vehicle exists
    const vehicle = await db
      .select({ id: vehicles.id })
      .from(vehicles)
      .where(eq(vehicles.id, data.vehicleId))
      .limit(1);

    if (vehicle.length === 0) {
      return { success: false, error: "Vehicle not found" };
    }

    // Find template for this vehicle (includes global templates)
    const template = await db
      .select({
        id: componentTemplates.id,
        name: componentTemplates.name,
        interval_km: componentTemplates.interval_km,
        interval_months: componentTemplates.interval_months,
        load_multiplier: componentTemplates.load_multiplier,
      })
      .from(componentTemplates)
      .where(
        and(
          eq(componentTemplates.id, data.templateId),
          eq(componentTemplates.is_active, true),
          or(
            eq(componentTemplates.vehicle_id, data.vehicleId),
            eq(componentTemplates.is_global, true)
          )
        )
      )
      .limit(1);

    if (template.length === 0) {
      return { success: false, error: "Template tidak ditemukan untuk kendaraan ini" };
    }

    const tmpl = template[0];
    const intervalKm = Number(tmpl.interval_km);
    const loadMultiplier = Number(tmpl.load_multiplier ?? 1);

    // Calculate next due odometer with load multiplier
    const nextDueOdometerKm = roundPrecision(
      data.installedOdometerKm + intervalKm * loadMultiplier
    );

    const [inserted] = await db
      .insert(componentInstallations)
      .values({
        vehicle_id: data.vehicleId,
        template_id: tmpl.id,
        installed_at: data.installedAt ?? new Date(),
        installed_odometer_km: data.installedOdometerKm.toString(),
        next_due_odometer_km: nextDueOdometerKm.toString(),
        status: "active",
      })
      .returning({ id: componentInstallations.id });

    revalidatePath(`/maintenance?vehicle_id=${data.vehicleId}`);
    return {
      success: true,
      installationId: inserted.id,
      nextDueOdometerKm,
    };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Gagal memasang komponen" };
  }
}

export async function getVehicleComponentWear(
  vehicleId: string
): Promise<{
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
  wearStatus: "healthy" | "warning" | "critical" | "overdue";
  kmRemaining: number;
  nextDueOdometerKm: number;
  isDue: boolean;
  isOverdue: boolean;
}[]> {
  const installations = await db
    .select({
      id: componentInstallations.id,
      templateId: componentInstallations.template_id,
      vehicleId: componentInstallations.vehicle_id,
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

  const results = [];

  for (const inst of installations) {
    // Get template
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

    if (template.length === 0) continue;

    const tmpl = template[0];

    // Get current odometer from vehicle
    const vehicle = await db
      .select({ currentOdometerKm: vehicles.current_odometer_km })
      .from(vehicles)
      .where(eq(vehicles.id, inst.vehicleId))
      .limit(1);

    if (vehicle.length === 0) continue;

    const currentOdometerKm = Number(vehicle[0].currentOdometerKm);
    const installedOdometerKm = Number(inst.installedOdometerKm);
    const intervalKm = Number(tmpl.intervalKm);
    const loadMultiplier = Number(tmpl.loadMultiplier ?? 1);

    // Calculate wear percentage
    const wearPercentage = calculateWearPercentage(
      currentOdometerKm,
      installedOdometerKm,
      intervalKm,
      loadMultiplier
    );

    const wearStatus = determineWearStatus(wearPercentage);
    const kmRemaining = Math.max(0, Number(inst.nextDueOdometerKm) - currentOdometerKm);
    const isDue = wearPercentage >= 70;
    const isOverdue = wearPercentage >= 100;

    results.push({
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
    });
  }

  return results.sort((a, b) => b.wearPercentage - a.wearPercentage);
}

function determineWearStatus(wearPercentage: number): "healthy" | "warning" | "critical" | "overdue" {
  if (wearPercentage >= 100) return "overdue";
  if (wearPercentage >= 90) return "critical";
  if (wearPercentage >= 70) return "warning";
  return "healthy";
}