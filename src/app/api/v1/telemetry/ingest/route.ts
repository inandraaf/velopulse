import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ingestTelemetry } from "@/services/telemetry.service";
import { requireBotAuth } from "@/lib/bot-auth";

/**
 * Zod schema for telemetry ingest request body.
 */
const IngestTelemetrySchema = z.object({
  vehicleId: z.string().uuid("Invalid vehicle ID"),
  tripCycleId: z.string().uuid("Invalid trip cycle ID"),
  odometerKm: z.number().nonnegative("Odometer must be non-negative"),
  tripKm: z.number().nonnegative("Trip km must be non-negative"),
  avgKmPerL: z.number().nonnegative("Average km per liter must be non-negative"),
  fuelBars: z.number().int().nonnegative().max(100, "Fuel bars must be 0-100"),
  source: z.string().optional(),
  rawInput: z.record(z.string(), z.unknown()).optional(),
  idempotencyKey: z.string().min(1, "Idempotency key is required"),
});

export type IngestTelemetryRequest = z.infer<typeof IngestTelemetrySchema>;

/**
 * POST /api/v1/telemetry/ingest
 * Ingest a new telemetry snapshot with deterministic calculations.
 * Supports idempotency via idempotency_key.
 * Requires `Authorization: Bearer <BOT_API_KEY>`.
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
    const validationResult = IngestTelemetrySchema.safeParse(body);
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

    const { snapshotId, calculation } = await ingestTelemetry(input);

    return NextResponse.json(
      {
        success: true,
        snapshotId,
        calculation,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";

    // Handle known errors
    if (message.includes("not found")) {
      return NextResponse.json({ error: message }, { status: 404 });
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}