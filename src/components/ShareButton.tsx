"use client";

import { useState } from "react";

export function ShareButton({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.origin;
    const title = "RR — رسائل مباشرة";
    const text = "انضم إلى RR وتبادل الرسائل معي";
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
    } catch {
      /* user cancelled or share failed — fall through to copy */
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button type="button" className={`btn btn-ghost ${className}`} onClick={share}>
      {copied ? "تم نسخ الرابط" : "مشاركة الموقع"}
    </button>
  );
}
