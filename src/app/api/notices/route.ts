import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { DeveloperNotice } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await requireUser();
  if (me instanceof Response) return me;

  const rows = await sql<{
    id: string;
    body: string;
    created_at: string | Date;
  }>(
    `select id, body, created_at from developer_notices
     where recipient_id = $1 and read_at is null
     order by created_at asc
     limit 20`,
    [me.id],
  );

  const notices: DeveloperNotice[] = rows.map((r) => ({
    id: r.id,
    body: r.body,
    createdAt:
      r.created_at instanceof Date
        ? r.created_at.toISOString()
        : String(r.created_at),
  }));

  return Response.json(
    { notices },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const me = await requireUser();
  if (me instanceof Response) return me;

  let body: { noticeId?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const noticeId = body.noticeId?.trim() ?? "";
  if (!noticeId) {
    return Response.json({ error: "معرّف الإشعار مطلوب" }, { status: 400 });
  }

  await sql(
    `update developer_notices set read_at = now()
     where id = $1 and recipient_id = $2 and read_at is null`,
    [noticeId, me.id],
  );

  return Response.json(
    { ok: true },
    { headers: { "cache-control": "private, no-store" } },
  );
}
