"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/app/login/actions";
import { LinkHint } from "./link-hint";
import {
  AttendanceIcon,
  BonusIcon,
  EmployeesIcon,
  HomeIcon,
  MoreIcon,
  PayrollIcon,
  ReportsIcon,
  SettingsIcon,
  TransactionsIcon,
} from "./nav-icons";

type Item = {
  href: string;
  label: string;
  Icon: (p: { className?: string }) => React.ReactElement;
};

/** الشاشات اليومية — دي اللي بتظهر في شريط الموبايل التحت */
const PRIMARY: Item[] = [
  { href: "/", label: "الرئيسية", Icon: HomeIcon },
  { href: "/attendance", label: "الحضور", Icon: AttendanceIcon },
  { href: "/employees", label: "الموظفين", Icon: EmployeesIcon },
  { href: "/transactions", label: "الحركات", Icon: TransactionsIcon },
];

/** شاشات آخر الشهر والإعداد — جوه «المزيد» على الموبايل */
const SECONDARY: Item[] = [
  { href: "/bonuses", label: "المكافآت", Icon: BonusIcon },
  { href: "/payroll", label: "المرتبات", Icon: PayrollIcon },
  { href: "/reports", label: "التقارير", Icon: ReportsIcon },
  { href: "/settings", label: "الإعدادات", Icon: SettingsIcon },
];

const ALL = [...PRIMARY, ...SECONDARY];

function useIsActive() {
  const pathname = usePathname();
  return (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function Nav({
  userName,
  isEditor,
}: {
  userName: string;
  isEditor: boolean;
}) {
  const isActive = useIsActive();
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  // اقفل «المزيد» أول ما الصفحة تتغيّر
  useEffect(() => setMoreOpen(false), [pathname]);

  // امنع الصفحة ورا اللوحة إنها تتزحلق وهي مفتوحة
  useEffect(() => {
    if (!moreOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [moreOpen]);

  const secondaryActive = SECONDARY.some((l) => isActive(l.href));

  return (
    <>
      <header className="no-print border-b border-line bg-bg sticky top-0 z-20 border-t-2 border-t-gold">
        <div className="mx-auto max-w-[1400px] px-3">
          <div className="flex items-center gap-3 h-12">
            <Link href="/" className="flex items-center gap-2 shrink-0">
              <Image
                src="/logo-mark.png"
                alt=""
                width={794}
                height={470}
                priority
                className="h-6 w-auto"
              />
              <span className="font-bold text-[15px] text-brand">الهرم</span>
            </Link>

            {/* اللينكات كاملة على الشاشات الكبيرة بس — على الموبايل تحت */}
            <nav className="hidden sm:flex items-center gap-0.5 flex-1">
              {ALL.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className={`px-2.5 py-1.5 rounded text-[14px] whitespace-nowrap ${
                    isActive(l.href)
                      ? "bg-accent text-white font-medium"
                      : "text-ink hover:bg-surface"
                  }`}
                >
                  {l.label}
                  <LinkHint />
                </Link>
              ))}
            </nav>

            <span className="shrink-0 ms-auto sm:ms-0 flex items-center gap-1.5 min-w-0">
              <span className="text-[13px] text-muted truncate max-w-[32vw] sm:max-w-none">
                {userName}
              </span>
              {!isEditor && (
                <span
                  title="حسابك للاطلاع بس"
                  className="text-[11px] text-gold border border-gold/50 rounded px-1.5 py-0.5 whitespace-nowrap"
                >
                  اطلاع
                </span>
              )}
            </span>
            <form action={signOut} className="shrink-0">
              <button className="btn !px-2 !py-1 text-[13px]" type="submit">
                خروج
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* لوحة «المزيد» — موبايل بس */}
      {moreOpen && (
        <div className="sm:hidden no-print fixed inset-0 z-30">
          <button
            aria-label="إغلاق"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <div className="absolute inset-x-0 bottom-0 bg-bg rounded-t-2xl border-t border-line pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto w-10 h-1 rounded-full bg-line my-3" />
            <nav className="grid gap-0.5 px-3 pb-2">
              {SECONDARY.map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={`flex items-center gap-3 px-3 py-3 rounded-lg text-[15px] ${
                    isActive(href)
                      ? "bg-accent text-white font-medium"
                      : "text-ink active:bg-surface"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {label}
                  <LinkHint />
                </Link>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* شريط الموبايل التحت */}
      <nav
        className="sm:hidden no-print fixed bottom-0 inset-x-0 z-20 bg-bg border-t border-line pb-[env(safe-area-inset-bottom)]"
        aria-label="القائمة الرئيسية"
      >
        <div className="grid grid-cols-5">
          {PRIMARY.map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-1 py-2 text-[11px] ${
                  active ? "text-accent font-medium" : "text-muted"
                }`}
              >
                <Icon className="w-[22px] h-[22px]" />
                <span>
                  {label}
                  <LinkHint />
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            className={`flex flex-col items-center justify-center gap-1 py-2 text-[11px] ${
              secondaryActive || moreOpen
                ? "text-accent font-medium"
                : "text-muted"
            }`}
          >
            <MoreIcon className="w-[22px] h-[22px]" />
            المزيد
          </button>
        </div>
      </nav>
    </>
  );
}
