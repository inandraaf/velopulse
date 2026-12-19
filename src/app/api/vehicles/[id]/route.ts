import { NextRequest, NextResponse } from "next/server";
import { getVehicle, updateVehicle } from "@/services/vehicle.service";
import { db } from "@/db";
import { vehicles } from "@/db/schema";
import { eq } from "drizzle-orm";

const DEMO_VEHICLE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";

async function getFirstVehicleId(): Promise<string | null> {
  const result = await db.select({ id: vehicles.id }).from(vehicles).orderBy(vehicles.created_at).limit(1);
  return result.length > 0 ? result[0].id : null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let vehicleId = id || DEMO_VEHICLE_ID;
    
    // If vehicle not found, try to get the first vehicle
    let vehicle = await getVehicle(vehicleId);
    if (!vehicle) {
      const firstVehicleId = await getFirstVehicleId();
      if (firstVehicleId) {
        vehicleId = firstVehicleId;
        vehicle = await getVehicle(vehicleId);
      }
    }

    if (!vehicle) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }

    return NextResponse.json(vehicle);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let vehicleId = id || DEMO_VEHICLE_ID;
    const body = await request.json();

    let vehicle = await updateVehicle(vehicleId, body);
    if (!vehicle) {
      const firstVehicleId = await getFirstVehicleId();
      if (firstVehicleId) {
        vehicleId = firstVehicleId;
        vehicle = await updateVehicle(vehicleId, body);
      }
    }

    if (!vehicle) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }

    return NextResponse.json(vehicle);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}
