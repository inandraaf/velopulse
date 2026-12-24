"use server";

import { db } from "@/db";
import { componentTemplates } from "@/db/schema";
import { eq, and, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export interface TemplateFormData {
  name: string;
  category: string;
  interval_km: number;
  interval_months: number;
  load_multiplier: number;
  is_global: boolean;
}

export interface TemplateListItem {
  id: string;
  vehicle_id: string | null;
  name: string;
  category: string;
  interval_km: number;
  interval_months: number;
  load_multiplier: number;
  is_active: boolean;
  is_global: boolean;
}

/**
 * Terjemahkan error unique index menjadi pesan yang bisa dibaca pengguna.
 */
function describeTemplateError(error: unknown, data: TemplateFormData): string {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("component_templates_global_uq")) {
    return `Template global "${data.name}" (${data.category}) sudah ada.`;
  }
  if (message.includes("component_templates_vehicle_uq")) {
    return `Template "${data.name}" (${data.category}) sudah ada untuk kendaraan ini.`;
  }
  return message || "Gagal menyimpan template";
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
      is_global: componentTemplates.is_global,
    })
    .from(componentTemplates)
    .where(
      and(
        eq(componentTemplates.is_active, true),
        or(
          eq(componentTemplates.is_global, true),
          eq(componentTemplates.vehicle_id, vehicleId)
        )
      )
    )
    .orderBy(componentTemplates.category, componentTemplates.name);

  // Template khusus kendaraan menimpa template global dengan nama+kategori sama,
  // sehingga daftar tidak menampilkan komponen yang sama dua kali.
  const byKey = new Map<string, TemplateListItem>();
  for (const t of results) {
    const item: TemplateListItem = {
      ...t,
      interval_km: Number(t.interval_km),
      load_multiplier: Number(t.load_multiplier),
    };
    const key = `${item.name}::${item.category}`;
    const existing = byKey.get(key);
    if (!existing || (existing.is_global && !item.is_global)) {
      byKey.set(key, item);
    }
  }

  return Array.from(byKey.values()).sort(
    (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
  );
}

export async function createTemplate(
  vehicleId: string,
  data: TemplateFormData
): Promise<{ success: boolean; error?: string; templateId?: string }> {
  try {
    const [created] = await db
      .insert(componentTemplates)
      .values({
        vehicle_id: data.is_global ? null : vehicleId,
        name: data.name,
        category: data.category,
        interval_km: data.interval_km.toString(),
        interval_months: data.interval_months,
        load_multiplier: data.load_multiplier.toString(),
        is_active: true,
        is_global: data.is_global,
      })
      .returning({ id: componentTemplates.id });

    revalidatePath(`/templates?vehicle_id=${vehicleId}`);
    return { success: true, templateId: created.id };
  } catch (error) {
    return { success: false, error: describeTemplateError(error, data) };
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
        is_global: data.is_global,
        vehicle_id: data.is_global ? null : vehicleId,
      })
      .where(eq(componentTemplates.id, templateId));

    revalidatePath(`/templates?vehicle_id=${vehicleId}`);
    return { success: true };
  } catch (error) {
    return { success: false, error: describeTemplateError(error, data) };
  }
}

export async function deleteTemplate(
  templateId: string,
  vehicleId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await db
      .delete(componentTemplates)
      .where(eq(componentTemplates.id, templateId));

    revalidatePath(`/templates?vehicle_id=${vehicleId}`);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Gagal menghapus template" };
  }
}