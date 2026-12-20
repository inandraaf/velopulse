"use server";

import { db } from "@/db";
import { componentTemplates } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export interface TemplateFormData {
  name: string;
  category: string;
  interval_km: number;
  interval_months: number;
  load_multiplier: number;
}

export interface TemplateListItem {
  id: string;
  vehicle_id: string;
  name: string;
  category: string;
  interval_km: number;
  interval_months: number;
  load_multiplier: number;
  is_active: boolean;
}

export async function getTemplates(vehicleId: string): Promise<TemplateListItem[]> {
  const results = await db
    .select({
      id: componentTemplates.id,
      vehicle_id: componentTemplates.vehicle_id,
      name: componentTemplates.name,
      category: componentTemplates.category,
      interval_km: componentTemplates.interval_km,
      interval_months: componentTemplates.interval_months,
      load_multiplier: componentTemplates.load_multiplier,
      is_active: componentTemplates.is_active,
    })
    .from(componentTemplates)
    .where(
      and(
        eq(componentTemplates.vehicle_id, vehicleId),
        eq(componentTemplates.is_active, true)
      )
    )
    .orderBy(componentTemplates.category, componentTemplates.name);

  return results.map((t) => ({
    ...t,
    interval_km: Number(t.interval_km),
    load_multiplier: Number(t.load_multiplier),
  }));
}

export async function createTemplate(
  vehicleId: string,
  data: TemplateFormData
): Promise<{ success: boolean; error?: string; templateId?: string }> {
  try {
    const [created] = await db
      .insert(componentTemplates)
      .values({
        vehicle_id: vehicleId,
        name: data.name,
        category: data.category,
        interval_km: data.interval_km.toString(),
        interval_months: data.interval_months,
        load_multiplier: data.load_multiplier.toString(),
        is_active: true,
      })
      .returning({ id: componentTemplates.id });

    revalidatePath(`/templates?vehicle_id=${vehicleId}`);
    return { success: true, templateId: created.id };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Gagal membuat template" };
  }
}

export async function updateTemplate(
  templateId: string,
  vehicleId: string,
  data: TemplateFormData
): Promise<{ success: boolean; error?: string }> {
  try {
    await db
      .update(componentTemplates)
      .set({
        name: data.name,
        category: data.category,
        interval_km: data.interval_km.toString(),
        interval_months: data.interval_months,
        load_multiplier: data.load_multiplier.toString(),
      })
      .where(
        and(
          eq(componentTemplates.id, templateId),
          eq(componentTemplates.vehicle_id, vehicleId)
        )
      );

    revalidatePath(`/templates?vehicle_id=${vehicleId}`);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Gagal memperbarui template" };
  }
}

export async function deleteTemplate(
  templateId: string,
  vehicleId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await db
      .delete(componentTemplates)
      .where(
        and(
          eq(componentTemplates.id, templateId),
          eq(componentTemplates.vehicle_id, vehicleId)
        )
      );

    revalidatePath(`/templates?vehicle_id=${vehicleId}`);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Gagal menghapus template" };
  }
}