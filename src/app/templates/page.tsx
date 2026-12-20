import { db } from "@/db";
import { vehicles } from "@/db/schema";
import TemplatesClient from "./templates-client";
import { getTemplates } from "./actions";

export const dynamic = "force-dynamic";

async function getVehicles() {
  return db
    .select({
      id: vehicles.id,
      name: vehicles.name,
      merk: vehicles.merk,
      tipe: vehicles.tipe,
      plate_number: vehicles.plate_number,
    })
    .from(vehicles)
    .orderBy(vehicles.created_at);
}

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ vehicle_id?: string }>;
}) {
  const params = await searchParams;
  const vehicleId = params.vehicle_id;

  const allVehicles = await getVehicles();
  const selectedVehicle = vehicleId
    ? allVehicles.find((v) => v.id === vehicleId) || allVehicles[0]
    : allVehicles[0];

  const templates = selectedVehicle ? await getTemplates(selectedVehicle.id) : [];

  return (
    <TemplatesClient
      key={selectedVehicle?.id ?? "none"}
      initialVehicles={allVehicles}
      initialTemplates={templates}
      initialSelectedVehicleId={selectedVehicle?.id || ""}
    />
  );
}