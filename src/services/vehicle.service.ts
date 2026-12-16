import { db } from "@/db";
import { vehicles } from "@/db/schema";
import { eq } from "drizzle-orm";

export interface Vehicle {
  id: string;
  name: string;
  merk: string;
  tipe: string;
  plateNumber: string;
  tankCapacityLiters: number;
  fuelBarsMax: number;
  currentOdometerKm: number;
  lastKnownFuelPriceIdr: number;
  chiflowAccountId: string | null;
  createdAt: Date;
}

export async function getVehicle(id: string): Promise<Vehicle | null> {
  const rows = await db
    .select()
    .from(vehicles)
    .where(eq(vehicles.id, id))
    .limit(1);

  if (rows.length === 0) return null;

  const v = rows[0];
  return {
    id: v.id,
    name: v.name,
    merk: v.merk,
    tipe: v.tipe,
    plateNumber: v.plate_number,
    tankCapacityLiters: Number(v.tank_capacity_liters),
    fuelBarsMax: v.fuel_bars_max,
    currentOdometerKm: Number(v.current_odometer_km),
    lastKnownFuelPriceIdr: Number(v.last_known_fuel_price_idr),
    chiflowAccountId: v.chiflow_account_id,
    createdAt: v.created_at,
  };
}

export async function updateVehicle(
  id: string,
  data: Partial<{
    name: string;
    merk: string;
    tipe: string;
    plateNumber: string;
    tankCapacityLiters: number;
    fuelBarsMax: number;
    currentOdometerKm: number;
    lastKnownFuelPriceIdr: number;
    chiflowAccountId: string | null;
  }>
): Promise<Vehicle | null> {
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
  if (data.chiflowAccountId !== undefined)
    updateData.chiflow_account_id = data.chiflowAccountId;

  const [updated] = await db
    .update(vehicles)
    .set(updateData)
    .where(eq(vehicles.id, id))
    .returning();

  if (!updated) return null;

  return {
    id: updated.id,
    name: updated.name,
    merk: updated.merk,
    tipe: updated.tipe,
    plateNumber: updated.plate_number,
    tankCapacityLiters: Number(updated.tank_capacity_liters),
    fuelBarsMax: updated.fuel_bars_max,
    currentOdometerKm: Number(updated.current_odometer_km),
    lastKnownFuelPriceIdr: Number(updated.last_known_fuel_price_idr),
    chiflowAccountId: updated.chiflow_account_id,
    createdAt: updated.created_at,
  };
}
