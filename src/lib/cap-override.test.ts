import { describe, it, expect } from "vitest";
import { parseCapOverride, checkAdvanceCap } from "./ledger";

describe("موافقة تجاوز السقف", () => {
  const valid = {
    requested: 500000,
    capped_portion: 500000,
    cap: 250000,
    from_own_balance: 0,
    cap_percent: 50,
  };

  it("بتقرا الشكل الصح", () => {
    expect(parseCapOverride(valid)).toEqual(valid);
  });

  it("الحركة العادية مالهاش موافقة", () => {
    expect(parseCapOverride(null)).toBeNull();
  });

  it("بترفض أي شكل تاني بدل ما تقع", () => {
    // العمود jsonb — ممكن يتكتب فيه أي حاجة من SQL editor
    for (const bad of [
      "نص",
      42,
      [],
      {},
      { ...valid, cap: "٢٥٠٠" },
      { requested: 1 },
    ]) {
      expect(parseCapOverride(bad)).toBeNull();
    }
  });

  it("السحب من رصيد العامل الموجب مش تجاوز مهما كان كبير", () => {
    // عامل سايب ٢٠ ألف وطلب ١٥ منهم — دي فلوسه مش سلفة
    const r = checkAdvanceCap({
      requested: 1_500_000n,
      currentBalance: 2_000_000n,
      referenceSalary: 1_000_000n,
      capPercent: 50n,
    });
    expect(r.exceedsCap).toBe(false);
    expect(r.cappedPortion).toBe(0n);
    expect(r.fromOwnBalance).toBe(1_500_000n);
  });

  it("اللي فوق الرصيد الموجب هو اللي بيتقاس على السقف", () => {
    // رصيده ٢٠٠٠، طلب ٨٠٠٠ → ٦٠٠٠ سلفة، والسقف ٥٠٪ من ١٠٠٠٠ = ٥٠٠٠
    const r = checkAdvanceCap({
      requested: 800_000n,
      currentBalance: 200_000n,
      referenceSalary: 1_000_000n,
      capPercent: 50n,
    });
    expect(r.cappedPortion).toBe(600_000n);
    expect(r.cap).toBe(500_000n);
    expect(r.exceedsCap).toBe(true);
  });
});
