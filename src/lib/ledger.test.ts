import { describe, it, expect } from "vitest";
import {
  signedAmount,
  checkAdvanceCap,
  referenceSalary,
  basicMonthly,
  computeBalance,
  perDayEarning,
  dayValue,
  overtimeHourlyRate,
  overtimeAmount,
  hoursToCentihours,
  type SalaryComponent,
} from "./ledger";
import { parseEGP } from "./money";

const EGP = parseEGP;

// ---------------------------------------------------------------------------
// المبدأ الأساسي: التلات حالات من الـ spec §2 لازم تتغطى بموديل واحد
// من غير أي كود خاص لأي حالة منهم.
// ---------------------------------------------------------------------------
describe("الحساب الجاري — التلات حالات من الـ spec", () => {
  const ledger = (...amounts: bigint[]) =>
    computeBalance(amounts.map((amount) => ({ amount, isVoided: false })));

  it("١. سلفة حقيقية: cash_out قبل ما يتقيد المرتب → رصيد سالب يتسدد تلقائي", () => {
    // العامل أخد 3,000 سلفة في نص الشهر
    const afterAdvance = ledger(signedAmount("cash_out", EGP("3000")));
    expect(afterAdvance).toBe(EGP("-3000"));

    // آخر الشهر اتقيد المرتب 10,000 — السلفة اتسددت لوحدها
    const afterSalary = ledger(
      signedAmount("cash_out", EGP("3000")),
      signedAmount("salary_earned", EGP("10000")),
    );
    expect(afterSalary).toBe(EGP("7000"));
  });

  it("٢. العامل يسيب فلوسه: مرتب 10,000 + صرف 5,000 → رصيد +5,000", () => {
    const balance = ledger(
      signedAmount("salary_earned", EGP("10000")),
      signedAmount("cash_out", EGP("5000")),
    );
    expect(balance).toBe(EGP("5000"));
  });

  it("٣. صرف مبكر لأن المصنع مفهوش كاش: يتعادل لما المرتب يتقيد", () => {
    const balance = ledger(
      signedAmount("cash_out", EGP("10000")),
      signedAmount("salary_earned", EGP("10000")),
    );
    expect(balance).toBe(0n);
  });

  it("الحركة الملغية ماتدخلش في الرصيد", () => {
    const balance = computeBalance([
      { amount: EGP("10000"), isVoided: false },
      { amount: EGP("-5000"), isVoided: true }, // اتلغت بسبب
    ]);
    expect(balance).toBe(EGP("10000"));
  });
});

describe("signedAmount", () => {
  it("النظام بيحط الإشارة — المستخدم بيدخل موجب دايمًا", () => {
    expect(signedAmount("cash_out", EGP("500"))).toBe(EGP("-500"));
    expect(signedAmount("salary_earned", EGP("500"))).toBe(EGP("500"));
    expect(signedAmount("bonus", EGP("500"))).toBe(EGP("500"));
    expect(signedAmount("absence_deduction", EGP("500"))).toBe(EGP("-500"));
    expect(signedAmount("other_deduction", EGP("500"))).toBe(EGP("-500"));
  });

  it("بيصحّح الإشارة حتى لو المستخدم أدخل سالب بالغلط", () => {
    expect(signedAmount("cash_out", EGP("-500"))).toBe(EGP("-500"));
    expect(signedAmount("salary_earned", EGP("-500"))).toBe(EGP("500"));
  });

  it("الرصيد الافتتاحي بس هو اللي بيقبل إشارة من المستخدم", () => {
    expect(signedAmount("opening_balance", EGP("500"))).toBe(EGP("500"));
    expect(signedAmount("opening_balance", EGP("-500"))).toBe(EGP("-500"));
  });
});

