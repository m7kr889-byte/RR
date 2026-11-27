"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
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
  const [nameQuery, setNameQuery] = useState("");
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
    void fetch("/api/presence", { method: "POST" });
    const beat = window.setInterval(() => {
      void load();
      void fetch("/api/presence", { method: "POST" });
    }, 12000);
    return () => window.clearInterval(beat);
  }, [load]);

  const filtered = useMemo(() => {
    const q = nameQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q),
    );
  }, [users, nameQuery]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  async function patchUser(
    userId: string,
    patch: { banned?: boolean; muted?: boolean },
  ) {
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

  async function sendNotice(e: FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("");
    setLoading(true);
    try {
      const payload = messageUserId
        ? { userId: messageUserId, text: messageText }
        : { username: nameQuery.trim(), text: messageText };
      const res = await fetch("/api/admin/notice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر الإرسال");
        return;
      }
      setMessageText("");
      setStatus(
        "تم إرسال رسالة المطوّر — تظهر فورًا إن كان متصلًا، أو أول ما يدخل الموقع",
      );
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
          <h1 className="text-xl font-semibold">لوحة المطوّر · {user.displayName}</h1>
          <p className="text-sm text-muted">
            كل الحسابات · الحالة · الحظر · الكتم · رسائل RR المباشرة
          </p>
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
        <h2 className="mb-2 text-lg font-semibold">رسالة من المطوّر RR</h2>
        <p className="mb-4 text-sm text-muted">
          اختر من القائمة أو اكتب الاسم — تظهر للمستلم كنافذة: «رسالة من المطوّر RR»
        </p>
        <form onSubmit={sendNotice} className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <input
              className="field"
              value={nameQuery}
              onChange={(e) => {
                setNameQuery(e.target.value);
                setMessageUserId("");
              }}
              placeholder="ابحث بالاسم أو اسم المستخدم"
            />
            <select
              className="field"
              value={messageUserId}
              onChange={(e) => {
                setMessageUserId(e.target.value);
                const u = users.find((x) => x.id === e.target.value);
                if (u) setNameQuery(u.displayName);
              }}
            >
              <option value="">اختر من المسجّلين</option>
              {filtered.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} (@{u.username}) {u.online ? "· متصل" : ""}
                </option>
              ))}
            </select>
          </div>
          <textarea
            className="field min-h-[110px] resize-y"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="اكتب رسالة المطوّر هنا..."
            required
            maxLength={2000}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !messageText.trim() || (!messageUserId && !nameQuery.trim())}
          >
            إرسال رسالة RR
          </button>
        </form>
      </section>

      <section className="surface anim-rise-delay rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            المسجّلون ({users.length}) · متصلون الآن (
            {users.filter((u) => u.online).length})
          </h2>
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
                    {u.lastSeen
                      ? ` · آخر ظهور: ${formatWhen(u.lastSeen)}`
                      : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {u.online ? (
                      <span className="badge">متصل</span>
                    ) : (
                      <span className="badge !bg-white/5 !text-muted">غير متصل</span>
                    )}
                    {u.banned && (
                      <span className="badge !bg-danger/15 !text-[#ffb4b4]">محظور</span>
                    )}
                    {u.muted && (
                      <span className="badge !bg-warn/15 !text-[#ffe2a0]">مكتوم</span>
                    )}
                    {!u.banned && !u.muted && !u.online && (
                      <span className="badge">مسجّل</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setMessageUserId(u.id);
                      setNameQuery(u.displayName);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    رسالة RR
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
