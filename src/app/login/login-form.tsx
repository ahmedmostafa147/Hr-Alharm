"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { signIn, type LoginState } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className="btn btn-primary w-full !py-2.5 !text-[16px] mt-1"
      disabled={pending}
    >
      {pending ? "جاري الدخول…" : "دخول"}
    </button>
  );
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M3 3l18 18" />}
    </svg>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [state, formAction] = useActionState<LoginState, FormData>(signIn, {});
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  return (
    <form action={formAction} className="grid gap-4">
      <input type="hidden" name="next" value={next} />

      <div>
        <label className="label" htmlFor="email">
          الإيميل
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          placeholder="mohamed@alharm.local"
          className="field !py-2.5"
          dir="ltr"
        />
      </div>

      <div>
        <label className="label" htmlFor="password">
          كلمة السر
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            /* مسافة وزرار العين الاتنين يمين بالظاهر (مش منطقي):
               الحقل نفسه dir=ltr فـ pe بتتحسب من ناحيته، والزرار بيتحسب
               باتجاه الصفحة RTL — فكانوا بيقعوا على ناحيتين مختلفين
               والأيقونة تركب على الكلام */
            className="field !py-2.5 !pr-11"
            dir="ltr"
            onKeyUp={(e) =>
              setCapsLock(e.getModifierState?.("CapsLock") ?? false)
            }
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
            aria-pressed={showPassword}
            title={showPassword ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-ink"
          >
            <EyeIcon off={showPassword} />
          </button>
        </div>

        {capsLock && (
          <p className="text-[12px] text-gold font-medium mt-1.5">
            تنبيه: زرار Caps Lock مفتوح
          </p>
        )}
      </div>

      {state.error && (
        <p
          role="alert"
          className="text-[13px] neg bg-[#fef2f2] border border-[#fecaca] rounded-md px-3 py-2"
        >
          {state.error}
        </p>
      )}

      <SubmitButton />
    </form>
  );
}
