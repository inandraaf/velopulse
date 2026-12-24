import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Helper untuk membuat mock chainable Drizzle: select().from().where().orderBy().limit()
// Objek chainable juga thenable agar await bekerja di setiap titik (tanpa .limit())
function makeChainableMock(resolvedValue: any) {
  const chainable: any = {};
  const limit = vi.fn().mockResolvedValue(resolvedValue);
  const orderBy = vi.fn().mockReturnValue(chainable);
  const where = vi.fn().mockReturnValue(chainable);
  const from = vi.fn().mockReturnValue(chainable);
  chainable.from = from;
  chainable.where = where;
  chainable.orderBy = orderBy;
  chainable.limit = limit;
  chainable.then = (resolve: any) => resolve(resolvedValue);
  return chainable;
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
  installComponent,
  calculateComponentWear,
  getVehicleComponentWear,
  replaceComponent,
  logMaintenance,
  getMaintenanceHistory,
} from "./maintenance.service";
import { db } from "@/db";
import { calculateWearPercentage } from "@/lib/math";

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

describe("calculateWearPercentage (pure function)", () => {
  it("should calculate wear percentage correctly", () => {
    // (1500 - 1000) / 1000 * 100 * 1 = 50%
    expect(calculateWearPercentage(1500, 1000, 1000, 1)).toBe(50);
  });

  it("should return 0 when intervalKm is 0", () => {
    expect(calculateWearPercentage(1500, 1000, 0, 1)).toBe(0);
  });

  it("should apply load multiplier", () => {
    // (1500 - 1000) / 1000 * 100 * 1.5 = 75%
    expect(calculateWearPercentage(1500, 1000, 1000, 1.5)).toBe(75);
  });

  it("should cap at 1000%", () => {
    // (5000 - 1000) / 1000 * 100 * 1 = 400% -> capped at 1000%
    expect(calculateWearPercentage(5000, 1000, 1000, 1)).toBe(400);
  });

  it("should not go below 0", () => {
    // (500 - 1000) / 1000 * 100 * 1 = -50% -> clamped to 0
    expect(calculateWearPercentage(500, 1000, 1000, 1)).toBe(0);
  });
});

describe("installComponent (with mocked DB)", () => {
  const mockDb = db as any;

  const validInput = {
    vehicleId: "veh-001",
    templateId: "tmpl-001",
    installedOdometerKm: 10000,
    installedAt: new Date("2026-12-24T10:00:00Z"),
  };

  it("should install component and return next due odometer", async () => {
    // Template select
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          id: "tmpl-001",
          intervalKm: "5000",
          intervalMonths: 6,
          loadMultiplier: 1.2,
        },
      ])
    );
    // Insert
    (mockDb.insert as any).mockReturnValue({
      values: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([{ id: "inst-001" }]),
      }),
    });

    const result = await installComponent(validInput);

    expect(result.installationId).toBe("inst-001");
    // nextDue = 10000 + 5000 * 1.2 = 16000
    expect(result.nextDueOdometerKm).toBe(16000);
    expect(mockDb.insert).toHaveBeenCalled();
  });

  it("should throw error when template not found", async () => {
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));

    await expect(installComponent(validInput)).rejects.toThrow(
      "Component template tmpl-001 not found"
    );
  });
});

