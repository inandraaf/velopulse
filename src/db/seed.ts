import { db } from "./index";
import { vehicles, componentTemplates } from "./schema";

export async function seed() {
  try {
    // Seed vehicle
    const [vehicle] = await db
      .insert(vehicles)
      .values({
        name: "Motor Komuter",
        plate_number: "B 1234 XYZ",
        tank_capacity_liters: "5.0",
        fuel_bars_max: 10,
        current_odometer_km: "0",
        last_known_fuel_price_idr: "15000",
        chiflow_account_id: null,
      })
      .returning();

    console.log("✓ Vehicle seeded:", vehicle.name);

    // Seed component templates
    const templates = [
      {
        vehicle_id: vehicle.id,
        name: "V-belt",
        category: "drive",
        interval_km: "20000",
        interval_months: 12,
        load_multiplier: "1.2",
        is_active: true,
      },
      {
        vehicle_id: vehicle.id,
        name: "Roller",
        category: "drive",
        interval_km: "15000",
        interval_months: 10,
        load_multiplier: "1.1",
        is_active: true,
      },
      {
        vehicle_id: vehicle.id,
        name: "Kampas Rem Depan",
        category: "brake",
        interval_km: "10000",
        interval_months: 8,
        load_multiplier: "1.3",
        is_active: true,
      },
      {
        vehicle_id: vehicle.id,
        name: "Kampas Rem Belakang",
        category: "brake",
        interval_km: "15000",
        interval_months: 10,
        load_multiplier: "1.1",
        is_active: true,
      },
      {
        vehicle_id: vehicle.id,
        name: "Coolant",
        category: "cooling",
        interval_km: "25000",
        interval_months: 18,
        load_multiplier: "1.0",
        is_active: true,
      },
      {
        vehicle_id: vehicle.id,
        name: "Oli Mesin",
        category: "lubrication",
        interval_km: "5000",
        interval_months: 6,
        load_multiplier: "1.4",
        is_active: true,
      },
      {
        vehicle_id: vehicle.id,
        name: "Busi",
        category: "ignition",
        interval_km: "10000",
        interval_months: 12,
        load_multiplier: "1.0",
        is_active: true,
      },
    ];

    for (const template of templates) {
      await db.insert(componentTemplates).values(template);
    }

    console.log("✓ Component templates seeded:", templates.length);
    console.log("✓ Seed completed successfully");
  } catch (error) {
    console.error("✗ Seed failed:", error);
    throw error;
  }
}

seed();