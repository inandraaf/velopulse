"use server";

import { db } from "@/db";
import { vehicles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export interface VehicleFormData {
  name: string;
  merk: string;
  tipe: string;
  plateNumber: string;
  tankCapacityLiters: number;
  fuelBarsMax: number;
  currentOdometerKm: number;
  lastKnownFuelPriceIdr: number;
}

export interface VehicleListItem {
  id: string;
  name: string;
  merk: string;
  tipe: string;
  plate_number: string;
  tank_capacity_liters: string;
  fuel_bars_max: number;
  current_odometer_km: string;
  last_known_fuel_price_idr: string;
  created_at: Date;
}

export async function listVehicles(): Promise<VehicleListItem[]> {
  return db
    .select({
      id: vehicles.id,
      name: vehicles.name,
      merk: vehicles.merk,
      tipe: vehicles.tipe,
      plate_number: vehicles.plate_number,
      tank_capacity_liters: vehicles.tank_capacity_liters,
      fuel_bars_max: vehicles.fuel_bars_max,
      current_odometer_km: vehicles.current_odometer_km,
      last_known_fuel_price_idr: vehicles.last_known_fuel_price_idr,
      created_at: vehicles.created_at,
    })
    .from(vehicles)
    .orderBy(vehicles.created_at);
}

export async function getFirstVehicle(): Promise<VehicleListItem | null> {
  const result = await db
    .select()
    .from(vehicles)
    .orderBy(vehicles.created_at)
    .limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function getVehicleById(id: string): Promise<VehicleListItem | null> {
  const result = await db
    .select()
    .from(vehicles)
    .where(eq(vehicles.id, id))
    .limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function updateVehicle(
  id: string,
  data: VehicleFormData
): Promise<{ success: boolean; error?: string; vehicle?: VehicleListItem }> {
  try {
    const updateData: Record<string, unknown> = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.merk !== undefined) updateData.merk = data.merk;
    if (data.tipe !== undefined) updateData.tipe = data.tipe;
    if (data.plateNumber !== undefined) updateData.plate_number = data.plateNumber;
    if (data.tankCapacityLiters !== undefined)
      updateData.tank_capacity_liters = data.tankCapacityLiters.toString();
    if (data.fuelBarsMax !== undefined) updateData.fuel_bars_max = data.fuelBarsMax;
    if (data.currentOdometerKm !== undefined)
      updateData.current_odometer_km = data.currentOdometerKm.toString();
    if (data.lastKnownFuelPriceIdr !== undefined)
      updateData.last_known_fuel_price_idr = data.lastKnownFuelPriceIdr.toString();

    const [updated] = await db
      .update(vehicles)
      .set(updateData)
      .where(eq(vehicles.id, id))
      .returning();

    if (!updated) {
      return { success: false, error: "Kendaraan tidak ditemukan" };
    }

    revalidatePath("/vehicles");
    revalidatePath("/");
    return { success: true, vehicle: updated };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Gagal memperbarui kendaraan" };
  }
}

export async function createVehicle(
  data: VehicleFormData
): Promise<{ success: boolean; error?: string; vehicleId?: string }> {
  try {
    const [created] = await db
      .insert(vehicles)
      .values({
        name: data.name,
        merk: data.merk,
        tipe: data.tipe,
        plate_number: data.plateNumber,
        tank_capacity_liters: data.tankCapacityLiters.toString(),
        fuel_bars_max: data.fuelBarsMax,
        current_odometer_km: data.currentOdometerKm.toString(),
        last_known_fuel_price_idr: data.lastKnownFuelPriceIdr.toString(),
      })
      .returning({ id: vehicles.id });

    revalidatePath("/vehicles");
    revalidatePath("/");
    return { success: true, vehicleId: created.id };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Gagal membuat kendaraan" };
  }
}
