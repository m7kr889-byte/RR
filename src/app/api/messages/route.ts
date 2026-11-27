import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listConversations, listThread, sendMessage } from "@/lib/messages";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const me = await requireUser();
  if (me instanceof Response) return me;

  const peerId = new URL(request.url).searchParams.get("with");
  if (peerId) {
    const messages = await listThread(me.id, peerId);
    return Response.json(
      { messages },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  const conversations = await listConversations(me.id);
  return Response.json(
    { conversations },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const me = await requireUser();
  if (me instanceof Response) return me;

  if (me.muted) {
    return Response.json(
      { error: "تم كتم حسابك مؤقتًا، لا يمكنك إرسال رسائل" },
      { status: 403 },
    );
  }

  let body: { toUsername?: string; toUserId?: string; text?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const text = (body.text ?? "").trim();
  if (text.length < 1 || text.length > 2000) {
    return Response.json(
      { error: "الرسالة يجب أن تكون بين 1 و 2000 حرف" },
      { status: 400 },
    );
  }

  let recipientId = body.toUserId?.trim() ?? "";
  if (!recipientId && body.toUsername) {
    const rows = await sql<{ id: string; banned: boolean }>(
      "select id, banned from users where lower(username) = lower($1) limit 1",
      [body.toUsername.trim()],
    );
    if (!rows[0]) {
      return Response.json({ error: "المستخدم غير موجود" }, { status: 404 });
    }
    if (rows[0].banned) {
      return Response.json({ error: "لا يمكن مراسلة هذا المستخدم" }, { status: 403 });
    }
    recipientId = rows[0].id;
  }

  if (!recipientId) {
    return Response.json({ error: "حدد المستلم" }, { status: 400 });
  }
  if (recipientId === me.id) {
    return Response.json({ error: "لا يمكنك مراسلة نفسك" }, { status: 400 });
  }

  const target = await sql<{ id: string; banned: boolean }>(
    "select id, banned from users where id = $1 limit 1",
    [recipientId],
  );
  if (!target[0] || target[0].banned) {
    return Response.json({ error: "المستخدم غير متاح" }, { status: 404 });
  }

  const message = await sendMessage(me.id, recipientId, text);
  return Response.json(
    { message },
    { headers: { "cache-control": "private, no-store" } },
  );
}
