import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { pendingIngests } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireBotAuth } from "@/lib/bot-auth";

/**
 * Zod schema for updating a draft.
 */
const UpdateDraftSchema = z.object({
  parsed_payload: z.record(z.string(), z.unknown()),
});

export type UpdateDraftRequest = z.infer<typeof UpdateDraftSchema>;

/**
 * GET /api/v1/bot/draft/[id]
 * Fetch a draft by ID. Returns status, parsed_payload, and expiry.
 * Allows Hermes to check whether a draft is still pending before confirming.
 */
export async function GET(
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
      .where(eq(pendingIngests.id, id))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    const draft = existing[0];

    return NextResponse.json(
      {
        draft_id: draft.id,
        idempotency_key: draft.idempotency_key,
        source: draft.source,
        target: draft.target,
        status: draft.status,
        raw_input: draft.raw_input,
        discord_channel_id: draft.discord_channel_id,
        discord_message_id: draft.discord_message_id,
        parsed_payload: draft.parsed_payload,
        expires_at: draft.expires_at,
        created_at: draft.created_at,
        updated_at: draft.updated_at,
        is_expired: new Date(draft.expires_at) < new Date(),
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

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
      return "Draft updated";
  }
}

/**
 * PATCH /api/v1/bot/draft/[id]
 * Update a pending draft's parsed_payload.
 * Only allowed if status is still 'pending'.
 */
export async function PATCH(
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
    const body = await request.json();

    // Validate request body with Zod
    const validationResult = UpdateDraftSchema.safeParse(body);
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

    // Fetch the draft
    const existing = await db
      .select({
        id: pendingIngests.id,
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

    // Check if draft is still pending
    if (draft.status !== "pending") {
      return NextResponse.json(
        { error: `Cannot edit draft with status: ${draft.status}` },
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

    // Update parsed_payload
    const [updated] = await db
      .update(pendingIngests)
      .set({
        parsed_payload: input.parsed_payload,
        updated_at: new Date(),
      })
      .where(eq(pendingIngests.id, id))
      .returning({
        id: pendingIngests.id,
        status: pendingIngests.status,
        target: pendingIngests.target,
        parsed_payload: pendingIngests.parsed_payload,
        expires_at: pendingIngests.expires_at,
      });

    return NextResponse.json(
      {
        draft_id: updated.id,
        status: updated.status,
        summary_preview: generateSummaryPreview(updated.target, updated.parsed_payload as Record<string, unknown>),
        parsed_payload: updated.parsed_payload,
        expires_at: updated.expires_at,
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}