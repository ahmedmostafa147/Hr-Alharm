import { describe, it, expect } from "vitest";
import { overheadPerKg, overheadForOrder, fullOrderCost } from "./overhead";

describe("نصيب الكيلو من مصاريف الشهر", () => {
  it("المثال اللي اتفقنا عليه: ٦٠ ألف على ٢٠ طن = ٣ جنيه للكيلو", () => {
    const r = overheadPerKg(6_000_000n, 20_000);
    expect(r.reason).toBe("ok");
    expect(r.perKg).toBe(300n); // ٣٠٠ قرش = ٣ جنيه
  });

  it("أمر طلّع ٤٧٠ كيلو نصيبه ١٤١٠ جنيه", () => {
    const { perKg } = overheadPerKg(6_000_000n, 20_000);
    expect(overheadForOrder(perKg, 470)).toBe(141_000n); // ١٤١٠ ج
  });

  it("المصاريف مش متحطّة → مافيش رقم بدل ما نخترع واحد", () => {
    const r = overheadPerKg(0n, 20_000);
    expect(r.perKg).toBeNull();
    expect(r.reason).toBe("no_overhead");
  });

  it("شهر مطلّعش حاجة → مافيش قسمة على صفر", () => {
    const r = overheadPerKg(6_000_000n, 0);
    expect(r.perKg).toBeNull();
    expect(r.reason).toBe("no_production");
  });

  it("الكسور بتتقرّب لأقرب قرش", () => {
    // ١٠٠٠ ج على ٣ كيلو = ٣٣٣.٣٣ ج للكيلو
    const r = overheadPerKg(100_000n, 3);
    expect(r.perKg).toBe(33_333n);
  });

  it("التكلفة الكاملة = خامات + نصيب المصاريف", () => {
    const { perKg } = overheadPerKg(6_000_000n, 20_000);
    const share = overheadForOrder(perKg, 470);
    // خامات ٧٥٠٠ ج + مصاريف ١٤١٠ ج = ٨٩١٠ ج
    expect(fullOrderCost(750_000n, share)).toBe(891_000n);
  });

  it("من غير مصاريف، التكلفة الكاملة بترجع فاضية مش الخامات لوحدها", () => {
    // لو رجّعنا الخامات لوحدها، الرقم هيبان كأنه التكلفة الكاملة
    // والناس هتسعّر بيه وتخسر
    expect(fullOrderCost(750_000n, null)).toBeNull();
  });

  it("أمر لسه ماطلعش منه تام مالوش نصيب", () => {
    const { perKg } = overheadPerKg(6_000_000n, 20_000);
    expect(overheadForOrder(perKg, 0)).toBeNull();
  });
});
