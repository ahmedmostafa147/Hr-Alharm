import { describe, it, expect } from "vitest";
import {
  parseEGP,
  parseEGPSafe,
  formatEGP,
  formatEGPSigned,
  divideRounded,
  percentOf,
  multiplyByFraction,
  MoneyError,
} from "./money";

describe("parseEGP", () => {
  it("بيحوّل الجنيه لقرش", () => {
    expect(parseEGP("150.50")).toBe(15050n);
    expect(parseEGP("150.5")).toBe(15050n);
    expect(parseEGP("150")).toBe(15000n);
    expect(parseEGP("0.01")).toBe(1n);
    expect(parseEGP("0")).toBe(0n);
  });

  it("بيقبل فواصل الآلاف والمسافات", () => {
    expect(parseEGP("1,200.75")).toBe(120075n);
    expect(parseEGP(" 10,000 ")).toBe(1000000n);
  });

  it("بيقبل الأرقام العربية-الهندية عند اللصق", () => {
    expect(parseEGP("١٥٠٫٥٠")).toBe(15050n);
    expect(parseEGP("١٢٣")).toBe(12300n);
  });

  it("بيرفض أكتر من رقمين عشريين بدل ما يقرّب في الخفا", () => {
    expect(() => parseEGP("150.505")).toThrow(MoneyError);
  });

  it("بيرفض المدخلات غير الصالحة", () => {
    expect(() => parseEGP("")).toThrow(MoneyError);
    expect(() => parseEGP("abc")).toThrow(MoneyError);
    expect(() => parseEGP("1.2.3")).toThrow(MoneyError);
    expect(parseEGPSafe("خالص")).toBeNull();
  });

  it("بيحافظ على الإشارة السالبة", () => {
    expect(parseEGP("-500")).toBe(-50000n);
  });

  it("مافيش خسارة دقة في المبالغ الكبيرة", () => {
    // الرقم ده أكبر من Number.MAX_SAFE_INTEGER لو اتحسب بالقرش كـ float
    expect(parseEGP("99999999999.99")).toBe(9999999999999n);
  });
});

describe("formatEGP", () => {
  it("بيعرض قرشين دايمًا وفواصل آلاف", () => {
    expect(formatEGP(15050n)).toBe("150.50");
    expect(formatEGP(15000n)).toBe("150");
    expect(formatEGP(120075n)).toBe("1,200.75");
    expect(formatEGP(0n)).toBe("0");
    expect(formatEGP(1n)).toBe("0.01");
  });

  it("بيعرض السالب صح", () => {
    expect(formatEGP(-15050n)).toBe("-150.50");
  });

  it("بإشارة صريحة للموجب في كشف الحساب", () => {
    expect(formatEGPSigned(15050n)).toBe("+150.50");
    expect(formatEGPSigned(-15050n)).toBe("-150.50");
    expect(formatEGPSigned(0n)).toBe("0");
  });

  it("الكسر بيبان لما يكون موجود بس", () => {
    expect(formatEGP(parseEGP("999.99"))).toBe("999.99");
    expect(formatEGP(parseEGP("1,234,567.89"))).toBe("1,234,567.89");
    expect(formatEGP(parseEGP("1.50"))).toBe("1.50");
    // المبلغ الصحيح من غير كسور — التعامل بالجنيه مش بالقرش
    expect(formatEGP(parseEGP("1.00"))).toBe("1");
    expect(formatEGP(parseEGP("1,234,567.00"))).toBe("1,234,567");
  });

  it("العودة للقيمة بتفضل مضبوطة مهما اتعرضت إزاي", () => {
    // ده الشرط اللي بيحمي الفلوس: العرض ممكن يتغيّر، القيمة لأ
    for (const v of ["0.00", "1.00", "999.99", "1,234,567.89", "0.01"]) {
      const cents = parseEGP(v);
      expect(parseEGP(formatEGP(cents))).toBe(cents);
    }
  });
});

describe("divideRounded", () => {
  it("بيقرّب لأقرب قرش", () => {
    expect(divideRounded(1000n, 3n)).toBe(333n);
    expect(divideRounded(1001n, 3n)).toBe(334n); // 333.67 → 334
    expect(divideRounded(5n, 2n)).toBe(3n); // 2.5 → 3 (half-up)
  });

  it("بيتعامل مع السالب بنفس القاعدة", () => {
    expect(divideRounded(-5n, 2n)).toBe(-3n);
  });

  it("بيرفض القسمة على صفر", () => {
    expect(() => divideRounded(100n, 0n)).toThrow(MoneyError);
  });
});

describe("percentOf", () => {
  it("50% من 10,000 جنيه", () => {
    expect(percentOf(1000000n, 50n)).toBe(500000n);
  });
});

describe("multiplyByFraction", () => {
  it("نص وردية = نص المبلغ", () => {
    expect(multiplyByFraction(2000n, 400n, 800n)).toBe(1000n);
  });
});
