import {
  createSessionCookie,
  ensureDeveloperAccount,
  findUserByUsername,
  hashPassword,
  toPublicUser,
} from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  await ensureDeveloperAccount();
  let body: { username?: string; displayName?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const username = (body.username ?? "").trim().toLowerCase();
  const displayName = (body.displayName ?? "").trim();
  const password = body.password ?? "";

  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return Response.json(
      { error: "اسم المستخدم: 3–20 حرفًا إنجليزيًا أو أرقام أو _" },
      { status: 400 },
    );
  }
  if (username === "developer") {
    return Response.json(
      { error: "هذا الاسم محجوز لحساب المطوّر" },
      { status: 400 },
    );
  }
  if (displayName.length < 2 || displayName.length > 40) {
    return Response.json(
      { error: "الاسم الظاهر يجب أن يكون بين 2 و 40 حرفًا" },
      { status: 400 },
    );
  }
  if (password.length < 6) {
    return Response.json(
      { error: "كلمة المرور 6 أحرف على الأقل" },
      { status: 400 },
    );
  }

  const existing = await findUserByUsername(username);
  if (existing) {
    return Response.json({ error: "اسم المستخدم مستخدم مسبقًا" }, { status: 409 });
  }

  const id = crypto.randomUUID();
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
    `insert into users (id, username, display_name, password_hash, role)
     values ($1, $2, $3, $4, 'user')
     returning *`,
    [id, username, displayName, hashPassword(password)],
  );

  await createSessionCookie(id);
  return Response.json(
    { user: toPublicUser(rows[0]) },
    { headers: { "cache-control": "private, no-store" } },
  );
}
