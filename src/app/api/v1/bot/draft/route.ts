import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { pendingIngests } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { requireBotAuth } from "@/lib/bot-auth";

/**
 * Zod schema for creating a draft.
 */
const CreateDraftSchema = z.object({
  idempotency_key: z.string().min(1, "Idempotency key is required"),
  source: z.string().default("discord"),
  target: z.enum(["velopulse_fuel_log", "velopulse_service_log", "velopulse_telemetry"]),
  raw_input: z.string().nullable().optional(),
  discord_channel_id: z.string().nullable().optional(),
  discord_message_id: z.string().nullable().optional(),
  parsed_payload: z.record(z.string(), z.unknown()),
});

export type CreateDraftRequest = z.infer<typeof CreateDraftSchema>;

/**
 * Generate a summary preview from parsed_payload based on target type.
 */
function generateSummaryPreview(target: string, payload: Record<string, unknown>): string {
  switch (target) {
    case "velopulse_fuel_log": {
      const vehicle = payload.vehicle as string | undefined;
      const fuelType = payload.fuel_type as string | undefined;
      const amountIdr = payload.amount_idr as number | undefined;
      const liters = payload.liters as number | undefined;
      const odometer = payload.odometer_km as number | undefined;
      return `Fuel: ${vehicle ?? "Unknown vehicle"} - ${fuelType ?? "Unknown fuel"} - ${amountIdr ? `Rp ${amountIdr.toLocaleString("id-ID")}` : "Unknown amount"} - ${liters ? `${liters}L` : "Unknown liters"} - ODO: ${odometer ?? "Unknown"} km`;
    }
    case "velopulse_service_log": {
      const vehicle = payload.vehicle as string | undefined;
      const serviceType = payload.service_type as string | undefined;
      const amountIdr = payload.amount_idr as number | undefined;
      const odometer = payload.odometer_km as number | undefined;
      return `Service: ${vehicle ?? "Unknown vehicle"} - ${serviceType ?? "Unknown service"} - ${amountIdr ? `Rp ${amountIdr.toLocaleString("id-ID")}` : "Unknown amount"} - ODO: ${odometer ?? "Unknown"} km`;
    }
    case "velopulse_telemetry": {
      const vehicle = payload.vehicle as string | undefined;
      const odometer = payload.odometer_km as number | undefined;
      const tripKm = payload.trip_km as number | undefined;
      const avgKmPerL = payload.avg_km_per_l as number | undefined;
      const fuelBars = payload.fuel_bars as number | undefined;
      return `Telemetry: ${vehicle ?? "Unknown vehicle"} - ODO: ${odometer ?? "Unknown"} km - Trip: ${tripKm ?? "Unknown"} km - AVG: ${avgKmPerL ?? "Unknown"} km/L - Fuel: ${fuelBars ?? "Unknown"} bars`;
    }
    default:
      return "Draft created";
  }
}

/**
 * POST /api/v1/bot/draft
 * Create a new pending ingest draft (Human-in-the-Loop).
 * Idempotent: returns existing draft if idempotency_key already exists.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  // Validate bot authentication
  const authError = requireBotAuth(request);
  if (authError) {
    return authError;
  }

  try {
    const body = await request.json();

    // Validate request body with Zod
    const validationResult = CreateDraftSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: validationResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const input = validationResult.data;

    // Check idempotency - if key exists, return existing draft
    const existing = await db
      .select({
        id: pendingIngests.id,
        idempotency_key: pendingIngests.idempotency_key,
        source: pendingIngests.source,
        target: pendingIngests.target,
        status: pendingIngests.status,
        raw_input: pendingIngests.raw_input,
        discord_channel_id: pendingIngests.discord_channel_id,
        discord_message_id: pendingIngests.discord_message_id,
        parsed_payload: pendingIngests.parsed_payload,
        expires_at: pendingIngests.expires_at,
        created_at: pendingIngests.created_at,
        updated_at: pendingIngests.updated_at,
      })
      .from(pendingIngests)
      .where(eq(pendingIngests.idempotency_key, input.idempotency_key))
      .limit(1);

    if (existing.length > 0) {
      const draft = existing[0];
      return NextResponse.json(
        {
          draft_id: draft.id,
          status: draft.status,
          summary_preview: generateSummaryPreview(draft.target, draft.parsed_payload as Record<string, unknown>),
          parsed_payload: draft.parsed_payload,
          expires_at: draft.expires_at,
        },
        { status: 200 }
      );
    }

    // Create new draft with 24-hour expiry
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const [inserted] = await db
      .insert(pendingIngests)
      .values({
        idempotency_key: input.idempotency_key,
        source: input.source,
        target: input.target,
        status: "pending",
        raw_input: input.raw_input ?? null,
        discord_channel_id: input.discord_channel_id ?? null,
        discord_message_id: input.discord_message_id ?? null,
        parsed_payload: input.parsed_payload,
        expires_at: expiresAt,
      })
      .returning({
        id: pendingIngests.id,
        status: pendingIngests.status,
        target: pendingIngests.target,
        parsed_payload: pendingIngests.parsed_payload,
        expires_at: pendingIngests.expires_at,
      });

    return NextResponse.json(
      {
        draft_id: inserted.id,
        status: inserted.status,
        summary_preview: generateSummaryPreview(inserted.target, inserted.parsed_payload as Record<string, unknown>),
        parsed_payload: inserted.parsed_payload,
        expires_at: inserted.expires_at,
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}