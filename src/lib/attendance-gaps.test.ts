import { describe, it, expect } from "vitest";
import { findAttendanceGaps } from "./attendance-gaps";

// أغسطس ٢٠٢٦ بدأ يوم سبت. الجمعة راحة (5).
const AUG = { year: 2026, month: 8, restDays: [5] };

describe("أيام الحضور الناقصة", () => {
  it("بيلاقي اليوم اللي مافيهوش تسجيل", () => {
    const gaps = findAttendanceGaps({
      ...AUG,
      recordedDates: new Set(["2026-08-01"]),
    });
    expect(gaps).toContain("2026-08-02");
    expect(gaps).not.toContain("2026-08-01");
  });

  it("بيستثني أيام الراحة الأسبوعية", () => {
    const gaps = findAttendanceGaps({ ...AUG, recordedDates: new Set() });
    // 2026-08-07 جمعة
    expect(new Date(2026, 7, 7).getDay()).toBe(5);
    expect(gaps).not.toContain("2026-08-07");
  });

  it("مابيعدّش الأيام اللي لسه ما جاتش", () => {
    // شهر في المستقبل — مفيش يوم منه عدّى
    const gaps = findAttendanceGaps({
      year: 2099,
      month: 1,
      restDays: [5],
      recordedDates: new Set(),
    });
    expect(gaps).toEqual([]);
  });

  it("مفيش نقص لو كل الأيام متسجلة", () => {
    const all = new Set<string>();
    for (let d = 1; d <= 31; d++) {
      all.add(`2026-08-${String(d).padStart(2, "0")}`);
    }
    expect(findAttendanceGaps({ ...AUG, recordedDates: all })).toEqual([]);
  });

  it("بيشتغل مع أكتر من يوم راحة", () => {
    const gaps = findAttendanceGaps({
      year: 2026,
      month: 8,
      restDays: [5, 6], // جمعة وسبت
      recordedDates: new Set(),
    });
    for (const d of gaps) {
      const wd = new Date(d + "T00:00:00").getDay();
      expect([5, 6]).not.toContain(wd);
    }
  });
});
