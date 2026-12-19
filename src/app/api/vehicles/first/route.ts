import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { vehicles } from "@/db/schema";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const result = await db.select({ id: vehicles.id }).from(vehicles).orderBy(vehicles.created_at).limit(1);
    
    if (result.length === 0) {
      return NextResponse.json({ error: "No vehicles found" }, { status: 404 });
    }

    return NextResponse.json({ id: result[0].id });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}