"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/login/actions";

const LINKS = [
  { href: "/", label: "الرئيسية" },
  { href: "/attendance", label: "الحضور" },
  { href: "/employees", label: "الموظفين" },
  { href: "/transactions", label: "الحركات" },
  { href: "/bonuses", label: "المكافآت" },
  { href: "/payroll", label: "المرتبات" },
  { href: "/reports", label: "التقارير" },
  { href: "/settings", label: "الإعدادات" },
];

export function Nav({ userName }: { userName: string }) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="no-print border-b border-line bg-bg sticky top-0 z-10 border-t-2 border-t-gold">
      <div className="mx-auto max-w-[1400px] px-3">
        <div className="flex items-center gap-3 h-12">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <Image
              src="/logo.jpg"
              alt=""
              width={72}
              height={72}
              className="w-7 h-7 object-cover object-top mix-blend-multiply"
            />
            <span className="font-bold text-[15px] text-brand hidden sm:inline">
              الهرم
            </span>
          </Link>

          <nav className="flex items-center gap-0.5 overflow-x-auto flex-1">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`px-2.5 py-1.5 rounded text-[14px] whitespace-nowrap ${
                  isActive(l.href)
                    ? "bg-accent text-white font-medium"
                    : "text-ink hover:bg-surface"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <span className="text-[13px] text-muted shrink-0 hidden sm:inline">
            {userName}
          </span>
          <form action={signOut} className="shrink-0">
            <button className="btn !px-2 !py-1 text-[13px]" type="submit">
              خروج
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
