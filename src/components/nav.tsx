"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/app/login/actions";
import { LinkHint } from "./link-hint";
import { VersionLink } from "./version-link";
import { InstallButton } from "./pwa";
import {
  AttendanceIcon,
  BonusIcon,
  CustomersIcon,
  InvoiceIcon,
  EmployeesIcon,
  HomeIcon,
  MoreIcon,
  PayrollIcon,
  ProductionIcon,
  PurchasesIcon,
  ReportsIcon,
  StockIcon,
  StocktakeIcon,
  SettingsIcon,
  SuppliersIcon,
  TransactionsIcon,
} from "./nav-icons";

type Item = {
  href: string;
  label: string;
  Icon: (p: { className?: string }) => React.ReactElement;
};

/**
 * القايمة متجمّعة عشان تستحمل الزيادة. لما المبيعات تيجي هتبقى
 * مجموعة لوحدها جنب «العمال والمرتبات» من غير ما الشكل يتلخبط.
 */
const GROUPS: { title: string | null; items: Item[] }[] = [
  {
    title: null,
    items: [{ href: "/", label: "الرئيسية", Icon: HomeIcon }],
  },
  {
    title: "العمال والمرتبات",
    items: [
      { href: "/attendance", label: "الحضور", Icon: AttendanceIcon },
      { href: "/employees", label: "الموظفين", Icon: EmployeesIcon },
      { href: "/transactions", label: "الحركات", Icon: TransactionsIcon },
      { href: "/bonuses", label: "المكافآت", Icon: BonusIcon },
      { href: "/payroll", label: "المرتبات", Icon: PayrollIcon },
    ],
  },
  {
    title: "المبيعات",
    items: [
      { href: "/customers", label: "العملاء", Icon: CustomersIcon },
      { href: "/invoices", label: "الفواتير", Icon: InvoiceIcon },
    ],
  },
  {
    title: "المشتريات",
    items: [
      { href: "/suppliers", label: "الموردين", Icon: SuppliersIcon },
      { href: "/purchases", label: "فواتير الشراء", Icon: PurchasesIcon },
    ],
  },
  {
    title: "التشغيل والمخزن",
    items: [
      { href: "/production", label: "أوامر التشغيل", Icon: ProductionIcon },
      { href: "/stock", label: "المخزن", Icon: StockIcon },
      { href: "/stock/count", label: "الجرد", Icon: StocktakeIcon },
    ],
  },
  {
    title: "تقارير وإعدادات",
    items: [
      { href: "/reports", label: "التقارير", Icon: ReportsIcon },
      { href: "/settings", label: "الإعدادات", Icon: SettingsIcon },
    ],
  },
];

/** أكتر ٤ شاشات استعمالاً — دي اللي في شريط الموبايل التحت */
const PRIMARY: Item[] = [
  { href: "/", label: "الرئيسية", Icon: HomeIcon },
  { href: "/attendance", label: "الحضور", Icon: AttendanceIcon },
  { href: "/employees", label: "الموظفين", Icon: EmployeesIcon },
  { href: "/transactions", label: "الحركات", Icon: TransactionsIcon },
];

const PRIMARY_HREFS = new Set(PRIMARY.map((i) => i.href));
const SECONDARY: Item[] = GROUPS.flatMap((g) => g.items).filter(
  (i) => !PRIMARY_HREFS.has(i.href),
);

const ALL_HREFS = GROUPS.flatMap((g) => g.items.map((i) => i.href));

/**
 * الأطول بيكسب: `/stock/count` بتوقّع «الجرد» بس، مش «المخزن» معاها —
 * وإلا يبقى في اتنين مضوّيين والمستخدم مش عارف هو فين.
 */
function useIsActive() {
  const pathname = usePathname();
  return (href: string) => {
    if (href === "/") return pathname === "/";
    if (!pathname.startsWith(href)) return false;
    return !ALL_HREFS.some(
      (other) =>
        other !== href &&
        other.length > href.length &&
        pathname.startsWith(other),
    );
  };
}