describe("calculateComponentWear (with mocked DB)", () => {
  const mockDb = db as any;

  it("should return null when installation not found", async () => {
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));

    const result = await calculateComponentWear("inst-nonexistent");
    expect(result).toBeNull();
  });

  it("should return null when template not found", async () => {
    // First select: installation found
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          id: "inst-001",
          templateId: "tmpl-001",
          vehicleId: "veh-001",
          installedOdometerKm: "10000",
          nextDueOdometerKm: "15000",
          status: "active",
        },
      ])
    );
    // Second select: template not found
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));

    const result = await calculateComponentWear("inst-001");
    expect(result).toBeNull();
  });

  it("should return null when vehicle not found", async () => {
    // First select: installation found
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          id: "inst-001",
          templateId: "tmpl-001",
          vehicleId: "veh-001",
          installedOdometerKm: "10000",
          nextDueOdometerKm: "15000",
          status: "active",
        },
      ])
    );
    // Second select: template found
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          name: "Oil Filter",
          category: "engine",
          intervalKm: "5000",
          intervalMonths: 6,
          loadMultiplier: 1,
        },
      ])
    );
    // Third select: vehicle not found
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));

    const result = await calculateComponentWear("inst-001");
    expect(result).toBeNull();
  });

  it("should calculate wear correctly for healthy component", async () => {
    // Installation
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          id: "inst-001",
          templateId: "tmpl-001",
          vehicleId: "veh-001",
          installedOdometerKm: "10000",
          nextDueOdometerKm: "15000",
          status: "active",
        },
      ])
    );
    // Template
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          name: "Oil Filter",
          category: "engine",
          intervalKm: "5000",
          intervalMonths: 6,
          loadMultiplier: 1,
        },
      ])
    );
    // Vehicle
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          currentOdometerKm: "12500",
        },
      ])
    );

    const result = await calculateComponentWear("inst-001");

    expect(result).not.toBeNull();
    expect(result!.installationId).toBe("inst-001");
    expect(result!.componentName).toBe("Oil Filter");
    expect(result!.category).toBe("engine");
    expect(result!.installedOdometerKm).toBe(10000);
    expect(result!.currentOdometerKm).toBe(12500);
    // wear = (12500 - 10000) / 5000 * 100 * 1 = 50%
    expect(result!.wearPercentage).toBe(50);
    expect(result!.wearStatus).toBe("healthy");
    // kmRemaining = 15000 - 12500 = 2500
    expect(result!.kmRemaining).toBe(2500);
    expect(result!.isDue).toBe(false);
    expect(result!.isOverdue).toBe(false);
  });

  it("should return warning status at 70% wear", async () => {
    // Installation
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          id: "inst-001",
          templateId: "tmpl-001",
          vehicleId: "veh-001",
          installedOdometerKm: "10000",
          nextDueOdometerKm: "15000",
          status: "active",
        },
      ])
    );
    // Template
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          name: "Brake Pads",
          category: "brake",
          intervalKm: "5000",
          intervalMonths: 6,
          loadMultiplier: 1,
        },
      ])
    );
    // Vehicle: 13500 km -> wear = (13500-10000)/5000*100 = 70%
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          currentOdometerKm: "13500",
        },
      ])
    );

    const result = await calculateComponentWear("inst-001");

    expect(result!.wearPercentage).toBe(70);
    expect(result!.wearStatus).toBe("warning");
    expect(result!.isDue).toBe(true);
    expect(result!.isOverdue).toBe(false);
  });

  it("should return critical status at 90% wear", async () => {
    // Installation
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          id: "inst-001",
          templateId: "tmpl-001",
          vehicleId: "veh-001",
          installedOdometerKm: "10000",
          nextDueOdometerKm: "15000",
          status: "active",
        },
      ])
    );
    // Template
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          name: "Timing Belt",
          category: "engine",
          intervalKm: "5000",
          intervalMonths: 6,
          loadMultiplier: 1,
        },
      ])
    );
    // Vehicle: 14500 km -> wear = (14500-10000)/5000*100 = 90%
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          currentOdometerKm: "14500",
        },
      ])
    );

    const result = await calculateComponentWear("inst-001");

    expect(result!.wearPercentage).toBe(90);
    expect(result!.wearStatus).toBe("critical");
    expect(result!.isDue).toBe(true);
    expect(result!.isOverdue).toBe(false);
  });

  it("should return overdue status at 100% wear", async () => {
    // Installation
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          id: "inst-001",
          templateId: "tmpl-001",
          vehicleId: "veh-001",
          installedOdometerKm: "10000",
          nextDueOdometerKm: "15000",
          status: "active",
        },
      ])
    );
    // Template
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          name: "Spark Plug",
          category: "engine",
          intervalKm: "5000",
          intervalMonths: 6,
          loadMultiplier: 1,
        },
      ])
    );
    // Vehicle: 15000 km -> wear = (15000-10000)/5000*100 = 100%
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          currentOdometerKm: "15000",
        },
      ])
    );

    const result = await calculateComponentWear("inst-001");

    expect(result!.wearPercentage).toBe(100);
    expect(result!.wearStatus).toBe("overdue");
    expect(result!.isDue).toBe(true);
    expect(result!.isOverdue).toBe(true);
    expect(result!.kmRemaining).toBe(0);
  });

  it("should apply load multiplier in wear calculation", async () => {
    // Installation
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          id: "inst-001",
          templateId: "tmpl-001",
          vehicleId: "veh-001",
          installedOdometerKm: "10000",
          nextDueOdometerKm: "15000",
          status: "active",
        },
      ])
    );
    // Template with loadMultiplier 1.5
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          name: "Clutch",
          category: "transmission",
          intervalKm: "5000",
          intervalMonths: 6,
          loadMultiplier: 1.5,
        },
      ])
    );
    // Vehicle: 12500 km -> wear = (12500-10000)/5000*100*1.5 = 75%
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          currentOdometerKm: "12500",
        },
      ])
    );

    const result = await calculateComponentWear("inst-001");

    expect(result!.wearPercentage).toBe(75);
    expect(result!.loadMultiplier).toBe(1.5);
    expect(result!.wearStatus).toBe("warning");
  });
});

