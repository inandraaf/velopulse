import { NextRequest, NextResponse } from "next/server";
import { getVehicle, updateVehicle } from "@/services/vehicle.service";

const DEMO_VEHICLE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const vehicleId = id || DEMO_VEHICLE_ID;
    const vehicle = await getVehicle(vehicleId);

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
    const vehicleId = id || DEMO_VEHICLE_ID;
    const body = await request.json();

    const vehicle = await updateVehicle(vehicleId, body);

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
