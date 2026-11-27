import { requireDeveloper, toPublicUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await requireDeveloper();
  if (me instanceof Response) return me;

  const rows = await sql<{
    id: string;
    username: string;
    display_name: string;
    password_hash: string;
    role: "user" | "developer";
    banned: boolean;
    muted: boolean;
    created_at: string | Date;
  }>(
    `select * from users
     where role = 'user'
     order by created_at desc
     limit 500`,
  );

  return Response.json(
    { users: rows.map(toPublicUser) },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function PATCH(request: Request) {
  const me = await requireDeveloper();
  if (me instanceof Response) return me;

  let body: { userId?: string; banned?: boolean; muted?: boolean };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const userId = body.userId?.trim() ?? "";
  if (!userId) {
    return Response.json({ error: "معرّف المستخدم مطلوب" }, { status: 400 });
  }

  const rows = await sql<{
    id: string;
    username: string;
    display_name: string;
    password_hash: string;
    role: "user" | "developer";
    banned: boolean;
    muted: boolean;
    created_at: string | Date;
  }>("select * from users where id = $1 limit 1", [userId]);
  const target = rows[0];
  if (!target) {
    return Response.json({ error: "المستخدم غير موجود" }, { status: 404 });
  }
  if (target.role === "developer") {
    return Response.json(
      { error: "لا يمكن تعديل حساب المطوّر" },
      { status: 403 },
    );
  }

  const banned = typeof body.banned === "boolean" ? body.banned : target.banned;
  const muted = typeof body.muted === "boolean" ? body.muted : target.muted;

  const updated = await sql<{
    id: string;
    username: string;
    display_name: string;
    password_hash: string;
    role: "user" | "developer";
    banned: boolean;
    muted: boolean;
    created_at: string | Date;
  }>(
    `update users set banned = $2, muted = $3 where id = $1 returning *`,
    [userId, banned, muted],
  );

  return Response.json(
    { user: toPublicUser(updated[0]) },
    { headers: { "cache-control": "private, no-store" } },
  );
}
