import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock @/db agar tidak memerlukan DATABASE_URL saat module diimpor
vi.mock("@/db", () => ({
  db: {
    select: vi.fn(),
    update: vi.fn(),
    insert: vi.fn(),
    transaction: vi.fn(async (fn: any) => fn({
      select: vi.fn(),
      update: vi.fn(),
      insert: vi.fn(),
    })),
  },
}));

import { sendToChiflow, resetCircuitBreaker } from "./chiflow-bridge.service";

const originalEnv = process.env;
const originalFetch = global.fetch;

beforeEach(() => {
  process.env = { ...originalEnv };
  process.env.CHIFLOW_API_BASE_URL = "http://localhost:4000";
  process.env.CHIFLOW_API_KEY = "test-api-key";
  process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
  resetCircuitBreaker();
  global.fetch = vi.fn() as unknown as typeof fetch;
});

afterEach(() => {
  process.env = originalEnv;
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

const payload = {
  idempotency_key: "test-key-001",
  source: "velopulse" as const,
  type: "expense" as const,
  amount_idr: 75000,
  category: "fuel" as const,
  occurred_at: "2026-12-23T10:00:00Z",
  notes: "BBM: Pertalite",
} as const;

function mockFetch(response: Response | ((url: string, init: RequestInit) => Promise<Response>)) {
  if (typeof response === "function") {
    global.fetch = vi.fn(response) as unknown as typeof fetch;
  } else {
    // Clone response setiap panggilan karena body Response hanya bisa dibaca sekali.
    // Tanpa clone, retry kedua akan gagal saat memanggil response.text().
    global.fetch = vi.fn(async () => response.clone()) as unknown as typeof fetch;
  }
}

describe("sendToChiflow", () => {
  it("mengembalikan error bila credentials tidak dikonfigurasi", async () => {
    delete process.env.CHIFLOW_API_BASE_URL;
    delete process.env.CHIFLOW_API_KEY;

    const result = await sendToChiflow(payload);

    expect(result.success).toBe(false);
    expect(result.error).toBe("Chiflow API credentials not configured");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("mengembalikan sukses saat Chiflow merespons 200", async () => {
    mockFetch(
      new Response(JSON.stringify({ ledger_entry_id: "led-123", already_synced: false }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const result = await sendToChiflow(payload);

    expect(result.success).toBe(true);
    expect(result.statusCode).toBe(200);
    expect(result.ledgerEntryId).toBe("led-123");
    expect(result.alreadySynced).toBe(false);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it("mengembalikan already_synced=true saat Chiflow melaporkan duplikat", async () => {
    mockFetch(
      new Response(JSON.stringify({ ledger_entry_id: "led-123", already_synced: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const result = await sendToChiflow(payload);

    expect(result.success).toBe(true);
    expect(result.alreadySynced).toBe(true);
  });

  it("tidak retry pada error 400 (client error non-429)", async () => {
    mockFetch(
      new Response(JSON.stringify({ error: "invalid payload" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    );

    const result = await sendToChiflow(payload, 3);

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(400);
    expect(global.fetch).toHaveBeenCalledTimes(1); // tidak retry
  });

  it("retry otomatis pada 500 lalu sukses di percobaan ke-2", async () => {
    let callCount = 0;
    mockFetch(async () => {
      callCount++;
      if (callCount === 1) {
        return new Response(JSON.stringify({ error: "internal error" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ledger_entry_id: "led-retry" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const result = await sendToChiflow(payload, 3, 10);

    expect(result.success).toBe(true);
    expect(result.ledgerEntryId).toBe("led-retry");
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it("gagal setelah semua retry habis pada 500 berulang", async () => {
    mockFetch(
      new Response(JSON.stringify({ error: "internal error" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    );

    const result = await sendToChiflow(payload, 2, 10);

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(500);
    expect(global.fetch).toHaveBeenCalledTimes(3); // 1 awal + 2 retry
  });

  it("retry pada error jaringan (fetch melempar)", async () => {
    let callCount = 0;
    mockFetch(async () => {
      callCount++;
      if (callCount < 3) {
        throw new Error("ECONNREFUSED");
      }
      return new Response(JSON.stringify({ ledger_entry_id: "led-network" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const result = await sendToChiflow(payload, 3, 10);

    expect(result.success).toBe(true);
    expect(result.ledgerEntryId).toBe("led-network");
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });

  it("mengirim Authorization header dengan Bearer token", async () => {
    mockFetch(
      new Response(JSON.stringify({ ledger_entry_id: "led-auth" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    await sendToChiflow(payload);

    const [url, init] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("http://localhost:4000/api/v1/bot/ingest");
    expect(init?.headers).toMatchObject({
      Authorization: "Bearer test-api-key",
      "Content-Type": "application/json",
    });
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify(payload));
  });

  it("membuka circuit breaker setelah 5 kegagalan berturut-turut", async () => {
    mockFetch(
      new Response(JSON.stringify({ error: "down" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    );

    // 5 kegagalan (tanpa retry) → circuit breaker open
    for (let i = 0; i < 5; i++) {
      await sendToChiflow(payload, 0, 1);
    }

    const callsBefore = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.length;

    // Panggilan berikutnya harus ditolak tanpa memanggil fetch
    const result = await sendToChiflow(payload, 0, 1);

    expect(result.success).toBe(false);
    expect(result.error).toContain("circuit breaker is open");
    expect((global.fetch as ReturnType<typeof vi.fn>).mock.calls.length).toBe(callsBefore);
  });

  it("reset circuit breaker memulihkan pengiriman", async () => {
    mockFetch(
      new Response(JSON.stringify({ error: "down" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    );

    for (let i = 0; i < 5; i++) {
      await sendToChiflow(payload, 0, 1);
    }

    // Setelah reset, request boleh dikirim lagi
    resetCircuitBreaker();
    mockFetch(
      new Response(JSON.stringify({ ledger_entry_id: "led-recovered" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const result = await sendToChiflow(payload, 0, 1);

    expect(result.success).toBe(true);
    expect(result.ledgerEntryId).toBe("led-recovered");
  });
});
