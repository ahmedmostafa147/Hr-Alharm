import { BtnLink } from "@/components/btn-link";
import { ScreenIntro } from "@/components/screen-intro";
import { requireUser } from "@/lib/supabase/server";
import { loadSettings, restDays, DAY_NAMES } from "@/lib/settings";
import { todayISO, formatDate, fromISODate } from "@/lib/dates";
import { AttendanceDay } from "./attendance-day";

export const dynamic = "force-dynamic";

export default async function AttendancePage(props: {
  searchParams: Promise<{ date?: string }>;
}) {
  const sp = await props.searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "")
    ? sp.date!
    : todayISO();

  const { supabase, user, isEditor } = await requireUser();
  const settings = await loadSettings(supabase);

  const [{ data: employees }, { data: existing }] = await Promise.all([
    supabase
      .from("employees")
      .select("id, name, job_title")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("attendance")
      .select(
        "employee_id, status, hours_worked, overtime_hours, note, recorded_by, recorded_at",
      )
      .eq("date", date),
  ]);

  const weekday = fromISODate(date).getDay();
  const isRestDay = restDays(settings).includes(weekday);

  return (
    <div className="grid gap-3">
      <ScreenIntro
        title="الحضور اليومي"
        what="هنا بتسجّل كل يوم مين حضر ومين غاب. ده أهم شاشة في النظام — المرتب في آخر الشهر بيتحسب من اللي بيتسجّل هنا، فاليوم اللي مايتسجلش مابيتحسبش."
        steps={[
          "اختار اليوم من فوق (بيفتح على النهاردة).",
          "لكل عامل دوس على حالته: حاضر، نص يوم، بإذن، بدون إذن، إجازة، عطلة.",
          "لو في ساعات إضافي، اكتبها في خانة «إضافي» جنب العامل.",
          "مفيش زرار حفظ — كل دوسة بتتحفظ لوحدها فورًا.",
        ]}
        warning="لو النت قطع، التسجيل بيتحفظ على التليفون نفسه وبيترفع أول ما النت يرجع. مؤشر «تسجيل لسه متزامنش» فوق بيقولك لو في حاجة لسه مارفعتش — ماتقفلش الصفحة وهو ظاهر."
      />
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">الحضور</h1>
        <BtnLink href="/attendance/month" className="text-[14px]">
          الشبكة الشهرية
        </BtnLink>
      </div>

      <AttendanceDay
        date={date}
        weekdayName={DAY_NAMES[weekday]}
        dateLabel={formatDate(date)}
        isRestDay={isRestDay}
        employees={employees ?? []}
        existing={(existing ?? []).map((e) => ({
          employee_id: e.employee_id,
          status: e.status,
          hours_worked: Number(e.hours_worked),
          overtime_hours: Number(e.overtime_hours),
          note: e.note,
          recorded_by: e.recorded_by,
          recorded_at: e.recorded_at,
        }))}
        standardShiftHours={Number(settings.standard_shift_hours || 8)}
        recordedBy={user.email ?? ""}
        canEdit={isEditor}
      />
    </div>
  );
}
