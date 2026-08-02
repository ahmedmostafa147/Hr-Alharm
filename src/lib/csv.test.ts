import { describe, it, expect } from "vitest";
import { toCSV, csvMoney } from "./csv";

describe("تصدير CSV", () => {
  it("بيبدأ بـ BOM — من غيره Excel بيطلّع العربي طلاسم", () => {
    const csv = toCSV(["الاسم"], [["عصام"]]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
  });

  it("بيحدّد الفاصل عشان Excel العربي يفتحه صح", () => {
    const csv = toCSV(["أ"], [["ب"]]);
    expect(csv.slice(1).startsWith("sep=;")).toBe(true);
  });

  it("بيهرّب الفاصلة المنقوطة وعلامات الاقتباس", () => {
    const csv = toCSV(["وصف"], [['سلفة; "عاجلة"']]);
    expect(csv).toContain('"سلفة; ""عاجلة"""');
  });

  it("بيهرّب الأسطر الجديدة", () => {
    const csv = toCSV(["وصف"], [["سطر\nتاني"]]);
    expect(csv).toContain('"سطر\nتاني"');
  });

  it("بيحوّل القرش لجنيه بمنزلتين", () => {
    expect(csvMoney(100000)).toBe("1000.00");
    expect(csvMoney(1)).toBe("0.01");
    expect(csvMoney(-150050)).toBe("-1500.50");
    expect(csvMoney(0)).toBe("0.00");
    expect(csvMoney(null)).toBe("0.00");
  });

  it("مابيقرّبش ولا بيضيّع مليم في المبالغ الكبيرة", () => {
    // 13,100,000 قرش = 131,000 جنيه
    expect(csvMoney("13100000")).toBe("131000.00");
  });

  it("الخانة الفاضية بتفضل فاضية مش undefined", () => {
    const csv = toCSV(["أ", "ب"], [[null, undefined]]);
    expect(csv.trim().endsWith(";")).toBe(true);
    expect(csv).not.toContain("undefined");
  });
});
