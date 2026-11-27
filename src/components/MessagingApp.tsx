"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ShareButton } from "./ShareButton";
import { DeveloperNoticeModal } from "./DeveloperNoticeModal";
import type { Conversation, MessageRow, PublicUser } from "@/lib/types";

function formatTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("ar-KW", {
      hour: "2-digit",
      minute: "2-digit",
      day: "numeric",
      month: "short",
      timeZone: "Asia/Kuwait",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function OnlineDot({ online }: { online: boolean }) {
  return (
    <span
      className={`inline-block h-2.5 w-2.5 rounded-full ${
        online ? "bg-accent shadow-[0_0_8px_var(--glow)]" : "bg-white/25"
      }`}
      title={online ? "متصل" : "غير متصل"}
    />
  );
}

export function MessagingApp({ user }: { user: PublicUser }) {
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [peerId, setPeerId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [text, setText] = useState("");
  const [toUsername, setToUsername] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [peerOnline, setPeerOnline] = useState(false);
  const typingTimer = useRef<number | null>(null);

  const peer = useMemo(() => {
    if (!peerId) return null;
    return (
      conversations.find((c) => c.peerId === peerId) ||
      users.find((u) => u.id === peerId) ||
      null
    );
  }, [conversations, peerId, users]);

  const peerLabel = peer
    ? "peerDisplayName" in peer
      ? peer.peerDisplayName
      : peer.displayName
    : "";
  const peerUsername = peer
    ? "peerUsername" in peer
      ? peer.peerUsername
      : peer.username
    : "";

  const loadConversations = useCallback(async () => {
    const res = await fetch("/api/messages");
    if (!res.ok) return;
    const data = await res.json();
    setConversations(data.conversations ?? []);
  }, []);

  const loadUsers = useCallback(async () => {
    const res = await fetch("/api/users");
    if (!res.ok) return;
    const data = await res.json();
    setUsers(data.users ?? []);
  }, []);

  const loadThread = useCallback(async (id: string) => {
    const res = await fetch(`/api/messages?with=${encodeURIComponent(id)}`);
    if (!res.ok) return;
    const data = await res.json();
    setMessages(data.messages ?? []);
  }, []);

  useEffect(() => {
    void loadConversations();
    void loadUsers();
    void fetch("/api/presence", { method: "POST" });
    const beat = window.setInterval(() => {
      void fetch("/api/presence", { method: "POST" });
      void loadConversations();
      void loadUsers();
    }, 12000);
    return () => window.clearInterval(beat);
  }, [loadConversations, loadUsers]);

  useEffect(() => {
    if (!peerId) {
      setMessages([]);
      setPeerTyping(false);
      setPeerOnline(false);
      return;
    }
    void loadThread(peerId);
    const timer = window.setInterval(() => {
      void loadThread(peerId);
      void fetch(`/api/typing?peerId=${encodeURIComponent(peerId)}`)
        .then((r) => r.json())
        .then((d) => setPeerTyping(Boolean(d.typing)))
        .catch(() => undefined);
      void fetch(`/api/presence?ids=${encodeURIComponent(peerId)}`)
        .then((r) => r.json())
        .then((d) => {
          const u = (d.users as PublicUser[] | undefined)?.[0];
          setPeerOnline(Boolean(u?.online));
        })
        .catch(() => undefined);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [peerId, loadThread]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  function signalTyping(nextText: string) {
    setText(nextText);
    if (!peerId || user.muted) return;
    void fetch("/api/typing", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ peerId, typing: nextText.length > 0 }),
    });
    if (typingTimer.current) window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => {
      void fetch("/api/typing", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ peerId, typing: false }),
      });
    }, 1800);
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      const payload = peerId
        ? { toUserId: peerId, text }
        : { toUsername, text };
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر الإرسال");
        return;
      }
      setText("");
      if (peerId) {
        void fetch("/api/typing", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ peerId, typing: false }),
        });
      }
      const nextPeer =
        data.message.recipient_id === user.id
          ? data.message.sender_id
          : data.message.recipient_id;
      setPeerId(nextPeer);
      await Promise.all([loadThread(nextPeer), loadConversations()]);
    } catch {
      setError("تعذر الاتصال");
    } finally {
      setSending(false);
    }
  }

  const onlineFromList =
    peer && "online" in peer ? Boolean(peer.online) : false;
  const showOnline = peerOnline || onlineFromList;

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-5 md:px-6">
      <DeveloperNoticeModal />
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-2xl tracking-tight">RR</p>
          <p className="text-sm text-muted">
            مرحبًا، {user.displayName}
            {user.muted ? " · مكتوم" : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ShareButton />
          {user.role === "developer" && (
            <a href="/dev" className="btn btn-ghost">
              لوحة المطوّر
            </a>
          )}
          <button type="button" className="btn btn-ghost" onClick={logout}>
            خروج
          </button>
        </div>
      </header>

      <div className="grid flex-1 gap-4 md:grid-cols-[280px_1fr]">
        <aside className="surface anim-rise rounded-3xl p-4">
          <p className="mb-3 text-sm font-semibold">المحادثات</p>
          <div className="mb-4 space-y-2">
            <input
              className="field text-sm"
              placeholder="أرسل لاسم مستخدم جديد"
              value={toUsername}
              onChange={(e) => {
                setToUsername(e.target.value);
                setPeerId(null);
              }}
              dir="ltr"
            />
            <div className="flex flex-wrap gap-1.5">
              {users.slice(0, 8).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className="badge hover:border-accent/50"
                  dir="ltr"
                  onClick={() => {
                    setPeerId(u.id);
                    setToUsername(u.username);
                  }}
                >
                  <OnlineDot online={u.online} /> @{u.username}
                </button>
              ))}
            </div>
          </div>
          <ul className="space-y-1">
            {conversations.length === 0 && (
              <li className="text-sm text-muted">لا محادثات بعد</li>
            )}
            {conversations.map((c) => (
              <li key={c.peerId}>
                <button
                  type="button"
                  onClick={() => {
                    setPeerId(c.peerId);
                    setToUsername(c.peerUsername);
                  }}
                  className={`w-full rounded-2xl px-3 py-2.5 text-right transition ${
                    peerId === c.peerId
                      ? "bg-accent/15 text-ink"
                      : "hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{c.peerDisplayName}</span>
                    <OnlineDot online={c.online} />
                  </div>
                  <div className="truncate text-xs text-muted">
                    {c.online ? "متصل الآن · " : ""}
                    {c.lastBody}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="surface anim-rise-delay flex min-h-[70vh] flex-col rounded-3xl p-4 md:p-5">
          <div className="mb-3 border-b border-[var(--line)] pb-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">
                {peerLabel || (toUsername ? `@${toUsername}` : "اختر محادثة")}
              </h2>
              {peerId && (
                <span className="flex items-center gap-2 text-xs text-muted">
                  <OnlineDot online={showOnline} />
                  {showOnline ? "متصل" : "غير متصل"}
                </span>
              )}
            </div>
            {peerUsername && (
              <p className="text-sm text-muted" dir="ltr">
                @{peerUsername}
              </p>
            )}
            {peerTyping && (
              <p className="mt-1 text-sm text-accent anim-msg">يكتب الآن...</p>
            )}
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto py-2">
            {!peerId && !toUsername && (
              <p className="text-sm text-muted">
                اكتب اسم مستخدم أو اختر محادثة لبدء المراسلة المباشرة.
              </p>
            )}
            {messages.map((m) => {
              const mine = m.sender_id === user.id;
              return (
                <div
                  key={m.id}
                  className={`anim-msg flex ${mine ? "justify-start" : "justify-end"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${
                      mine
                        ? "bg-accent text-[#04120e]"
                        : "bg-white/5 text-ink"
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    <p
                      className={`mt-1 text-[11px] ${
                        mine ? "text-[#0a3a2c]/70" : "text-muted"
                      }`}
                    >
                      {formatTime(
                        typeof m.created_at === "string"
                          ? m.created_at
                          : new Date(m.created_at).toISOString(),
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={send}
            className="mt-3 flex flex-col gap-2 border-t border-[var(--line)] pt-3"
          >
            {error && (
              <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-[#ffb4b4]">
                {error}
              </p>
            )}
            {user.muted && (
              <p className="rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-sm text-[#ffe2a0]">
                حسابك مكتوم — يمكنك القراءة فقط.
              </p>
            )}
            <div className="flex gap-2">
              <input
                className="field"
                value={text}
                onChange={(e) => signalTyping(e.target.value)}
                placeholder="اكتب رسالتك..."
                maxLength={2000}
                disabled={user.muted || sending}
              />
              <button
                type="submit"
                className="btn btn-primary shrink-0"
                disabled={
                  user.muted ||
                  sending ||
                  !text.trim() ||
                  (!peerId && !toUsername.trim())
                }
              >
                إرسال
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
