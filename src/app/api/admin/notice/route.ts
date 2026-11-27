import { requireDeveloper } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendMessage } from "@/lib/messages";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const me = await requireDeveloper();
  if (me instanceof Response) return me;

  let body: { userId?: string; username?: string; text?: string };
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

  let recipientId = body.userId?.trim() ?? "";
  if (!recipientId && body.username) {
    const rows = await sql<{ id: string; role: string; banned: boolean }>(
      "select id, role, banned from users where lower(username) = lower($1) limit 1",
      [body.username.trim()],
    );
    if (!rows[0]) {
      return Response.json({ error: "المستخدم غير موجود" }, { status: 404 });
    }
    recipientId = rows[0].id;
  }

  if (!recipientId) {
    return Response.json({ error: "حدد المستخدم" }, { status: 400 });
  }

  const target = await sql<{ id: string; role: string; banned: boolean }>(
    "select id, role, banned from users where id = $1 limit 1",
    [recipientId],
  );
  if (!target[0] || target[0].role === "developer") {
    return Response.json({ error: "المستخدم غير متاح" }, { status: 404 });
  }

  const noticeId = crypto.randomUUID();
  await sql(
    `insert into developer_notices (id, recipient_id, body)
     values ($1, $2, $3)`,
    [noticeId, recipientId, text],
  );
  const message = await sendMessage(me.id, recipientId, text);

  return Response.json(
    { noticeId, message },
    { headers: { "cache-control": "private, no-store" } },
  );
}
