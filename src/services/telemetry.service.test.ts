import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Helper untuk membuat mock chainable Drizzle: select().from().where().orderBy().limit()
// db.select() harus mengembalikan objek dengan .from(), .where(), .orderBy(), .limit() secara sinkron
function makeChainableMock(resolvedValue: any) {
  const limit = vi.fn().mockResolvedValue(resolvedValue);
  const orderBy = vi.fn().mockReturnValue({ limit });
  const where = vi.fn().mockReturnValue({ orderBy, limit });
  const from = vi.fn().mockReturnValue({ where, orderBy, limit });
  return { from, where, orderBy, limit };
}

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

import {
  computeTelemetryFields,
  ingestTelemetry,
  getVehicleTelemetrySummary,
  getTelemetryHistory,
} from "./telemetry.service";
import { db } from "@/db";
import {
  calculateDeltaTrip,
  calculateFuelUsed,
  calculateSessionAvg,
  calculateRemainingLiters,
  calculateRemainingKm,
  calculateWearPercentage,
  roundPrecision,
} from "@/lib/math";

const originalEnv = process.env;

beforeEach(() => {
  process.env = { ...originalEnv };
  process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
  vi.resetAllMocks();
});

afterEach(() => {
  process.env = originalEnv;
  vi.restoreAllMocks();
});

describe("computeTelemetryFields (pure function)", () => {
  const baseInput = {
    tripKm: 100,
    avgKmPerL: 20,
    fuelBars: 5,
    prevTripKm: 50,
    prevFuelBars: 8,
    tankCapacityLiters: 40,
    fuelBarsMax: 10,
    hasPrevSnapshot: true,
  };

  it("should calculate delta trip correctly", () => {
    const result = computeTelemetryFields(baseInput);
    expect(result.deltaTripKm).toBe(50);
  });

  it("should calculate fuel used correctly", () => {
    const result = computeTelemetryFields(baseInput);
    expect(result.fuelUsedLiters).toBeCloseTo(2.5); // 50 / 20
  });

  it("should calculate session avg when deltaV > 0.01", () => {
    const result = computeTelemetryFields(baseInput);
    // deltaV = (8 - 5) * (40/10) = 12 liters
    // sessionAvg = 50 / 12 = 4.166...
    expect(result.sessionAvgKmPerL).toBeCloseTo(4.17, 1);
  });

  it("should return null sessionAvg when no prev snapshot", () => {
    const result = computeTelemetryFields({ ...baseInput, hasPrevSnapshot: false });
    expect(result.sessionAvgKmPerL).toBeNull();
  });

  it("should handle TRIP reset (curr < prev)", () => {
    const result = computeTelemetryFields({
      ...baseInput,
      tripKm: 10,
      prevTripKm: 100,
    });
    expect(result.deltaTripKm).toBe(10);
  });

  it("should clamp remaining liters to 0 when exceeded", () => {
    const result = computeTelemetryFields({
      ...baseInput,
      tripKm: 1000,
      avgKmPerL: 5, // fuelUsed = 200 liters, exceeds 40L tank
    });
    expect(result.estimatedRemainingLiters).toBe(0);
    expect(result.estimatedRemainingKm).toBe(0);
  });

  it("should round precision to 2 decimals", () => {
    const result = computeTelemetryFields({
      ...baseInput,
      tripKm: 33,
      avgKmPerL: 7,
    });
    expect(result.deltaTripKm).toBeCloseTo(33, 1);
    expect(result.fuelUsedLiters).toBeCloseTo(4.71, 1);
  });
});

describe("calculateDeltaTrip (edge cases)", () => {
  it("should return positive delta when curr > prev", () => {
    expect(calculateDeltaTrip(100, 50)).toBe(50);
  });

  it("should return curr when curr < prev (TRIP reset)", () => {
    expect(calculateDeltaTrip(10, 100)).toBe(10);
  });

  it("should return 0 when curr < prev and curr is 0", () => {
    expect(calculateDeltaTrip(0, 100)).toBe(0);
  });

  it("should return 0 when curr === prev", () => {
    expect(calculateDeltaTrip(50, 50)).toBe(0);
  });
});

describe("calculateFuelUsed (edge cases)", () => {
  it("should return trip / avg", () => {
    expect(calculateFuelUsed(100, 10)).toBe(10);
  });

  it("should return 0 when avg is 0", () => {
    expect(calculateFuelUsed(100, 0)).toBe(0);
  });

  it("should return 0 when avg is negative", () => {
    expect(calculateFuelUsed(100, -5)).toBe(0);
  });
});

describe("calculateSessionAvg (edge cases)", () => {
  it("should return deltaTrip / deltaV when both valid", () => {
    expect(calculateSessionAvg(100, 10)).toBe(10);
  });

  it("should return null when deltaV <= 0.01", () => {
    expect(calculateSessionAvg(100, 0.01)).toBeNull();
    expect(calculateSessionAvg(100, 0)).toBeNull();
  });

  it("should return null when deltaTrip <= 0", () => {
    expect(calculateSessionAvg(0, 10)).toBeNull();
    expect(calculateSessionAvg(-10, 10)).toBeNull();
  });
});

describe("calculateRemainingLiters (edge cases)", () => {
  it("should return tankCapacity - usedCurr", () => {
    expect(calculateRemainingLiters(40, 10)).toBe(30);
  });

  it("should return 0 when used exceeds tank capacity", () => {
    expect(calculateRemainingLiters(40, 50)).toBe(0);
  });
});

