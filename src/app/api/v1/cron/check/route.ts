import { NextRequest, NextResponse } from "next/server";
import { processPendingSyncBatch } from "@/services/chiflow-bridge.service";

/**
 * POST /api/v1/cron/check
 * Cron endpoint to process pending Chiflow sync items.
 * Should be called by a cron scheduler (e.g., every 5 minutes).
 * Optionally protected by a cron secret header.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // Optional: verify cron secret for security
    const cronSecret = request.headers.get("x-cron-secret");
    const expectedSecret = process.env.CRON_SECRET;

    if (expectedSecret && cronSecret !== expectedSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await processPendingSyncBatch();

    return NextResponse.json({
      success: true,
      processed: result.processed,
      succeeded: result.succeeded,
      failed: result.failed,
      errors: result.errors,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}