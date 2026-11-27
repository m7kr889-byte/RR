"use client";

import { useCallback, useEffect, useState } from "react";
import type { DeveloperNotice } from "@/lib/types";

export function DeveloperNoticeModal() {
  const [notice, setNotice] = useState<DeveloperNotice | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/notices");
    if (!res.ok) return;
    const data = await res.json();
    const next = (data.notices as DeveloperNotice[] | undefined)?.[0] ?? null;
    setNotice(next);
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function dismiss() {
    if (!notice) return;
    await fetch("/api/notices", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ noticeId: notice.id }),
    });
    setNotice(null);
    void load();
  }

  if (!notice) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="surface anim-rise w-full max-w-md rounded-3xl p-6 text-center shadow-2xl">
        <p className="font-display text-3xl tracking-tight text-accent">RR</p>
        <h2 className="mt-3 text-xl font-semibold">رسالة من المطوّر RR</h2>
        <p className="mt-4 whitespace-pre-wrap break-words rounded-2xl bg-white/5 px-4 py-3 text-base leading-relaxed text-ink">
          {notice.body}
        </p>
        <button type="button" className="btn btn-primary mt-6 w-full" onClick={dismiss}>
          حسناً
        </button>
      </div>
    </div>
  );
}