describe("calculateRemainingKm (edge cases)", () => {
  it("should return remainingLiters * avgKmPerL", () => {
    expect(calculateRemainingKm(10, 15)).toBe(150);
  });

  it("should return 0 when remaining liters is 0", () => {
    expect(calculateRemainingKm(0, 15)).toBe(0);
  });
});

describe("calculateWearPercentage (edge cases)", () => {
  it("should calculate wear percentage correctly", () => {
    expect(calculateWearPercentage(1000, 500, 1000, 1)).toBe(50);
  });

  it("should return 0 when intervalKm is 0", () => {
    expect(calculateWearPercentage(1000, 500, 0, 1)).toBe(0);
  });

  it("should apply load multiplier", () => {
    expect(calculateWearPercentage(1000, 500, 1000, 1.5)).toBe(75);
  });

  it("should cap at 1000%", () => {
    expect(calculateWearPercentage(10000, 0, 100, 1)).toBe(1000);
  });

  it("should not go below 0", () => {
    expect(calculateWearPercentage(100, 500, 1000, 1)).toBe(0);
  });
});

describe("roundPrecision", () => {
  it("should round to 2 decimal places by default", () => {
    expect(roundPrecision(3.14159)).toBe(3.14);
  });

  it("should round to specified precision", () => {
    expect(roundPrecision(3.14159, 4)).toBe(3.1416);
  });

  it("should handle whole numbers", () => {
    expect(roundPrecision(5)).toBe(5);
  });
});

describe("ingestTelemetry (with mocked DB)", () => {
  const mockDb = db as any;

  const validInput = {
    vehicleId: "veh-001",
    tripCycleId: "tc-001",
    odometerKm: 1000,
    tripKm: 50,
    avgKmPerL: 20,
    fuelBars: 5,
    source: "web",
    rawInput: { foo: "bar" },
    idempotencyKey: "idem-001",
  };

  it("should return existing snapshot when idempotency key matches", async () => {
    // First select: existing idempotency
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([{ id: "snap-existing" }]));
    // Second select: getTelemetryCalculation (no prev snapshot)
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));

    const result = await ingestTelemetry(validInput);

    expect(result.snapshotId).toBe("snap-existing");
    expect(mockDb.insert).not.toHaveBeenCalled();
  });

  it("should insert new snapshot when no existing idempotency key", async () => {
    // First select: no existing idempotency
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));
    // Second select: vehicle lookup
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([{ tankCapacityLiters: "40", fuelBarsMax: 10 }])
    );
    // Third select: no prev snapshot
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));
    // Insert
    (mockDb.insert as any).mockReturnValue({
      values: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([{ id: "snap-new" }]),
      }),
    });
    // Update trip cycle
    (mockDb.update as any).mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    });

    const result = await ingestTelemetry(validInput);

    expect(result.snapshotId).toBe("snap-new");
    expect(mockDb.insert).toHaveBeenCalled();
  });

  it("should throw error when vehicle not found", async () => {
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([])); // no existing idempotency
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([])); // no vehicle

    await expect(ingestTelemetry(validInput)).rejects.toThrow(
      "Vehicle veh-001 not found"
    );
  });
});

describe("getVehicleTelemetrySummary (with mocked DB)", () => {
  const mockDb = db as any;

  it("should return null when vehicle not found", async () => {
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));

    const result = await getVehicleTelemetrySummary("veh-nonexistent");
    expect(result).toBeNull();
  });

  it("should return summary with vehicle data", async () => {
    // Vehicle select
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          name: "Motor A",
          merk: "Honda",
          tipe: "Beat",
          plateNumber: "B 1234 ABC",
          currentOdometerKm: "5000",
        },
      ])
    );
    // Latest snapshot select
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));
    // Trip cycle select
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          latestTripKm: "100",
          latestAvgKmPerL: "20",
          latestFuelBars: 5,
        },
      ])
    );

    const result = await getVehicleTelemetrySummary("veh-001");

    expect(result).not.toBeNull();
    expect(result!.name).toBe("Motor A");
    expect(result!.plateNumber).toBe("B 1234 ABC");
    expect(result!.latestTripKm).toBe(100);
  });
});

describe("getTelemetryHistory (with mocked DB)", () => {
  const mockDb = db as any;

  it("should return empty array when no history", async () => {
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));

    const result = await getTelemetryHistory("veh-001");
    expect(result).toEqual([]);
  });

  it("should return mapped history items", async () => {
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          id: "snap-1",
          recordedAt: new Date("2026-12-24T10:00:00Z"),
          odometerKm: "1000",
          tripKm: "50",
          avgKmPerL: "20",
          fuelBars: 5,
          sessionDistanceKm: "50",
          sessionFuelLiters: "2.5",
          sessionAvgKmPerL: "20",
          estimatedRemainingLiters: "37.5",
          estimatedRemainingKm: "750",
        },
      ])
    );

    const result = await getTelemetryHistory("veh-001");

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("snap-1");
    expect(result[0].odometerKm).toBe(1000);
    expect(result[0].tripKm).toBe(50);
    expect(result[0].fuelBars).toBe(5);
    expect(result[0].sessionAvgKmPerL).toBe(20);
  });
});
