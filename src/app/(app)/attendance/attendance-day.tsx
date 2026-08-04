"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { queueAttendance, flushPending, pendingCount } from "@/lib/offline";
import { STATUS_LABEL } from "@/lib/ledger";
import { formatDateTime, toISODate, fromISODate } from "@/lib/dates";
import type { AttendanceStatus } from "@/lib/supabase/database.types";

/**
 * الاشتراك في حالة النت. لازم يكون بره الكومبوننت عشان مرجعه ما
 * يتغيّرش كل رسمة — لو اتغيّر، React هيفضل يفك ويعيد الاشتراك.
 */
function subscribeToOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

interface Employee {
  id: string;
  name: string;
  job_title: string | null;
}

interface Existing {
  employee_id: string;
  status: AttendanceStatus;
  hours_worked: number;
  overtime_hours: number;
  note: string | null;
  recorded_by: string;
  recorded_at: string;
}

interface RowState {
  status: AttendanceStatus | null;
  hours: number;
  overtime: number;
  recordedAt: string | null;
  saving: boolean;
  savedAt: number | null;
}

const QUICK: { status: AttendanceStatus; label: string; half?: boolean }[] = [
  { status: "present", label: "حاضر" },
  { status: "present", label: "نص يوم", half: true },
  { status: "absent_excused", label: "بإذن" },
  { status: "absent_unexcused", label: "بدون إذن" },
  { status: "leave", label: "إجازة" },
  { status: "holiday", label: "عطلة" },
];

