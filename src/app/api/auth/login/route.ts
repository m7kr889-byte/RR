import {
  createSessionCookie,
  ensureDeveloperAccount,
  findUserByUsername,
  toPublicUser,
  verifyPassword,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  await ensureDeveloperAccount();
  let body: { username?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const username = (body.username ?? "").trim();
  const password = body.password ?? "";
  const user = await findUserByUsername(username);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return Response.json(
      { error: "اسم المستخدم أو كلمة المرور غير صحيحة" },
      { status: 401 },
    );
  }
  if (user.banned) {
    return Response.json(
      { error: "تم حظر حسابك من الموقع" },
      { status: 403 },
    );
  }

  await createSessionCookie(user.id);
  return Response.json(
    { user: toPublicUser(user) },
    { headers: { "cache-control": "private, no-store" } },
  );
}
