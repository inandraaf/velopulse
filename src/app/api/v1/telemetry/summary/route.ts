import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getVehicleTelemetrySummary } from "@/services/telemetry.service";
import { requireBotAuth } from "@/lib/bot-auth";

/**
 * Zod schema for query parameters.
 */
const SummaryQuerySchema = z.object({
  vehicleId: z.string().uuid("Invalid vehicle ID"),
});

export type SummaryQuery = z.infer<typeof SummaryQuerySchema>;

/**
 * GET /api/v1/telemetry/summary
 * Get telemetry summary for a vehicle.
 * Query param: ?vehicleId=<uuid>
 * Requires `Authorization: Bearer <BOT_API_KEY>`.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  // Validate bot authentication
  const authError = requireBotAuth(request);
  if (authError) {
    return authError;
  }

  try {
    const { searchParams } = new URL(request.url);

    // Validate query parameters with Zod
    const validationResult = SummaryQuerySchema.safeParse({
      vehicleId: searchParams.get("vehicleId"),
    });

    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: validationResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { vehicleId } = validationResult.data;

    const summary = await getVehicleTelemetrySummary(vehicleId);

    if (!summary) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}