import { MONTH_NAMES } from "./settings";

/** تاريخ النهاردة بصيغة YYYY-MM-DD بالتوقيت المحلي (مش UTC) */
export function todayISO(): string {
  return toISODate(new Date());
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** بيقرا YYYY-MM-DD كتاريخ محلي — `new Date("2026-08-01")` بيقراه UTC ويزحلق يوم */
export function fromISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function monthRange(
  year: number,
  month: number,
): {
  start: string;
  end: string;
} {
  return {
    start: `${year}-${String(month).padStart(2, "0")}-01`,
    end: `${year}-${String(month).padStart(2, "0")}-${String(
      daysInMonth(year, month),
    ).padStart(2, "0")}`,
  };
}

export function monthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = fromISODate(iso.slice(0, 10));
  return `${String(d.getDate()).padStart(2, "0")}/${String(
    d.getMonth() + 1,
  ).padStart(2, "0")}/${d.getFullYear()}`;
}

export function formatDateTime(ts: string | null | undefined): string {
  if (!ts) return "—";
  const d = new Date(ts);
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
  return `${formatDate(toISODate(d))} ${time}`;
}
