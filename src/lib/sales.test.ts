import { describe, it, expect } from "vitest";
import { parseKg, formatKg, lineTotal, vatAmount, balanceLabel } from "./sales";
import { parseEGP, formatEGP, MoneyError } from "./money";

const EGP = (s: string) => parseEGP(s);

describe("الكمية بالكيلو", () => {
  it("بتقرا الأرقام العادية والعشرية", () => {
    expect(parseKg("100")).toBe(100000n);
    expect(parseKg("100.5")).toBe(100500n);
    expect(parseKg("0.25")).toBe(250n);
  });

  it("بتقرا الأرقام العربية والفاصلة العربية", () => {
    expect(parseKg("١٠٠")).toBe(100000n);
    expect(parseKg("١٠٠٫٥")).toBe(100500n);
  });

  it("بترفض الصفر والسالب والكلام", () => {
    expect(() => parseKg("0")).toThrow(MoneyError);
    expect(() => parseKg("-5")).toThrow(MoneyError);
    expect(() => parseKg("مية")).toThrow(MoneyError);
    expect(() => parseKg("")).toThrow(MoneyError);
  });

  it("بترفض أكتر من ٣ أرقام عشرية", () => {
    expect(() => parseKg("1.2345")).toThrow(MoneyError);
  });

  it("بترجّع الرقم زي ما هو", () => {
    expect(formatKg(100000n)).toBe("100");
    expect(formatKg(100500n)).toBe("100.5");
    expect(formatKg(250n)).toBe("0.25");
  });
});

describe("إجمالي السطر", () => {
  it("مثال خالو عصام: ١٠٠ كيلو شنطة مطبوع ٢ لون بسعر ٦٥", () => {
    expect(lineTotal(parseKg("100"), EGP("65"))).toBe(EGP("6500"));
  });

  it("و٥٠ كيلو بسعر ٦٠", () => {
    expect(lineTotal(parseKg("50"), EGP("60"))).toBe(EGP("3000"));
  });

  it("بيحسب الكسور من غير ما يضيّع مليم", () => {
    // ١٠٠.٥ × ٦٥ = ٦٥٣٢.٥٠
    expect(lineTotal(parseKg("100.5"), EGP("65"))).toBe(EGP("6532.50"));
    // ٠.٢٥ × ٦٥ = ١٦.٢٥
    expect(lineTotal(parseKg("0.25"), EGP("65"))).toBe(EGP("16.25"));
  });

  it("بيقرّب نص القرش لأعلى", () => {
    // ١ كيلو × ٠.٠٠٥ جنيه لا ينطبق — نجرّب كسر بيدي نص قرش
    // ٣.٣٣٣ كيلو × ١٥ قرش = ٤٩.٩٩٥ قرش → ٥٠
    expect(lineTotal(parseKg("3.333"), 15n)).toBe(50n);
  });

  it("مجموع السطرين في المثال = ٩٥٠٠", () => {
    const a = lineTotal(parseKg("100"), EGP("65"));
    const b = lineTotal(parseKg("50"), EGP("60"));
    expect(formatEGP(a + b)).toBe("9,500.00");
  });
});

describe("الضريبة", () => {
  it("١٤٪ على ٩٥٠٠ = ١٣٣٠", () => {
    expect(vatAmount(EGP("9500"), "14")).toBe(EGP("1330"));
  });

  it("صفر لما تكون مقفولة", () => {
    expect(vatAmount(EGP("9500"), "0")).toBe(0n);
    expect(vatAmount(EGP("9500"), "")).toBe(0n);
  });

  it("بتشتغل بنسبة كسرية", () => {
    expect(vatAmount(EGP("1000"), "14.5")).toBe(EGP("145"));
  });

  it("بتقرّب من غير ما تضيّع مليم", () => {
    // ٣٣٣.٣٣ × ١٤٪ = ٤٦.٦٦٦٢ → ٤٦.٦٧
    expect(vatAmount(EGP("333.33"), "14")).toBe(EGP("46.67"));
  });
});

describe("وصف الرصيد", () => {
  it("بيقول عليه ولا له ولا متساوي", () => {
    expect(balanceLabel(100n)).toBe("عليه");
    expect(balanceLabel(-100n)).toBe("له");
    expect(balanceLabel(0n)).toBe("متساوي");
  });
});
