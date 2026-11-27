"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

type Mode = "login" | "register";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          displayName: mode === "register" ? displayName : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "حدث خطأ");
        return;
      }
      router.push(data.user?.role === "developer" ? "/dev" : "/app");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="surface anim-rise w-full max-w-md rounded-3xl p-7 space-y-4">
      <div>
        <p className="font-display text-3xl tracking-tight">RR</p>
        <h1 className="mt-2 text-xl font-semibold">
          {mode === "login" ? "تسجيل الدخول" : "إنشاء حساب"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {mode === "login"
            ? "ادخل للمتابعة إلى رسائلك"
            : "سجّل حسابًا جديدًا وابدأ المراسلة"}
        </p>
      </div>

      {mode === "register" && (
        <label className="block space-y-1.5 text-sm">
          <span>الاسم الظاهر</span>
          <input
            className="field"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="مثال: أحمد"
            required
            maxLength={40}
          />
        </label>
      )}

      <label className="block space-y-1.5 text-sm">
        <span>اسم المستخدم</span>
        <input
          className="field"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="username"
          autoComplete="username"
          required
          dir="ltr"
        />
      </label>

      <label className="block space-y-1.5 text-sm">
        <span>كلمة المرور</span>
        <input
          className="field"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={8}
          dir="ltr"
        />
      </label>

      {error && (
        <p className="rounded-2xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-[#ffb4b4]">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary w-full" disabled={loading}>
        {loading ? "جارٍ..." : mode === "login" ? "دخول" : "تسجيل"}
      </button>

      <p className="text-center text-sm text-muted">
        {mode === "login" ? (
          <>
            ليس لديك حساب؟{" "}
            <a className="text-accent underline-offset-4 hover:underline" href="/register">
              سجّل الآن
            </a>
          </>
        ) : (
          <>
            لديك حساب؟{" "}
            <a className="text-accent underline-offset-4 hover:underline" href="/login">
              سجّل الدخول
            </a>
          </>
        )}
      </p>
    </form>
  );
}
