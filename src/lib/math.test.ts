import {
  safeDivide,
  calculateDeltaTrip,
  calculateFuelUsed,
  calculateSessionAvg,
  calculateRemainingLiters,
  calculateRemainingKm,
  calculateWearPercentage,
  roundPrecision,
} from "@/lib/math";

describe("safeDivide", () => {
  it("should return division result for normal inputs", () => {
    expect(safeDivide(10, 2)).toBe(5);
  });

  it("should return null when denominator is zero", () => {
    expect(safeDivide(10, 0)).toBeNull();
  });

  it("should return null when denominator is near zero", () => {
    expect(safeDivide(10, 0.001)).toBeNull();
  });

  it("should handle negative numbers", () => {
    expect(safeDivide(-10, 2)).toBe(-5);
  });
});

describe("calculateDeltaTrip", () => {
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

describe("calculateFuelUsed", () => {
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

describe("calculateSessionAvg", () => {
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

describe("calculateRemainingLiters", () => {
  it("should return tankCapacity - usedCurr", () => {
    expect(calculateRemainingLiters(40, 10)).toBe(30);
  });

  it("should return 0 when used exceeds tank capacity", () => {
    expect(calculateRemainingLiters(40, 50)).toBe(0);
  });
});

describe("calculateRemainingKm", () => {
  it("should return remainingLiters * avgKmPerL", () => {
    expect(calculateRemainingKm(10, 15)).toBe(150);
  });

  it("should return 0 when remaining liters is 0", () => {
    expect(calculateRemainingKm(0, 15)).toBe(0);
  });
});

describe("calculateWearPercentage", () => {
  it("should calculate wear percentage correctly", () => {
    // (1000 - 500) / 1000 * 100 * 1 = 50
    expect(calculateWearPercentage(1000, 500, 1000, 1)).toBe(50);
  });

  it("should return 0 when intervalKm is 0", () => {
    expect(calculateWearPercentage(1000, 500, 0, 1)).toBe(0);
  });

  it("should apply load multiplier", () => {
    // (1000 - 500) / 1000 * 100 * 1.5 = 75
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