function ViewerBadge() {
  return (
    <span
      title="حسابك للاطلاع بس"
      className="text-[11px] text-gold border border-gold/50 rounded px-1.5 py-0.5 whitespace-nowrap"
    >
      اطلاع
    </span>
  );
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
  // اللوحة مربوطة بالمسار اللي اتفتحت وهو شغّال. أول ما المسار يتغيّر
  // تبقى مقفولة لوحدها — من غير effect بيعيد الرسم بعد ما خلص.
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const moreOpen = openedAt === pathname;
  const setMoreOpen = (v: boolean) => setOpenedAt(v ? pathname : null);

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
      {/* ================= الكمبيوتر: قايمة جنبية ================= */}
      <aside className="no-print hidden lg:flex flex-col w-56 shrink-0 border-s border-line bg-bg sticky top-0 h-screen">
        <Link
          href="/"
          className="flex items-center gap-2 px-4 h-14 border-b border-line border-t-2 border-t-gold shrink-0"
        >
          <Image
            src="/logo-mark.png"
            alt=""
            width={794}
            height={470}
            priority
            className="h-7 w-auto"
          />
          <span className="font-bold text-[15px] text-brand leading-tight">
            الهرم
          </span>
        </Link>

        <nav className="flex-1 overflow-y-auto py-3 px-2">
          {GROUPS.map((g, gi) => (
            <div key={gi} className={gi > 0 ? "mt-4" : ""}>
              {g.title && (
                <p className="text-[11px] font-semibold text-muted px-2 mb-1.5">
                  {g.title}
                </p>
              )}
              <ul className="grid gap-0.5">
                {g.items.map(({ href, label, Icon }) => {
                  const active = isActive(href);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[14px] ${
                          active
                            ? "bg-accent text-white font-medium"
                            : "text-ink hover:bg-surface"
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px] shrink-0" />
                        <span className="truncate">{label}</span>
                        <LinkHint />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-line p-3 shrink-0">
          <InstallButton className="mb-2 w-full" />
          <div className="mb-2">
            <VersionLink compact />
          </div>
          <div className="flex items-center gap-1.5 mb-2 min-w-0">
            <span className="text-[13px] text-muted truncate">{userName}</span>
            {!isEditor && <ViewerBadge />}
          </div>
          <form action={signOut}>
            <button className="btn w-full !py-1.5 text-[13px]" type="submit">
              خروج
            </button>
          </form>
        </div>
      </aside>

      {/* ================= الموبايل والتابلت: شريط فوق ================= */}
      <header className="no-print lg:hidden border-b border-line bg-bg sticky top-0 z-20 border-t-2 border-t-gold">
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

            <span className="shrink-0 ms-auto flex items-center gap-1.5 min-w-0">
              <span className="text-[13px] text-muted truncate max-w-[32vw]">
                {userName}
              </span>
              {!isEditor && <ViewerBadge />}
            </span>
            <form action={signOut} className="shrink-0">
              <button className="btn !px-2 !py-1 text-[13px]" type="submit">
                خروج
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* لوحة «المزيد» */}
      {moreOpen && (
        <div className="lg:hidden no-print fixed inset-0 z-30">
          <button
            aria-label="إغلاق"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <div className="absolute inset-x-0 bottom-0 bg-bg rounded-t-2xl border-t border-line pb-[max(1rem,env(safe-area-inset-bottom))] max-h-[80vh] overflow-y-auto">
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
            <div className="px-3 pb-2 pt-2 border-t border-line mt-1 grid gap-2">
              <InstallButton />
              <VersionLink compact />
            </div>
          </div>
        </div>
      )}

      {/* شريط الموبايل التحت */}
      <nav
        className="lg:hidden no-print fixed bottom-0 inset-x-0 z-20 bg-bg border-t border-line pb-[env(safe-area-inset-bottom)]"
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
