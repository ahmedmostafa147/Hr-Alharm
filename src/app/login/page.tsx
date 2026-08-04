import Image from "next/image";
import { LoginForm } from "./login-form";

export default async function LoginPage(props: {
  searchParams: Promise<{ next?: string }>;
}) {
  // Next 16: searchParams بقت Promise
  const { next } = await props.searchParams;

  return (
    <main className="min-h-screen grid place-items-center p-4 bg-surface">
      <div className="w-full max-w-[380px]">
        <div className="flex justify-center mb-6">
          <Image
            src="/logo.png"
            alt="الهرم لمواد التعبئة والتغليف"
            width={794}
            height={764}
            priority
            // الصورة بتتعرض ١٤٥px بس والملف الأصلي ٧٩٤px. من غير
            // `sizes` المتصفح بيجيب مقاس أكبر بكتير من اللي محتاجه،
            // وهي أول حاجة بتترسم في الشاشة فبتأخّر الفتح.
            sizes="145px"
            className="w-[145px] h-auto"
          />
        </div>

        <div className="card p-6 shadow-[0_1px_3px_rgba(22,48,92,0.08),0_8px_24px_-8px_rgba(22,48,92,0.15)]">
          <div className="text-center mb-5">
            <h1 className="text-[17px] font-bold text-brand leading-snug">
              الهرم لمواد التعبئة والتغليف
            </h1>
            <p className="text-[14px] font-medium mt-0.5">
              نظام المرتبات والحساب الجاري
            </p>
            <p className="text-[13px] text-muted mt-2">سجّل دخولك للمتابعة</p>
          </div>

          <LoginForm next={next ?? "/"} />
        </div>

        <p className="text-center text-[12px] text-muted mt-5">
          للاستخدام الداخلي
        </p>
      </div>
    </main>
  );
}
