import Image from "next/image";

/** ترويسة المستندات المطبوعة — كشف الحساب والقسيمة والمخالصة */
export function PrintHeader({
  factoryName,
  title,
  meta,
}: {
  factoryName: string;
  title: string;
  meta?: React.ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-4 flex-wrap border-b-2 border-brand pb-3 mb-4">
      <div className="flex items-center gap-3">
        <Image
          src="/logo.png"
          alt=""
          width={794}
          height={764}
          className="w-14 h-auto object-contain"
        />
        <div>
          <h2 className="text-[17px] font-bold text-brand leading-tight">
            {factoryName}
          </h2>
          <p className="text-[15px] font-semibold mt-0.5">{title}</p>
        </div>
      </div>
      {meta && <div className="text-[13px]">{meta}</div>}
    </header>
  );
}