describe("getVehicleComponentWear (with mocked DB)", () => {
  const mockDb = db as any;

  it("should return empty array when no active installations", async () => {
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));

    const result = await getVehicleComponentWear("veh-001");
    expect(result).toEqual([]);
  });

  it("should return wear calculations sorted by wear percentage desc", async () => {
    // First select: installations
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          id: "inst-001",
          templateId: "tmpl-001",
          installedOdometerKm: "10000",
          nextDueOdometerKm: "15000",
          status: "active",
        },
        {
          id: "inst-002",
          templateId: "tmpl-002",
          installedOdometerKm: "10000",
          nextDueOdometerKm: "15000",
          status: "active",
        },
      ])
    );

    // Mock calculateComponentWear via select chain for each installation
    // inst-001: wear 50%
    // inst-002: wear 80%
    (mockDb.select as any)
      .mockReturnValueOnce(
        makeChainableMock([
          {
            id: "inst-001",
            templateId: "tmpl-001",
            vehicleId: "veh-001",
            installedOdometerKm: "10000",
            nextDueOdometerKm: "15000",
            status: "active",
          },
        ])
      )
      .mockReturnValueOnce(
        makeChainableMock([
          {
            name: "Oil Filter",
            category: "engine",
            intervalKm: "5000",
            intervalMonths: 6,
            loadMultiplier: 1,
          },
        ])
      )
      .mockReturnValueOnce(
        makeChainableMock([{ currentOdometerKm: "12500" }])
      )
      .mockReturnValueOnce(
        makeChainableMock([
          {
            id: "inst-002",
            templateId: "tmpl-002",
            vehicleId: "veh-001",
            installedOdometerKm: "10000",
            nextDueOdometerKm: "15000",
            status: "active",
          },
        ])
      )
      .mockReturnValueOnce(
        makeChainableMock([
          {
            name: "Brake Pads",
            category: "brake",
            intervalKm: "5000",
            intervalMonths: 6,
            loadMultiplier: 1,
          },
        ])
      )
      .mockReturnValueOnce(
        makeChainableMock([{ currentOdometerKm: "14000" }])
      );

    const result = await getVehicleComponentWear("veh-001");

    expect(result).toHaveLength(2);
    // Sorted desc: inst-002 (80%) first, inst-001 (50%) second
    expect(result[0].installationId).toBe("inst-002");
    expect(result[0].wearPercentage).toBe(80);
    expect(result[1].installationId).toBe("inst-001");
    expect(result[1].wearPercentage).toBe(50);
  });
});

describe("replaceComponent (with mocked DB)", () => {
  const mockDb = db as any;

  it("should mark component as replaced", async () => {
    (mockDb.update as any).mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    });

    await replaceComponent("inst-001");

    expect(mockDb.update).toHaveBeenCalled();
  });
});

describe("logMaintenance (with mocked DB)", () => {
  const mockDb = db as any;

  const validInput = {
    vehicleId: "veh-001",
    servicedAt: new Date("2026-12-24T10:00:00Z"),
    odometerKm: 15000,
    workshopName: "Bengkel Jaya",
    totalCostIdr: 250000,
    notes: "Oil change",
    idempotencyKey: "maint-001",
  };

  it("should return existing log when idempotency key matches", async () => {
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([{ id: "log-existing" }])
    );

    const result = await logMaintenance(validInput);

    expect(result.logId).toBe("log-existing");
    expect(mockDb.insert).not.toHaveBeenCalled();
  });

  it("should insert new log when no existing idempotency key", async () => {
    // Select: no existing idempotency
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));
    // Insert
    (mockDb.insert as any).mockReturnValue({
      values: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([{ id: "log-new" }]),
      }),
    });

    const result = await logMaintenance(validInput);

    expect(result.logId).toBe("log-new");
    expect(mockDb.insert).toHaveBeenCalled();
  });
});

describe("getMaintenanceHistory (with mocked DB)", () => {
  const mockDb = db as any;

  it("should return empty array when no history", async () => {
    (mockDb.select as any).mockReturnValueOnce(makeChainableMock([]));

    const result = await getMaintenanceHistory("veh-001");
    expect(result).toEqual([]);
  });

  it("should return mapped history items", async () => {
    (mockDb.select as any).mockReturnValueOnce(
      makeChainableMock([
        {
          id: "log-1",
          servicedAt: new Date("2026-12-24T10:00:00Z"),
          odometerKm: "15000",
          workshopName: "Bengkel Jaya",
          totalCostIdr: "250000",
          notes: "Oil change",
        },
      ])
    );

    const result = await getMaintenanceHistory("veh-001");

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("log-1");
    expect(result[0].odometerKm).toBe(15000);
    expect(result[0].workshopName).toBe("Bengkel Jaya");
    expect(result[0].totalCostIdr).toBe(250000);
    expect(result[0].notes).toBe("Oil change");
  });
});
