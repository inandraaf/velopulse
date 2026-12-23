import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  pendingIngests,
  vehicles,
  fuelLogs,
  maintenanceLogs,
  telemetrySnapshots,
  tripCycles,
} from "@/db/schema";
import { eq, desc, sql } from "drizzle-orm";
import { requireBotAuth } from "@/lib/bot-auth";
import { resolveOdometer } from "@/lib/odometer";
import { computeTelemetryFields } from "@/services/telemetry.service";

/**
 * POST /api/v1/bot/draft/[id]/confirm
 * Confirm a pending draft - commit to VeloPulse DB and trigger Chiflow bridge.
 * Idempotent: if already confirmed, returns status with already_confirmed: true.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  // Validate bot authentication
  const authError = requireBotAuth(request);
  if (authError) {
    return authError;
  }

  try {
    const { id } = await params;

    // Fetch the draft
    const existing = await db
      .select({
        id: pendingIngests.id,
        idempotency_key: pendingIngests.idempotency_key,
        target: pendingIngests.target,
        status: pendingIngests.status,
        parsed_payload: pendingIngests.parsed_payload,
        expires_at: pendingIngests.expires_at,
      })
      .from(pendingIngests)
      .where(eq(pendingIngests.id, id))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    const draft = existing[0];

    // If already confirmed, return idempotent response
    if (draft.status === "confirmed") {
      return NextResponse.json(
        {
          draft_id: draft.id,
          status: "confirmed",
          already_confirmed: true,
          message: "Draft already confirmed",
        },
        { status: 200 }
      );
    }

    // Check if draft is still pending
    if (draft.status !== "pending") {
      return NextResponse.json(
        { error: `Cannot confirm draft with status: ${draft.status}` },
        { status: 409 }
      );
    }

    // Check if draft has expired
    if (new Date(draft.expires_at) < new Date()) {
      // Update status to expired
      await db
        .update(pendingIngests)
        .set({ status: "expired", updated_at: new Date() })
        .where(eq(pendingIngests.id, id));

      return NextResponse.json(
        { error: "Draft has expired" },
        { status: 410 }
      );
    }

    const payload = draft.parsed_payload as Record<string, unknown>;
    let resultId = "";
    let chiflowSync: { status: string; error?: string; response?: unknown } = { status: "skipped" };

    // Use transaction for DB operations
    await db.transaction(async (tx) => {
      // Find vehicle - try UUID first (payload.vehicle_id), then name (payload.vehicle),
      // fallback to first vehicle
      let vehicleId: string | null = null;

      if (payload.vehicle_id) {
        const vehicleByUuid = await tx
          .select({ id: vehicles.id })
          .from(vehicles)
          .where(eq(vehicles.id, payload.vehicle_id as string))
          .limit(1);

        if (vehicleByUuid.length > 0) {
          vehicleId = vehicleByUuid[0].id;
        }
      }

      if (!vehicleId && payload.vehicle) {
        const vehicleByName = await tx
          .select({ id: vehicles.id })
          .from(vehicles)
          .where(eq(vehicles.name, payload.vehicle as string))
          .limit(1);

        if (vehicleByName.length > 0) {
          vehicleId = vehicleByName[0].id;
        }
      }

      // Fallback: get first vehicle
      if (!vehicleId) {
        const firstVehicle = await tx
          .select({ id: vehicles.id })
          .from(vehicles)
          .orderBy(vehicles.created_at)
          .limit(1);

        if (firstVehicle.length > 0) {
          vehicleId = firstVehicle[0].id;
        }
      }

      if (!vehicleId) {
        throw new Error("No vehicle found. Please create a vehicle first.");
      }

      // Konfigurasi kendaraan + anchor odometer untuk resolusi deterministik
      const vehicleRow = await tx
        .select({
          currentOdometerKm: vehicles.current_odometer_km,
          tankCapacityLiters: vehicles.tank_capacity_liters,
          fuelBarsMax: vehicles.fuel_bars_max,
        })
        .from(vehicles)
        .where(eq(vehicles.id, vehicleId))
        .limit(1);

      const lastAnchorOdometerKm = Number(vehicleRow[0]?.currentOdometerKm ?? 0);
      const tankCapacityLiters = Number(vehicleRow[0]?.tankCapacityLiters ?? 0);
      const fuelBarsMax = Number(vehicleRow[0]?.fuelBarsMax ?? 10) || 10;

      // Snapshot terakhir kendaraan (untuk previousTripKm)
      const prevSnapshot = await tx
        .select({
          tripKm: telemetrySnapshots.trip_km,
          fuelBars: telemetrySnapshots.fuel_bars,
        })
        .from(telemetrySnapshots)
        .where(eq(telemetrySnapshots.vehicle_id, vehicleId))
        .orderBy(desc(telemetrySnapshots.recorded_at))
        .limit(1);

      const previousTripKm =
        prevSnapshot.length > 0 ? Number(prevSnapshot[0].tripKm) : null;

      // Resolusi odometer TOTAL: exact dari payload, atau estimasi dari TRIP + anchor
      const odometer = resolveOdometer({
        odometerKm: payload.odometer_km as number | undefined,
        tripKm: payload.trip_km as number | undefined,
        previousTripKm,
        lastAnchorOdometerKm,
        isTripReset: payload.is_trip_reset === true,
      });

      const occurredAt = payload.occurred_at ? new Date(payload.occurred_at as string) : new Date();
      const idempotencyKey = `velopulse:${draft.target}:${draft.id}`;

      switch (draft.target) {
        case "velopulse_fuel_log": {
          // Insert fuel log
          const amountIdr = Number(payload.amount_idr ?? 0);
          const liters = Number(payload.liters ?? 0);
          const pricePerLiter = liters > 0 ? Math.round(amountIdr / liters) : 0;
          const fuelType = (payload.fuel_type as string | undefined) ?? null;

          const [inserted] = await tx
            .insert(fuelLogs)
            .values({
              vehicle_id: vehicleId,
              filled_at: occurredAt,
              odometer_km: odometer.estimatedOdometerKm.toString(),
              liters: liters.toString(),
              price_per_liter_idr: pricePerLiter.toString(),
              total_cost_idr: amountIdr.toString(),
              is_full_tank: Boolean(payload.is_full_tank ?? false),
              fuel_type: fuelType,
              idempotency_key: idempotencyKey,
            })
            .returning({ id: fuelLogs.id });

          resultId = inserted.id;

          // Update anchor odometer kendaraan
          if (odometer.newAnchorOdometerKm > 0) {
            await tx
              .update(vehicles)
              .set({ current_odometer_km: odometer.newAnchorOdometerKm.toString() })
              .where(eq(vehicles.id, vehicleId));
          }
          break;
        }

        case "velopulse_service_log": {
          // Insert maintenance log
          const amountIdr = Number(payload.amount_idr ?? 0);
          const workshopName = (payload.workshop_name as string) ?? (payload.service_type as string) ?? "Unknown Workshop";
          const notes = payload.notes as string | undefined;

          const [inserted] = await tx
            .insert(maintenanceLogs)
            .values({
              vehicle_id: vehicleId,
              serviced_at: occurredAt,
              odometer_km: odometer.estimatedOdometerKm.toString(),
              workshop_name: workshopName,
              total_cost_idr: amountIdr.toString(),
              notes: notes ?? null,
              idempotency_key: idempotencyKey,
            })
            .returning({ id: maintenanceLogs.id });

          resultId = inserted.id;

          // Update anchor odometer kendaraan
          if (odometer.newAnchorOdometerKm > 0) {
            await tx
              .update(vehicles)
              .set({ current_odometer_km: odometer.newAnchorOdometerKm.toString() })
              .where(eq(vehicles.id, vehicleId));
          }
          break;
        }

        case "velopulse_telemetry": {
          // For telemetry, we need a trip cycle
          // Find or create active trip cycle for this vehicle
          let tripCycleId: string | null = null;

          const activeCycle = await tx
            .select({ id: tripCycles.id })
            .from(tripCycles)
            .where(
              sql`${tripCycles.vehicle_id} = ${vehicleId} AND ${tripCycles.status} = 'active'`
            )
            .orderBy(desc(tripCycles.started_at))
            .limit(1);

          if (activeCycle.length > 0) {
            tripCycleId = activeCycle[0].id;
          } else {
            // Create new trip cycle
            const [newCycle] = await tx
              .insert(tripCycles)
              .values({
                vehicle_id: vehicleId,
                start_odometer_km: odometer.estimatedOdometerKm.toString(),
                status: "active",
              })
              .returning({ id: tripCycles.id });
            tripCycleId = newCycle.id;
          }

          if (!tripCycleId) {
            throw new Error("Failed to create or find trip cycle");
          }

          // Snapshot terakhir pada trip cycle ini (untuk ΔTRIP & ΔV)
          const prevCycleSnapshot = await tx
            .select({
              tripKm: telemetrySnapshots.trip_km,
              fuelBars: telemetrySnapshots.fuel_bars,
            })
            .from(telemetrySnapshots)
            .where(eq(telemetrySnapshots.trip_cycle_id, tripCycleId))
            .orderBy(desc(telemetrySnapshots.recorded_at))
            .limit(1);

          const tripKm = Number(payload.trip_km ?? 0);
          const avgKmPerL = Number(payload.avg_km_per_l ?? 0);
          const fuelBars = Number(payload.fuel_bars ?? 0);

          // Perhitungan deterministik yang sama dengan ingestTelemetry()
          const calculation = computeTelemetryFields({
            tripKm,
            avgKmPerL,
            fuelBars,
            prevTripKm:
              prevCycleSnapshot.length > 0 ? Number(prevCycleSnapshot[0].tripKm) : 0,
            prevFuelBars:
              prevCycleSnapshot.length > 0 ? prevCycleSnapshot[0].fuelBars : 0,
            tankCapacityLiters,
            fuelBarsMax,
            hasPrevSnapshot: prevCycleSnapshot.length > 0,
          });

          const [inserted] = await tx
            .insert(telemetrySnapshots)
            .values({
              vehicle_id: vehicleId,
              trip_cycle_id: tripCycleId,
              recorded_at: occurredAt,
              odometer_km: odometer.estimatedOdometerKm.toString(),
              trip_km: tripKm.toString(),
              avg_km_per_l: avgKmPerL.toString(),
              fuel_bars: fuelBars,
              session_distance_km: calculation.deltaTripKm.toString(),
              session_fuel_liters: calculation.fuelUsedLiters.toString(),
              session_avg_km_per_l:
                calculation.sessionAvgKmPerL !== null
                  ? calculation.sessionAvgKmPerL.toString()
                  : null,
              estimated_remaining_liters: calculation.estimatedRemainingLiters.toString(),
              estimated_remaining_km: calculation.estimatedRemainingKm.toString(),
              source: "discord",
              raw_input: payload,
              idempotency_key: idempotencyKey,
            })
            .returning({ id: telemetrySnapshots.id });

          resultId = inserted.id;

          // Update trip cycle with latest data
          await tx
            .update(tripCycles)
            .set({
              latest_trip_km: tripKm.toString(),
              latest_avg_km_per_l: avgKmPerL.toString(),
              latest_fuel_bars: fuelBars,
            })
            .where(eq(tripCycles.id, tripCycleId));

          // Update anchor odometer kendaraan
          if (odometer.newAnchorOdometerKm > 0) {
            await tx
              .update(vehicles)
              .set({ current_odometer_km: odometer.newAnchorOdometerKm.toString() })
              .where(eq(vehicles.id, vehicleId));
          }
          break;
        }

        default:
          throw new Error(`Unknown target: ${draft.target}`);
      }

      // Update draft status to confirmed
      await tx
        .update(pendingIngests)
        .set({ status: "confirmed", updated_at: new Date() })
        .where(eq(pendingIngests.id, id));
    });

    // After successful DB transaction, trigger Chiflow bridge for fuel_log and service_log
    if (draft.target === "velopulse_fuel_log" || draft.target === "velopulse_service_log") {
      const amountIdr = Number(payload.amount_idr ?? 0);

      if (amountIdr > 0) {
        const chiflowBaseUrl = process.env.CHIFLOW_API_BASE_URL;
        const chiflowApiKey = process.env.CHIFLOW_API_KEY;

        if (chiflowBaseUrl && chiflowApiKey) {
          try {
            const category = draft.target === "velopulse_fuel_log" ? "fuel" : "maintenance";
            const serviceType = payload.service_type as string | undefined;
            const notes = payload.notes as string | undefined;

            const chiflowPayload = {
              idempotency_key: `velopulse:${draft.target}:${draft.id}`,
              source: "velopulse",
              type: "expense",
              amount_idr: amountIdr,
              category: category,
              occurred_at: payload.occurred_at ?? new Date().toISOString(),
              notes: notes ?? (serviceType ? `Service: ${serviceType}` : undefined),
            };

            const response = await fetch(`${chiflowBaseUrl}/api/v1/bot/ingest`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${chiflowApiKey}`,
              },
              body: JSON.stringify(chiflowPayload),
            });

            if (response.ok) {
              const responseData = await response.json();
              chiflowSync = { status: "synced", response: responseData };
            } else {
              const errorText = await response.text();
              chiflowSync = { status: "failed", error: `Chiflow API returned ${response.status}: ${errorText}` };
            }
          } catch (error) {
            chiflowSync = {
              status: "failed",
              error: error instanceof Error ? error.message : "Unknown error",
            };
          }
        } else {
          chiflowSync = { status: "skipped", error: "Chiflow credentials not configured" };
        }
      } else {
        chiflowSync = { status: "skipped", error: "Amount is 0 or not provided" };
      }

      // Catat hasil bridge ke kolom status sync agar cron tidak mengirim ulang
      if (chiflowSync.status === "synced" || chiflowSync.status === "failed") {
        const syncStatus = chiflowSync.status === "synced" ? "synced" : "failed";
        if (draft.target === "velopulse_fuel_log") {
          await db
            .update(fuelLogs)
            .set({ chiflow_sync_status: syncStatus })
            .where(eq(fuelLogs.id, resultId));
        } else {
          await db
            .update(maintenanceLogs)
            .set({ chiflow_sync_status: syncStatus })
            .where(eq(maintenanceLogs.id, resultId));
        }
      }
    }

    return NextResponse.json(
      {
        draft_id: id,
        status: "confirmed",
        entity_id: resultId,
        target: draft.target,
        chiflow_sync: chiflowSync,
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}