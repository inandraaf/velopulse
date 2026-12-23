"use server";

import { revalidatePath } from "next/cache";
import { processPendingSyncBatch } from "@/services/chiflow-bridge.service";

export interface SyncChiflowResult {
  success: boolean;
  processed?: number;
  succeeded?: number;
  failed?: number;
  errors?: string[];
  error?: string;
}

export async function syncChiflow(): Promise<SyncChiflowResult> {
  try {
    const result = await processPendingSyncBatch();
    revalidatePath("/");
    revalidatePath("/logs");
    return {
      success: true,
      processed: result.processed,
      succeeded: result.succeeded,
      failed: result.failed,
      errors: result.errors,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal sinkronisasi",
    };
  }
}
