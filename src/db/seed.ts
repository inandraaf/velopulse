import "dotenv/config";
import { db } from "./index";
import { vehicles, componentTemplates, users } from "./schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

export async function seed() {
  try {
    // Seed admin user (idempotent by email)
    const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@velopulse.local";
    const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "velopulse123";
    const existingUser = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, adminEmail))
      .limit(1);

    if (existingUser.length === 0) {
      await db.insert(users).values({
        name: "Admin VeloPulse",
        email: adminEmail,
        password: await bcrypt.hash(adminPassword, 10),
        role: "admin",
      });
      console.log(`✓ Admin user seeded: ${adminEmail}`);
    } else {
      console.log("✓ Admin user already exists, skipping");
    }

    // Seed vehicle (idempotent: reuse existing vehicle if present)
    const existing = await db.select().from(vehicles).limit(1);
    const vehicle =
      existing[0] ??
      (
        await db
          .insert(vehicles)
          .values({
            name: "Motor Komuter",
            plate_number: "B 1234 XYZ",
            tank_capacity_liters: "5.0",
            fuel_bars_max: 10,
            current_odometer_km: "0",
            last_known_fuel_price_idr: "15000",
          })
          .returning()
      )[0];

    console.log("✓ Vehicle ready:", vehicle.name);

    // Seed component templates (global, not tied to a specific vehicle)
    const templates = [
      {
        vehicle_id: null,
        name: "V-belt",
        category: "drive",
        interval_km: "20000",
        interval_months: 12,
        load_multiplier: "1.2",
        is_active: true,
        is_global: true,
      },
      {
        vehicle_id: null,
        name: "Roller",
        category: "drive",
        interval_km: "15000",
        interval_months: 10,
        load_multiplier: "1.1",
        is_active: true,
        is_global: true,
      },
      {
        vehicle_id: null,
        name: "Kampas Rem Depan",
        category: "brake",
        interval_km: "10000",
        interval_months: 8,
        load_multiplier: "1.3",
        is_active: true,
        is_global: true,
      },
      {
        vehicle_id: null,
        name: "Kampas Rem Belakang",
        category: "brake",
        interval_km: "15000",
        interval_months: 10,
        load_multiplier: "1.1",
        is_active: true,
        is_global: true,
      },
      {
        vehicle_id: null,
        name: "Coolant",
        category: "cooling",
        interval_km: "25000",
        interval_months: 18,
        load_multiplier: "1.0",
        is_active: true,
        is_global: true,
      },
      {
        vehicle_id: null,
        name: "Oli Mesin",
        category: "lubrication",
        interval_km: "5000",
        interval_months: 6,
        load_multiplier: "1.4",
        is_active: true,
        is_global: true,
      },
    ];

    const existingTemplates = await db
      .select({
        id: componentTemplates.id,
        name: componentTemplates.name,
        category: componentTemplates.category,
      })
      .from(componentTemplates)
      .where(eq(componentTemplates.is_global, true));

    const existingKeys = new Set(
      existingTemplates.map((t) => `${t.name}::${t.category}`)
    );

    const missing = templates.filter(
      (t) => !existingKeys.has(`${t.name}::${t.category}`)
    );

    if (missing.length === 0) {
      console.log("✓ Component templates already exist, skipping");
      console.log("✓ Seed completed successfully");
      return;
    }

    for (const template of missing) {
      await db.insert(componentTemplates).values(template);
    }

    console.log("✓ Component templates seeded:", missing.length);
    console.log("✓ Seed completed successfully");
  } catch (error) {
    console.error("✗ Seed failed:", error);
    throw error;
  }
}

seed();