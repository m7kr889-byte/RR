import { requireUser, touchPresence, toPublicUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST() {
  const me = await requireUser();
  if (me instanceof Response) return me;
  await touchPresence(me.id);
  return Response.json(
    { ok: true },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function GET(request: Request) {
  const me = await requireUser();
  if (me instanceof Response) return me;
  await touchPresence(me.id);

  const idsParam = new URL(request.url).searchParams.get("ids") ?? "";
  const ids = idsParam
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 100);

  if (ids.length === 0) {
    return Response.json(
      { users: [] },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");
  const rows = await sql<{
    id: string;
    username: string;
    display_name: string;
    password_hash: string;
    role: "user" | "developer";
    banned: boolean;
    muted: boolean;
    last_seen: string | Date | null;
    created_at: string | Date;
  }>(`select * from users where id in (${placeholders})`, ids);

  return Response.json(
    { users: rows.map(toPublicUser) },
    { headers: { "cache-control": "private, no-store" } },
  );
}
