import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { pendingIngests } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireBotAuth } from "@/lib/bot-auth";

/**
 * POST /api/v1/bot/draft/[id]/cancel
 * Cancel a pending draft.
 * Idempotent: if already cancelled, returns success without error.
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
        status: pendingIngests.status,
      })
      .from(pendingIngests)
      .where(eq(pendingIngests.id, id))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    const draft = existing[0];

    // If already cancelled, return success (idempotent)
    if (draft.status === "cancelled") {
      return NextResponse.json(
        {
          draft_id: draft.id,
          status: "cancelled",
          message: "Draft already cancelled",
        },
        { status: 200 }
      );
    }

    // Only allow cancelling pending drafts
    if (draft.status !== "pending") {
      return NextResponse.json(
        { error: `Cannot cancel draft with status: ${draft.status}` },
        { status: 409 }
      );
    }

    // Update status to cancelled
    await db
      .update(pendingIngests)
      .set({ status: "cancelled", updated_at: new Date() })
      .where(eq(pendingIngests.id, id));

    return NextResponse.json(
      {
        draft_id: id,
        status: "cancelled",
        message: "Draft cancelled successfully",
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}