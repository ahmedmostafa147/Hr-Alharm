import Image from "next/image";
import type { Settings } from "@/lib/settings";

/**
 * ترويسة المستندات المطبوعة — كشف الحساب والقسيمة والمخالصة والملخص.
 *
 * البيانات اللي فاضية في الإعدادات مابتظهرش خالص بدل ما تتطبع
 * كعناوين فاضية على ورقة رسمية.
 */
export function PrintHeader({
  settings,
  title,
  docRef,
  meta,
}: {
  settings: Settings;
  title: string;
  /** رقم المستند — ثابت لنفس المستند مهما اتطبع كام مرة */
  docRef?: string;
  meta?: React.ReactNode;
}) {
  const contact = [settings.company_address, settings.company_phone].filter(
    (v) => v && v.trim(),
  );
  const legal = [
    settings.company_cr && `س.ت: ${settings.company_cr}`,
    settings.company_tax && `ب.ض: ${settings.company_tax}`,
  ].filter(Boolean) as string[];

  return (
    <header className="border-b-2 border-brand pb-3 mb-4">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Image
            src="/logo.png"
            alt=""
            width={794}
            height={764}
            className="w-14 h-auto object-contain shrink-0"
          />
          <div>
            <h2 className="text-[17px] font-bold text-brand leading-tight">
              {settings.factory_name}
            </h2>
            {contact.length > 0 && (
              <p className="text-[12px] text-muted mt-0.5">
                {contact.join(" · ")}
              </p>
            )}
            {legal.length > 0 && (
              <p className="text-[12px] text-muted num !text-start">
                {legal.join(" · ")}
              </p>
            )}
          </div>
        </div>

        <div className="text-[13px] text-start">
          <p className="text-[15px] font-semibold text-ink">{title}</p>
          {docRef && (
            <p className="text-muted">
              رقم المستند: <span className="num !text-start">{docRef}</span>
            </p>
          )}
          {meta}
        </div>
      </div>
    </header>
  );
}