function shiftDate(date: string, days: number): string {
  const d = fromISODate(date);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function AttendanceDay({
  date,
  weekdayName,
  dateLabel,
  isRestDay,
  employees,
  existing,
  standardShiftHours,
  recordedBy,
  canEdit,
}: {
  date: string;
  weekdayName: string;
  dateLabel: string;
  isRestDay: boolean;
  employees: Employee[];
  existing: Existing[];
  standardShiftHours: number;
  recordedBy: string;
  /** المشاهد لازم يتمنع من هنا كمان: التسجيل بيعدّي على طابور
      أوفلاين، فلو سابناه يدوس كان هيتراكم ومايترفعش أبدًا. */
  canEdit: boolean;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [rows, setRows] = useState<Record<string, RowState>>(() => {
    const byId = new Map(existing.map((e) => [e.employee_id, e]));
    return Object.fromEntries(
      employees.map((e) => {
        const found = byId.get(e.id);
        return [
          e.id,
          {
            status: found?.status ?? null,
            hours: found?.hours_worked ?? 0,
            overtime: found?.overtime_hours ?? 0,
            recordedAt: found?.recorded_at ?? null,
            saving: false,
            savedAt: null,
          } satisfies RowState,
        ];
      }),
    );
  });

  const [pending, setPending] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);

  // حالة النت بتتقرا من المتصفح مباشرة مش من state بنحدّثه بإيدنا.
  // على السيرفر بنفترض إن في نت، وأول ما الصفحة تشتغل في المتصفح
  // بتاخد القيمة الحقيقية من غير رسم زيادة.
  const online = useSyncExternalStore(
    subscribeToOnline,
    () => navigator.onLine,
    () => true,
  );

  const refreshPending = useCallback(async () => {
    setPending(await pendingCount());
  }, []);

  const sync = useCallback(async () => {
    const result = await flushPending(supabase);
    setSyncError(result.error ?? null);
    await refreshPending();
  }, [supabase, refreshPending]);

  // أول ما النت يرجع، وكل نص دقيقة، بنحاول نرفع اللي متأخر
  useEffect(() => {
    // القاعدة بتشوف نداء بيعمل setState جوه effect. هنا الـsetState
    // بيتنفّذ بعد await على IndexedDB — يعني في microtask بعد ما
    // الـeffect يخلص، مش رسمة متتالية. القراءة دي لازم تحصل أول ما
    // الشاشة تفتح عشان الواحد يعرف إن في تسجيل لسه مارفعش.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshPending();

    const goOnline = () => void sync();
    window.addEventListener("online", goOnline);
    const timer = setInterval(() => {
      if (navigator.onLine) void sync();
    }, 30_000);

    return () => {
      window.removeEventListener("online", goOnline);
      clearInterval(timer);
    };
  }, [sync, refreshPending]);

  const save = useCallback(
    async (
      employeeId: string,
      status: AttendanceStatus,
      hours: number,
      overtime: number,
    ) => {
      // خط الدفاع الأخير: من غيره تسجيل المشاهد بيتحط في طابور الأوفلاين
      // ويفضل يحاول يترفع وترفضه الـ RLS في كل مرة من غير ما حد ياخد باله.
      if (!canEdit) return;

      setRows((r) => ({
        ...r,
        [employeeId]: {
          ...r[employeeId],
          status,
          hours,
          overtime,
          saving: true,
        },
      }));

      // المحلي الأول — لو النت قطع التسجيل مش هيضيع
      await queueAttendance({
        employee_id: employeeId,
        date,
        status,
        hours_worked: hours,
        overtime_hours: overtime,
        note: null,
        recorded_by: recordedBy,
      });
      await refreshPending();
      await sync();

      setRows((r) => ({
        ...r,
        [employeeId]: { ...r[employeeId], saving: false, savedAt: Date.now() },
      }));
    },
    [canEdit, date, recordedBy, refreshPending, sync],
  );

  const setQuick = (employeeId: string, q: (typeof QUICK)[number]) => {
    const hours =
      q.status === "present"
        ? q.half
          ? standardShiftHours / 2
          : standardShiftHours
        : 0;
    void save(employeeId, q.status, hours, rows[employeeId]?.overtime ?? 0);
  };

  const markAllPresent = () => {
    for (const e of employees) {
      if (rows[e.id]?.status == null) {
        void save(e.id, "present", standardShiftHours, 0);
      }
    }
  };

  const recorded = employees.filter((e) => rows[e.id]?.status != null).length;
  const presentCount = employees.filter(
    (e) => rows[e.id]?.status === "present",
  ).length;

  return (
    <div className="grid gap-3">
      {/* التنقل بين الأيام */}
      <div className="card p-3 flex items-center gap-2 flex-wrap">
        <button
          className="btn text-[14px]"
          onClick={() => router.push(`/attendance?date=${shiftDate(date, -1)}`)}
        >
          ← اليوم اللي قبله
        </button>
        <input
          type="date"
          aria-label="تاريخ الحضور"
          value={date}
          onChange={(e) =>
            e.target.value && router.push(`/attendance?date=${e.target.value}`)
          }
          className="field num !w-auto"
          dir="ltr"
        />
        <button
          className="btn text-[14px]"
          onClick={() => router.push(`/attendance?date=${shiftDate(date, 1)}`)}
        >
          اليوم اللي بعده →
        </button>
        <span className="text-[14px] font-medium">
          {weekdayName} {dateLabel}
        </span>
      </div>

      {isRestDay && (
        <div className="card p-3 text-[14px]">
          <span className="font-semibold">{weekdayName} يوم راحة أسبوعية.</span>{" "}
          <span className="text-muted">
            مش محتاج تسجّل حاجة — الغياب فيه مش بيتخصم. سجّل بس لو حد اشتغل.
          </span>
        </div>
      )}

      {/* حالة المزامنة */}
      <div className="flex items-center gap-3 flex-wrap text-[13px]">
        <span className="text-muted">
          اتسجل <span className="num font-medium">{recorded}</span> من{" "}
          <span className="num font-medium">{employees.length}</span> · حاضر{" "}
          <span className="num font-medium pos">{presentCount}</span>
        </span>

        {!online && (
          <span className="neg font-medium">
            مفيش نت — التسجيل بيتحفظ على الجهاز
          </span>
        )}
        {pending > 0 && (
          <span className="neg font-medium">
            <span className="num">{pending}</span> تسجيل لسه متزامنش
            <button onClick={() => void sync()} className="underline mr-2">
              زامن دلوقتي
            </button>
          </span>
        )}
        {pending === 0 && online && (
          <span className="pos">كل التسجيلات متزامنة</span>
        )}
        {syncError && <span className="neg">خطأ مزامنة: {syncError}</span>}

        {canEdit && (
          <button
            className="btn !py-1 !px-2 text-[13px] mr-auto"
            onClick={markAllPresent}
          >
            علّم الباقي حاضر
          </button>
        )}
      </div>

      {employees.length === 0 ? (
        <div className="card p-6 text-center text-muted text-[14px]">
          مفيش موظفين نشطين.
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tbl att-grid">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>الحالة</th>
                <th className="w-14 sm:w-24">الساعات</th>
                <th className="w-14 sm:w-24">إضافي</th>
                <th className="hidden lg:table-cell">وقت التسجيل</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((e) => {
                const r = rows[e.id];
                return (
                  <tr key={e.id}>
                    <td className="att-name font-medium leading-snug">
                      {e.name}
                      {r?.savedAt && (
                        <span className="text-[12px] pos mr-2">✓</span>
                      )}
                    </td>

                    <td className="att-status">
                      <div className="grid grid-cols-3 gap-1 sm:flex sm:flex-wrap">
                        {QUICK.map((q) => {
                          const active =
                            r?.status === q.status &&
                            (q.status !== "present" ||
                              (q.half
                                ? r.hours < standardShiftHours
                                : r.hours >= standardShiftHours));
                          return (
                            <button
                              key={q.label}
                              onClick={() => setQuick(e.id, q)}
                              disabled={r?.saving || !canEdit}
                              className={`btn !px-1.5 !py-1.5 text-[13px] w-full sm:w-auto sm:!px-2 sm:!py-1 ${
                                active ? "btn-primary" : ""
                              }`}
                            >
                              {q.label}
                            </button>
                          );
                        })}
                      </div>
                      {r?.status && (
                        <span className="text-[12px] text-muted block mt-1">
                          {STATUS_LABEL[r.status]}
                        </span>
                      )}
                    </td>

                    <td className="att-num" data-label="ساعات">
                      <input
                        type="number"
                        min="0"
                        max="24"
                        step="0.25"
                        aria-label={`ساعات ${e.name}`}
                        value={r?.hours ?? 0}
                        disabled={!r?.status || !canEdit}
                        onChange={(ev) =>
                          setRows((s) => ({
                            ...s,
                            [e.id]: {
                              ...s[e.id],
                              hours: Number(ev.target.value),
                            },
                          }))
                        }
                        onBlur={() =>
                          r?.status &&
                          void save(e.id, r.status, r.hours, r.overtime)
                        }
                        className="field num !py-1"
                        dir="ltr"
                      />
                    </td>

                    <td className="att-num" data-label="إضافي">
                      <input
                        type="number"
                        min="0"
                        max="24"
                        step="0.25"
                        aria-label={`ساعات إضافي ${e.name}`}
                        value={r?.overtime ?? 0}
                        disabled={!r?.status || !canEdit}
                        onChange={(ev) =>
                          setRows((s) => ({
                            ...s,
                            [e.id]: {
                              ...s[e.id],
                              overtime: Number(ev.target.value),
                            },
                          }))
                        }
                        onBlur={() =>
                          r?.status &&
                          void save(e.id, r.status, r.hours, r.overtime)
                        }
                        className="field num !py-1"
                        dir="ltr"
                      />
                    </td>

                    <td className="hidden lg:table-cell text-[12px] text-muted whitespace-nowrap">
                      {formatDateTime(r?.recordedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[13px] text-muted">
        «وقت التسجيل» بيتسجل لوحده ومنفصل عن تاريخ اليوم — لو حد سجّل خمس أيام
        مرة واحدة، الداتا هتقول.
      </p>
    </div>
  );
}
