import Dexie, { type Table } from "dexie";
import type { AttendanceStatus } from "./supabase/database.types";
import type { DB } from "./employees";

/**
 * طابور الحضور المحلي.
 *
 * النت في المصنع بيقطع، والحضور بيتسجل الصبح بالظبط وقت ما الناس
 * بتدخل. فأي تسجيل بيتكتب في IndexedDB الأول وبيتزامن بعدين.
 * ده للحضور بس — الحركات المالية لازم تتأكد أونلاين.
 */
export interface PendingAttendance {
  /** `${employee_id}|${date}` — بيخلي إعادة التسجيل لنفس اليوم تستبدل مش تكرّر */
  key: string;
  employee_id: string;
  date: string;
  status: AttendanceStatus;
  hours_worked: number;
  overtime_hours: number;
  note: string | null;
  recorded_by: string;
  queued_at: number;
}

class AttendanceDB extends Dexie {
  pending!: Table<PendingAttendance, string>;

  constructor() {
    super("hr-alharm-attendance");
    this.version(1).stores({ pending: "key, date, queued_at" });
  }
}

let _db: AttendanceDB | null = null;

/** Dexie متاح في المتصفح بس */
export function offlineDB(): AttendanceDB | null {
  if (typeof window === "undefined") return null;
  _db ??= new AttendanceDB();
  return _db;
}

export function attendanceKey(employeeId: string, date: string): string {
  return `${employeeId}|${date}`;
}

export async function queueAttendance(
  rec: Omit<PendingAttendance, "key" | "queued_at">,
) {
  const db = offlineDB();
  if (!db) return;
  await db.pending.put({
    ...rec,
    key: attendanceKey(rec.employee_id, rec.date),
    queued_at: Date.now(),
  });
}

export async function pendingCount(): Promise<number> {
  const db = offlineDB();
  if (!db) return 0;
  return db.pending.count();
}

export interface FlushResult {
  synced: number;
  remaining: number;
  error?: string;
}

/**
 * بيرفع المعلّق. الـ upsert على (employee_id, date) معناه إن إعادة
 * الإرسال مش هتكسّر حاجة لو التسجيل وصل قبل كده.
 */
export async function flushPending(supabase: DB): Promise<FlushResult> {
  const db = offlineDB();
  if (!db) return { synced: 0, remaining: 0 };

  const items = await db.pending.orderBy("queued_at").toArray();
  if (items.length === 0) return { synced: 0, remaining: 0 };

  const { error } = await supabase.from("attendance").upsert(
    items.map((i) => ({
      employee_id: i.employee_id,
      date: i.date,
      status: i.status,
      hours_worked: i.hours_worked,
      overtime_hours: i.overtime_hours,
      note: i.note,
      recorded_by: i.recorded_by,
    })),
    { onConflict: "employee_id,date" },
  );

  if (error) {
    return { synced: 0, remaining: items.length, error: error.message };
  }

  await db.pending.bulkDelete(items.map((i) => i.key));
  return { synced: items.length, remaining: 0 };
}
