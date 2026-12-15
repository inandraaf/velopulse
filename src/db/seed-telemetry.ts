import { db } from "./index";
import { vehicles, tripCycles, telemetrySnapshots, fuelLogs } from "./schema";

export async function seedTelemetry() {
  try {
    const [vehicle] = await db.select().from(vehicles).limit(1);
    if (!vehicle) {
      console.error("No vehicle found. Run seed first.");
      return;
    }

    // Create a trip cycle
    const [tripCycle] = await db
      .insert(tripCycles)
      .values({
        vehicle_id: vehicle.id,
        start_odometer_km: "0",
        latest_trip_km: "125.5",
        latest_avg_km_per_l: "42.5",
        latest_fuel_bars: 7,
        status: "active",
      })
      .returning();

    // Insert telemetry snapshots
    const snapshots = [
      {
        vehicle_id: vehicle.id,
        trip_cycle_id: tripCycle.id,
        odometer_km: "10.0",
        trip_km: "10.0",
        avg_km_per_l: "45.0",
        fuel_bars: 10,
        session_distance_km: "10.0",
        session_fuel_liters: "0.22",
        session_avg_km_per_l: "45.0",
        estimated_remaining_liters: "4.78",
        estimated_remaining_km: "215.1",
        source: "web",
        idempotency_key: "demo-snap-001",
      },
      {
        vehicle_id: vehicle.id,
        trip_cycle_id: tripCycle.id,
        odometer_km: "50.0",
        trip_km: "50.0",
        avg_km_per_l: "43.5",
        fuel_bars: 8,
        session_distance_km: "40.0",
        session_fuel_liters: "0.92",
        session_avg_km_per_l: "43.5",
        estimated_remaining_liters: "4.08",
        estimated_remaining_km: "177.5",
        source: "web",
        idempotency_key: "demo-snap-002",
      },
      {
        vehicle_id: vehicle.id,
        trip_cycle_id: tripCycle.id,
        odometer_km: "125.5",
        trip_km: "125.5",
        avg_km_per_l: "42.5",
        fuel_bars: 7,
        session_distance_km: "75.5",
        session_fuel_liters: "1.78",
        session_avg_km_per_l: "42.5",
        estimated_remaining_liters: "3.22",
        estimated_remaining_km: "136.9",
        source: "web",
        idempotency_key: "demo-snap-003",
      },
    ];

    for (const s of snapshots) {
      await db.insert(telemetrySnapshots).values(s);
    }

    // Insert a fuel log
    await db.insert(fuelLogs).values({
      vehicle_id: vehicle.id,
      trip_cycle_id: tripCycle.id,
      odometer_km: "125.5",
      liters: "5.0",
      price_per_liter_idr: "15000",
      total_cost_idr: "75000",
      is_full_tank: true,
      idempotency_key: "demo-fuel-001",
    });

    console.log("✓ Telemetry seeded:", snapshots.length, "snapshots + 1 fuel log");
    console.log("✓ Seed telemetry completed successfully");
  } catch (error) {
    console.error("✗ Seed telemetry failed:", error);
    throw error;
  }
}

seedTelemetry();