// ---------------------------------------------------------------------------
// سقف السلفة — والاستثناء الحرج
// ---------------------------------------------------------------------------
describe("سقف السلفة", () => {
  const salary = EGP("10000"); // السقف = 5,000

  it("طلب تحت السقف ورصيد صفر → مفيش تحذير", () => {
    const r = checkAdvanceCap({
      requested: EGP("4000"),
      currentBalance: 0n,
      referenceSalary: salary,
      capPercent: 50n,
    });
    expect(r.cap).toBe(EGP("5000"));
    expect(r.cappedPortion).toBe(EGP("4000"));
    expect(r.exceedsCap).toBe(false);
  });

  it("طلب فوق السقف ورصيد صفر → تحذير", () => {
    const r = checkAdvanceCap({
      requested: EGP("6000"),
      currentBalance: 0n,
      referenceSalary: salary,
      capPercent: 50n,
    });
    expect(r.cappedPortion).toBe(EGP("6000"));
    expect(r.exceedsCap).toBe(true);
  });

  it("الاستثناء الحرج: السحب من رصيد موجب مايخضعش للسقف إطلاقًا", () => {
    // العامل سايب 20,000 في المصنع وطلب 15,000 من فلوسه هو.
    // ده مش سلفة — ولازم مايظهرش أي تحذير.
    const r = checkAdvanceCap({
      requested: EGP("15000"),
      currentBalance: EGP("20000"),
      referenceSalary: salary,
      capPercent: 50n,
    });
    expect(r.fromOwnBalance).toBe(EGP("15000"));
    expect(r.cappedPortion).toBe(0n);
    expect(r.exceedsCap).toBe(false);
  });

  it("طلب مختلط: جزء من رصيده وجزء سلفة — السقف بيقع على الجزء التاني بس", () => {
    // رصيده +2,000 وطلب 8,000 → 2,000 فلوسه + 6,000 سلفة > سقف 5,000
    const r = checkAdvanceCap({
      requested: EGP("8000"),
      currentBalance: EGP("2000"),
      referenceSalary: salary,
      capPercent: 50n,
    });
    expect(r.fromOwnBalance).toBe(EGP("2000"));
    expect(r.cappedPortion).toBe(EGP("6000"));
    expect(r.exceedsCap).toBe(true);
  });

  it("طلب مختلط تحت السقف → مفيش تحذير", () => {
    // رصيده +2,000 وطلب 6,000 → 4,000 سلفة < سقف 5,000
    const r = checkAdvanceCap({
      requested: EGP("6000"),
      currentBalance: EGP("2000"),
      referenceSalary: salary,
      capPercent: 50n,
    });
    expect(r.cappedPortion).toBe(EGP("4000"));
    expect(r.exceedsCap).toBe(false);
  });

  it("الرصيد السالب مابيوسّعش السقف", () => {
    // عليه سلفة 3,000 بالفعل وطلب 6,000 كمان → كله سلفة
    const r = checkAdvanceCap({
      requested: EGP("6000"),
      currentBalance: EGP("-3000"),
      referenceSalary: salary,
      capPercent: 50n,
    });
    expect(r.fromOwnBalance).toBe(0n);
    expect(r.cappedPortion).toBe(EGP("6000"));
    expect(r.exceedsCap).toBe(true);
  });

  it("عند السقف بالظبط → مفيش تحذير (السقف شامل)", () => {
    const r = checkAdvanceCap({
      requested: EGP("5000"),
      currentBalance: 0n,
      referenceSalary: salary,
      capPercent: 50n,
    });
    expect(r.exceedsCap).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// هيكل المرتب المفتوح
// ---------------------------------------------------------------------------
describe("مكوّنات المرتب", () => {
  const components: SalaryComponent[] = [
    {
      name: "أساسي",
      amount: EGP("8000"),
      accrual: "monthly",
      isBasic: true,
      countsTowardAdvanceCap: true,
    },
    {
      name: "بدل وجبة",
      amount: EGP("500"),
      accrual: "monthly",
      isBasic: false,
      countsTowardAdvanceCap: true,
    },
    {
      name: "بدل انتقالات",
      amount: EGP("20"), // بيوم الحضور
      accrual: "per_attended_day",
      isBasic: false,
      countsTowardAdvanceCap: true,
    },
  ];

  it("الأجر المرجعي بيحوّل مكوّنات اليوم لقيمة شهرية", () => {
    // 8000 + 500 + (20 × 26) = 9,020
    expect(referenceSalary(components, 26n)).toBe(EGP("9020"));
  });

  it("المكوّن المستثنى من السقف مابيتحسبش", () => {
    const excluded = components.map((c) =>
      c.name === "بدل انتقالات" ? { ...c, countsTowardAdvanceCap: false } : c,
    );
    expect(referenceSalary(excluded, 26n)).toBe(EGP("8500"));
  });

  it("الأساسي هو اللي خصم الغياب بيتحسب منه", () => {
    expect(basicMonthly(components, 26n)).toBe(EGP("8000"));
  });

  it("العامل اليومي = أساسي بقاعدة بيوم الحضور", () => {
    const daily: SalaryComponent[] = [
      {
        name: "أساسي",
        amount: EGP("300"),
        accrual: "per_attended_day",
        isBasic: true,
        countsTowardAdvanceCap: true,
      },
    ];
    expect(basicMonthly(daily, 26n)).toBe(EGP("7800"));
    expect(referenceSalary(daily, 26n)).toBe(EGP("7800"));
  });
});

// ---------------------------------------------------------------------------
// الحضور بالساعات — نص وردية
// ---------------------------------------------------------------------------
describe("الحضور بالساعات", () => {
  it("بيقرا الساعات كأجزاء من مية بدقة", () => {
    expect(hoursToCentihours("8")).toBe(800n);
    expect(hoursToCentihours("4.5")).toBe(450n);
    expect(hoursToCentihours(7.25)).toBe(725n);
  });

  it("يوم كامل بياخد المكوّن كامل", () => {
    expect(perDayEarning(EGP("20"), "8", 8n)).toBe(EGP("20"));
  });

  it("نص وردية بياخد نص المكوّن", () => {
    expect(perDayEarning(EGP("20"), "4", 8n)).toBe(EGP("10"));
  });

  it("6 ساعات من 8 بتاخد ثلاثة أرباع", () => {
    expect(perDayEarning(EGP("20"), "6", 8n)).toBe(EGP("15"));
  });

  it("الساعات الزيادة مابتزوّدش الاستحقاق اليومي — بتتحسب إضافي منفصل", () => {
    expect(perDayEarning(EGP("20"), "12", 8n)).toBe(EGP("20"));
  });

  it("الغياب = صفر استحقاق للمكوّن اليومي", () => {
    expect(perDayEarning(EGP("20"), "0", 8n)).toBe(0n);
  });
});

describe("قيمة اليوم والإضافي", () => {
  it("قيمة اليوم = الأساسي ÷ 30", () => {
    expect(dayValue(EGP("9000"), 30n)).toBe(EGP("300"));
  });

  it("سعر ساعة الإضافي = قيمة اليوم ÷ ساعات الوردية", () => {
    // 9000 ÷ 30 ÷ 8 = 37.50
    expect(overtimeHourlyRate(EGP("9000"), 30n, 8n)).toBe(EGP("37.50"));
  });

  it("قيمة الإضافي عن ساعتين ونص", () => {
    const rate = overtimeHourlyRate(EGP("9000"), 30n, 8n); // 37.50
    expect(overtimeAmount(rate, "2.5")).toBe(EGP("93.75"));
  });

  it("التقريب بيوقف عند القرش", () => {
    // 10000 ÷ 30 = 333.333... → 333.33
    expect(dayValue(EGP("10000"), 30n)).toBe(EGP("333.33"));
  });
});
