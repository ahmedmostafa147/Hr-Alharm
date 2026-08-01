import { LoginForm } from "./login-form";

export default async function LoginPage(props: {
  searchParams: Promise<{ next?: string }>;
}) {
  // Next 16: searchParams بقت Promise
  const { next } = await props.searchParams;

  return (
    <main className="min-h-screen grid place-items-center p-4">
      <div className="card w-full max-w-sm p-6">
        <h1 className="text-xl font-bold mb-1">نظام المرتبات</h1>
        <p className="text-[13px] text-muted mb-5">سجّل دخولك للمتابعة</p>
        <LoginForm next={next ?? "/"} />
      </div>
    </main>
  );
}
