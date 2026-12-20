export interface VehicleLabelInput {
  name: string;
  merk?: string | null;
  tipe?: string | null;
  plate_number?: string | null;
}

export function vehicleLabel(vehicle: VehicleLabelInput): string {
  const model = [vehicle.merk, vehicle.tipe].filter(Boolean).join(" ");
  const parts = [vehicle.name];

  if (model) parts.push(`(${model})`);
  if (vehicle.plate_number) parts.push(`- ${vehicle.plate_number}`);

  return parts.join(" ");
}
