"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShareButton } from "./ShareButton";
import type { PublicUser } from "@/lib/types";

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat("ar-KW", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kuwait",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function DeveloperPanel({ user }: { user: PublicUser }) {
  const router = useRouter();
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [messageUserId, setMessageUserId] = useState("");
  const [messageText, setMessageText] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/users");
    if (!res.ok) {
      setError("تعذر تحميل المستخدمين");
      return;
    }
    const data = await res.json();
    setUsers(data.users ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  async function patchUser(userId: string, patch: { banned?: boolean; muted?: boolean }) {
    setError("");
    setStatus("");
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId, ...patch }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "فشل التحديث");
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === data.user.id ? data.user : u)));
    setStatus("تم تحديث المستخدم");
  }

  async function sendMessage(e: FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("");
    setLoading(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ toUserId: messageUserId, text: messageText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر الإرسال");
        return;
      }
      setMessageText("");
      setStatus("تم إرسال الرسالة");
    } catch {
      setError("تعذر الاتصال");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 py-6 md:px-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-2xl tracking-tight">RR</p>
          <h1 className="text-xl font-semibold">لوحة المطوّر</h1>
          <p className="text-sm text-muted">إدارة المسجّلين والحظر والكتم والرسائل</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ShareButton />
          <a href="/app" className="btn btn-ghost">
            الرسائل
          </a>
          <button type="button" className="btn btn-ghost" onClick={logout}>
            خروج
          </button>
        </div>
      </header>

      {(error || status) && (
        <div
          className={`mb-4 rounded-2xl px-4 py-3 text-sm ${
            error
              ? "border border-danger/30 bg-danger/10 text-[#ffb4b4]"
              : "border border-accent/30 bg-accent/10 text-accent"
          }`}
        >
          {error || status}
        </div>
      )}

      <section className="surface anim-rise mb-5 rounded-3xl p-5">
        <h2 className="mb-3 text-lg font-semibold">إرسال رسالة لمستخدم</h2>
        <form onSubmit={sendMessage} className="grid gap-3 md:grid-cols-[1fr_2fr_auto]">
          <select
            className="field"
            value={messageUserId}
            onChange={(e) => setMessageUserId(e.target.value)}
            required
          >
            <option value="">اختر مستخدمًا</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.displayName} (@{u.username})
              </option>
            ))}
          </select>
          <input
            className="field"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="نص الرسالة من المطوّر"
            required
            maxLength={2000}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            إرسال
          </button>
        </form>
      </section>

      <section className="surface anim-rise-delay rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">المسجّلون ({users.length})</h2>
          <button type="button" className="btn btn-ghost" onClick={() => void load()}>
            تحديث
          </button>
        </div>

        {users.length === 0 ? (
          <p className="text-sm text-muted">لا يوجد مسجّلون بعد.</p>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {users.map((u) => (
              <li
                key={u.id}
                className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between"
              >
                <div>
                  <p className="font-medium">
                    {u.displayName}{" "}
                    <span className="text-muted" dir="ltr">
                      @{u.username}
                    </span>
                  </p>
                  <p className="text-xs text-muted">
                    سجّل: {formatWhen(u.createdAt)} (توقيت الكويت)
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {u.banned && <span className="badge !bg-danger/15 !text-[#ffb4b4]">محظور</span>}
                    {u.muted && <span className="badge !bg-warn/15 !text-[#ffe2a0]">مكتوم</span>}
                    {!u.banned && !u.muted && <span className="badge">نشط</span>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setMessageUserId(u.id);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    رسالة
                  </button>
                  <button
                    type="button"
                    className="btn btn-warn"
                    onClick={() => void patchUser(u.id, { muted: !u.muted })}
                  >
                    {u.muted ? "إلغاء الكتم" : "كتم"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => void patchUser(u.id, { banned: !u.banned })}
                  >
                    {u.banned ? "رفع الحظر" : "حظر"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
