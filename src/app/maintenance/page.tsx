import { db } from "@/db";
import { vehicles } from "@/db/schema";
import MaintenanceClient from "./maintenance-client";

export const dynamic = "force-dynamic";

async function getVehicles() {
  return db
    .select({
      id: vehicles.id,
      name: vehicles.name,
      merk: vehicles.merk,
      tipe: vehicles.tipe,
      plate_number: vehicles.plate_number,
      current_odometer_km: vehicles.current_odometer_km,
    })
    .from(vehicles)
    .orderBy(vehicles.created_at);
}

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams: Promise<{ vehicle_id?: string }>;
}) {
  const params = await searchParams;
  const allVehicles = await getVehicles();
  const selectedVehicle = params.vehicle_id
    ? allVehicles.find((v) => v.id === params.vehicle_id) || allVehicles[0]
    : allVehicles[0];

  return (
    <MaintenanceClient
      initialVehicles={allVehicles}
      initialSelectedVehicleId={selectedVehicle?.id ?? ""}
    />
  );
}
