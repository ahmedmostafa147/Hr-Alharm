"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { signIn, type LoginState } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary w-full" disabled={pending}>
      {pending ? "جاري الدخول…" : "دخول"}
    </button>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [state, formAction] = useActionState<LoginState, FormData>(signIn, {});

  return (
    <form action={formAction} className="grid gap-3">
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
          className="field"
          dir="ltr"
        />
      </div>

      <div>
        <label className="label" htmlFor="password">
          كلمة السر
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="field"
          dir="ltr"
        />
      </div>

      {state.error && (
        <p role="alert" className="text-[13px] neg">
          {state.error}
        </p>
      )}

      <SubmitButton />
    </form>
  );
}
